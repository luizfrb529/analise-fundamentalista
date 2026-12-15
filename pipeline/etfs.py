"""ETFs (B3 e exterior): o que é, taxa total, proventos, volatilidade, yield e duration (renda fixa) e maiores posições.

Fontes (todas automáticas; cada número diz de onde veio):
  - Yahoo Finance: preço, histórico, volume e proventos pagos (todos os ETFs).
  - Gestoras, nas páginas e APIs oficiais:
      Grão (yield equivalente pelo preço de tela e duration, calculados com os preços da ANBIMA),
      iShares EUA (taxa, yield SEC de 30 dias, yield até o vencimento, duration efetiva),
      iShares Reino Unido (taxa, yield até o vencimento, duration efetiva),
      Vanguard EUA (taxa, duration, yield até o vencimento, yield SEC, proventos),
      J.P. Morgan (taxa, yield até o vencimento e carteira diária), Avantis e State Street (taxa).
  - SEC, formulário N-PORT (carteira trimestral oficial dos fundos americanos registrados).
  - CVM, Carteira (CDA): carteira mensal dos ETFs brasileiros.
Conferência: a taxa da gestora é comparada com a do Yahoo Finance, e os proventos do Yahoo com os da Vanguard
(EUA) e da B3 (Brasil); a diferença aparece na página.

Lista: data/etfs.json. Saída: data/etfs/<TICKER>.json e data/etfs/_index.json.
Uso: python pipeline/etfs.py
"""
from __future__ import annotations

import datetime as dt
import html as H
import json
import math
import re
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

import pandas as pd
import requests
import yfinance as yf

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sources as S  # noqa: E402

RAIZ = Path(__file__).resolve().parents[1]
DATA = RAIZ / "data"
SAIDA = DATA / "etfs"
CACHE = Path(__file__).resolve().parent / ".cache" / "etf"
HOJE = dt.date.today()
NAV = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
       "Accept": "application/json,text/html,*/*", "Accept-Language": "en-US,en;q=0.9"}


def num(x):
    try:
        v = float(str(x).replace("%", "").replace("$", "").replace(",", "").strip())
        return v if math.isfinite(v) else None
    except (TypeError, ValueError):
        return None


def pagina(url: str, timeout: int = 60) -> str:
    r = requests.get(url, headers=NAV, timeout=timeout)
    r.raise_for_status()
    return r.text


def texto(html_: str) -> str:
    s = re.sub(r"<script[^>]*>.*?</script>|<style[^>]*>.*?</style>", " ", html_, flags=re.S)
    return re.sub(r"\s+", " ", H.unescape(re.sub(r"<[^>]+>", " ", s)))


# ---------------------------------------------------------------- Yahoo: preço, volatilidade, proventos
PENCE = {"fator": 100, "desde": "1900-01-01", "so_preco": True}


def _sem_fuso(h: pd.DataFrame) -> pd.DataFrame:
    h = h.copy()
    h.index = (h.index.tz_localize(None) if getattr(h.index, "tz", None) is not None else h.index).normalize()
    return h


def emendar_historico(h: pd.DataFrame, outra: dict) -> pd.DataFrame:
    """Linha nova com pouco histórico no Yahoo: completa com outra linha do mesmo ETP (mesmo ISIN) em outra moeda,
    convertida pelo câmbio do dia, só nos dias antes do primeiro pregão da linha principal."""
    o = yf.Ticker(outra["yahoo"]).history(period="6y", interval="1d", auto_adjust=False, actions=True)
    if o is None or o.empty:
        return h
    if outra.get("pence"):
        o = S.normalizar_cotacao(o, PENCE)
    fx = yf.Ticker(outra["cambio"]).history(period="6y", interval="1d")["Close"]
    h, o, fx = _sem_fuso(h), _sem_fuso(o), _sem_fuso(fx.to_frame())["Close"]
    o = o[o.index < h.index[0]]
    f = fx.reindex(o.index, method="ffill")
    for c in ("Open", "High", "Low", "Close", "Adj Close", "Dividends"):
        if c in o.columns:
            o[c] = o[c] * f
    o = o[o["Close"].notna()]
    return pd.concat([o, h]).sort_index()


def limpar_alavancado(h: pd.DataFrame) -> pd.DataFrame:
    """ETP alavancado: o Yahoo às vezes não ajusta o grupamento de cotas da emissora e tem pregões com preço errado.
    Grupamento (cota multiplicada ou dividida por 3 ou mais num dia, sem volta no dia seguinte): o histórico começa depois dele.
    Preço isolado (alta de mais de 30% desfeita em mais de 15% no dia seguinte): o pregão sai."""
    c = h["Close"]
    r = c / c.shift(1)
    for i in range(len(r) - 1, 0, -1):
        if r.iloc[i] >= 3 or r.iloc[i] <= 1 / 3:
            h = h.iloc[i:]
            break
    c = h["Close"]
    r = (c / c.shift(1)).to_numpy()
    fora = [h.index[i] for i in range(1, len(h) - 1) if r[i] > 1.3 and r[i + 1] < 0.85 and abs(r[i] * r[i + 1] - 1) < 0.1]
    return h.drop(fora)


def mercado(e: dict) -> dict:
    tk = yf.Ticker(e["yahoo"])
    h = tk.history(period="6y", interval="1d", auto_adjust=False, actions=True)
    if h is not None and not h.empty and e.get("cotacao_em_pence"):
        h = S.normalizar_cotacao(h, PENCE)   # pence para libras
    if h is None or h.empty:
        raise RuntimeError("sem histórico no Yahoo")
    h = h[h["Close"].notna()]
    if e.get("yahoo_historico"):
        h = emendar_historico(h, e["yahoo_historico"])
    if e.get("alavancagem"):
        h = limpar_alavancado(h)
    c = h["Close"]
    ult = float(c.iloc[-1])
    out = {"preco": round(ult, 4), "data_preco": c.index[-1].strftime("%Y-%m-%d"),
           "var_dia": float(c.iloc[-1] / c.iloc[-2] - 1) if len(c) > 1 else None}
    um_ano = c.index[-1] - pd.Timedelta(days=365)
    a12 = c[c.index <= um_ano]
    out["var_12m"] = float(ult / a12.iloc[-1] - 1) if len(a12) else None
    ini_ano = c[c.index.year < c.index[-1].year]
    out["var_ano"] = float(ult / ini_ano.iloc[-1] - 1) if len(ini_ano) else None
    r = (c / c.shift(1)).apply(math.log).dropna()
    r12 = r[r.index > um_ano]
    out["volatilidade"] = float(r12.std() * math.sqrt(252)) if len(r12) >= 40 else None
    out["vol_desde_lancamento"] = len(r) < 240
    out["dias_volatilidade"] = int(len(r12))
    v = (h["Volume"] * h["Close"]).tail(21)
    out["liquidez_21"] = float(v.mean()) if len(v) and v.mean() > 0 else None
    out["min_52s"], out["max_52s"] = float(c[c.index > um_ano].min()), float(c[c.index > um_ano].max())
    # gráfico: fechamento semanal de até 5 anos
    sem = c[c.index > c.index[-1] - pd.Timedelta(days=5 * 365 + 7)].resample("W-FRI").last().dropna()
    out["semanal"] = [[d.strftime("%Y-%m-%d"), round(float(x), 4)] for d, x in sem.items()]
    dv = h["Dividends"][h["Dividends"] > 0] if "Dividends" in h else pd.Series(dtype=float)
    out["proventos"] = [{"data_com": d.strftime("%Y-%m-%d"), "valor": round(float(x), 6), "fonte": "Yahoo Finance"} for d, x in dv.items()]
    soma12 = float(dv[dv.index > um_ano].sum()) if len(dv) else 0.0
    out["rend_12m"] = soma12 or None
    out["dy_12m"] = soma12 / ult if soma12 and ult else None
    try:
        info = tk.info or {}
    except Exception:
        info = {}
    moeda = info.get("currency")
    out["moeda_cotacao"] = moeda
    taxa_y = info.get("netExpenseRatio") or info.get("annualReportExpenseRatio")
    out["taxa_yahoo"] = taxa_y / 100 if taxa_y else None   # o Yahoo manda em pontos percentuais (0.03 = 0,03% ao ano)
    return out


# ---------------------------------------------------------------- Grão (B3): yield equivalente pelo preço de tela
def grao(e: dict) -> dict:
    s = pagina(e["pagina"])
    t = texto(s)
    out = {"fonte": "Grão (página oficial do ETF, preços ANBIMA de D-1)", "link": e["pagina"]}
    m = re.search(r"taxa total[^.]*?de apenas ([\d,]+)% ao ano", t, re.I)
    mg, mc = re.search(r"Taxa Global:? ([\d,]+)%", t, re.I), re.search(r"Taxa de Cust[óo]dia:? ([\d,]+)%", t, re.I)
    if m:
        out["taxa"] = num(m.group(1).replace(",", ".")) / 100
    elif mg:
        out["taxa"] = (num(mg.group(1).replace(",", ".")) + (num(mc.group(1).replace(",", ".")) if mc else 0)) / 100
        out["taxa_partes"] = f"taxa global {mg.group(1)}%" + (f" + custódia {mc.group(1)}%" if mc else "")
    i = t.find("Relação Preço vs Yield Equivalente")
    if i < 0:
        m = re.search(r"prazo médio[^.]{0,40}?([\d.]+) dias", t, re.I)
        if m:
            out["pmc_dias"] = int(m.group(1).replace(".", ""))
            out["duration"] = round(out["pmc_dias"] / 365, 2)
        return out
    blk = t[i:i + 2500]
    m = re.search(r"Data-Base: (\d{2}/\d{2}/\d{4})", blk)
    out["data"] = dt.datetime.strptime(m.group(1), "%d/%m/%Y").strftime("%Y-%m-%d") if m else None
    m = re.search(r"Yield Equiv\.( \(IPCA\+\))? ([\d,]+)%", blk)
    out["indexador"] = "IPCA+" if m and m.group(1) else "pré"
    out["yield_cota"] = num(m.group(2).replace(",", ".")) / 100 if m else None
    m = re.search(r"Cota Fechamento D-1 R\$ ([\d,]+)", blk)
    out["cota_ref"] = num(m.group(1).replace(",", ".")) if m else None
    m = re.search(r"Duration ([\d,]+) anos", blk)
    out["duration"] = num(m.group(1).replace(",", ".")) if m else None
    tab = re.findall(r"R\$ ([\d,]+) ([\d,]+)% ([+-]?\d+)", blk)
    out["tabela"] = [[num(p.replace(",", ".")), num(y.replace(",", ".")) / 100] for p, y, _ in tab]
    return out


def yield_no_preco(tab: list, preco: float) -> float | None:
    """Interpola (ou estende pela inclinação) a tabela preço x yield da gestora no preço de tela."""
    pts = sorted([p for p in tab if p[0] and p[1] is not None])
    if len(pts) < 2 or not preco:
        return None
    for (p0, y0), (p1, y1) in zip(pts, pts[1:]):
        if p0 <= preco <= p1:
            return y0 + (y1 - y0) * (preco - p0) / (p1 - p0)
    (p0, y0), (p1, y1) = (pts[0], pts[1]) if preco < pts[0][0] else (pts[-2], pts[-1])
    return y0 + (y1 - y0) * (preco - p0) / (p1 - p0)


# ---------------------------------------------------------------- iShares EUA (lista de produtos, JSON oficial)
_ISH = {}


def ishares_us(ticker: str) -> dict:
    if not _ISH:
        u = ("https://www.ishares.com/us/product-screener/product-screener-v3.1.jsn?dcrPath=/templatedata/config/product-screener-v3/data/"
             "en/us-ishares/ishares-product-screener-backend-config&siteEntryPassthrough=true")
        d = requests.get(u, headers=NAV, timeout=90).json()
        for v in d.values():
            _ISH[v.get("localExchangeTicker")] = v
    v = _ISH.get(ticker)
    if not v:
        return {}
    r = lambda k: (v.get(k) or {}).get("r") if isinstance(v.get(k), dict) else None  # noqa: E731
    out = {"fonte": "iShares (BlackRock), lista oficial de produtos", "link": "https://www.ishares.com" + v.get("productPageUrl", "")}
    if r("ter") is not None:
        out["taxa"] = r("ter") / 100
    for k, dest in [("thirtyDaySecYield", "yield_sec"), ("weightedAvgYieldToMaturity", "ytm"), ("twelveMonTrlYield", "yield_12m")]:
        if r(k) is not None:
            out[dest] = r(k) / 100
    if r("effectiveDuration") is not None:
        out["duration"] = r("effectiveDuration")
    d = r("thirtyDaySecYieldAsOf") or r("yieldToWorstAsOf") or r("navAmountAsOf")
    out["data"] = f"{str(d)[:4]}-{str(d)[4:6]}-{str(d)[6:8]}" if d else None
    return out


# ---------------------------------------------------------------- iShares Reino Unido (página do produto)
def ishares_uk(caminho: str) -> dict:
    url = "https://www.ishares.com" + caminho + "?siteEntryPassthrough=true"
    t = texto(pagina(url, 120))
    out = {"fonte": "iShares (BlackRock), página oficial do ETF", "link": url.split("?")[0]}
    m = re.search(r"Total Expense Ratio ([\d.]+)%", t)
    if m:
        out["taxa"] = num(m.group(1)) / 100
    m = re.search(r"Average Yield to Maturity as of (\d{2}/\w{3,4}/\d{4}) ([\d.]+)%", t) or re.search(r"Weighted Avg(?:erage)? Yield To Maturity as of (\d{2}/\w{3,4}/\d{4}) ([\d.]+)%", t, re.I)
    if m:
        out["ytm"] = num(m.group(2)) / 100
        try:
            out["data"] = dt.datetime.strptime(m.group(1).replace("Sept", "Sep"), "%d/%b/%Y").strftime("%Y-%m-%d")
        except ValueError:
            pass
    m = re.search(r"Effective Duration as of \S+ ([\d.]+)", t)
    if m:
        out["duration"] = num(m.group(1))
    m = re.search(r"Distribution Yield as of \S+ ([\d.]+)%", t)
    if m:
        out["yield_12m"] = num(m.group(1)) / 100
    # composição por setor (a página não traz a lista de títulos sem JavaScript)
    m = re.search(r"Exposure Breakdowns .*?% of Market Value as of (\d{2}/\w{3,4}/\d{4}) Type Fund (.*?)(?: Show More| Allocations are subject)", t)
    if m:
        pares = re.findall(r"([A-Za-z][A-Za-z/&,\-\. ]*?) (-?\d+\.\d+)", m.group(2))
        out["carteira"] = [{"nome": SETOR_EN.get(n.strip(), n.strip()), "peso": num(v) / 100} for n, v in pares if num(v) and num(v) > 0]
        out["tipo_carteira"] = "setor"
        out["fonte_carteira"] = "iShares (BlackRock), exposição por setor na página oficial"
        try:
            out["data_carteira"] = dt.datetime.strptime(m.group(1).replace("Sept", "Sep"), "%d/%b/%Y").strftime("%Y-%m-%d")
        except ValueError:
            pass
    return out


SETOR_EN = {"Treasuries": "Títulos públicos", "Treasury": "Títulos públicos", "Agency Fixed Rate": "Hipotecas de agências (taxa fixa)",
            "Owned No Guarantee": "Estatais sem garantia do governo", "Banking": "Bancos", "Supranational": "Organismos supranacionais",
            "Mortgage Collateralized": "Títulos lastreados em hipotecas", "Local Government": "Governos locais", "Consumer Cyclical": "Consumo cíclico",
            "Consumer Non-Cyclical": "Consumo não cíclico", "Government Guaranteed": "Garantidos pelo governo", "Electric": "Energia elétrica",
            "Sovereign": "Dívida soberana", "Communications": "Comunicações", "Technology": "Tecnologia", "Insurance": "Seguros", "Energy": "Petróleo e gás",
            "Capital Goods": "Bens de capital", "Basic Industry": "Indústria de base", "Transportation": "Transporte", "Reits": "Fundos imobiliários (REITs)",
            "Cash and/or Derivatives": "Caixa e derivativos", "Brokerage/Asset Managers/Exchanges": "Corretoras e gestoras", "Finance Companies": "Financeiras",
            "Natural Gas": "Gás natural", "Covered": "Covered bonds", "Agency": "Agências do governo", "Other Utility": "Outros serviços públicos",
            "Asset Backed": "Lastreados em recebíveis", "Industrial Other": "Outras indústrias", "Financial Other": "Outras financeiras", "Cash": "Caixa"}


# ---------------------------------------------------------------- Vanguard EUA (API do site)
def _vg(url: str) -> dict:
    for k in range(3):
        try:
            return requests.get(url, headers={**NAV, "Accept": "application/json"}, timeout=60).json()
        except ValueError:
            time.sleep(2 + 3 * k)
    return {}


def vanguard(ticker: str) -> dict:
    base = f"https://investor.vanguard.com/vmf/api/{ticker}"
    out = {"fonte": "Vanguard, site oficial do ETF", "link": f"https://investor.vanguard.com/investment-products/etfs/profile/{ticker.lower()}"}
    p = _vg(base + "/profile").get("fundProfile", {})
    if num(p.get("expenseRatio")) is not None:
        out["taxa"] = num(p["expenseRatio"]) / 100
    c = _vg(base + "/characteristic")
    fi = (c.get("fixedIncomeCharacteristic") or {}).get("fund") or {}
    if fi:
        out["duration"] = num(str(fi.get("averageDuration", "")).replace("years", ""))
        out["ytm"] = num(fi.get("yieldToMaturity")) / 100 if num(fi.get("yieldToMaturity")) is not None else None
        out["data_carteira"] = str(fi.get("averageDurationDate", ""))[:10] or None
    d = _vg(base + "/distribution").get("divCapGain", {})
    itens = d.get("item") or []
    if itens and (itens[0].get("yield") or {}).get("yieldPct"):
        out["yield_sec"] = num(itens[0]["yield"]["yieldPct"]) / 100
        out["data"] = str(itens[0]["yield"].get("asOfDate", ""))[:10] or None
    out["proventos_gestora"] = [{"data_com": str(x.get("recordDate", ""))[:10], "valor": num(x.get("perShareAmount")), "tipo": x.get("type")}
                                for x in itens if num(x.get("perShareAmount"))]
    out["frequencia"] = d.get("distributionFrequency")
    return out


# ---------------------------------------------------------------- J.P. Morgan (API do site)
def jpm(isin: str) -> dict:
    u = f"https://am.jpmorgan.com/FundsMarketingHandler/product-data?cusip={isin}&country=gb&role=adv&language=en&userLoggedIn=false"
    d = requests.get(u, headers=NAV, timeout=90).json().get("fundData", {})
    fees = ((d.get("shareClass") or {}).get("fees") or {})
    out = {"fonte": "J.P. Morgan Asset Management, site oficial do ETF", "link": f"https://am.jpmorgan.com/gb/en/asset-management/adv/products/{isin.lower()}"}
    if fees.get("totalExpenseRatio") is not None:
        out["taxa"] = fees["totalExpenseRatio"] / 100
    if d.get("bondYTM") is not None:
        out["ytm"] = d["bondYTM"] / 100
    out["duration_texto"] = "meta de até 1 ano, pelo regulamento"
    dh = (d.get("dailyHoldings") or {})
    out["carteira"] = [{"nome": x.get("securityDescription"), "peso": (x.get("marketValuePercent") or 0) / 100} for x in (dh.get("data") or [])]
    out["data_carteira"] = dh.get("effectiveDate")
    return out


# ---------------------------------------------------------------- Avantis e State Street (taxa na página)
def avantis(slug: str) -> dict:
    url = f"https://www.avantisinvestors.com/avantis-investments/{slug}/"
    t = texto(pagina(url))
    m = re.search(r"NET EXPENSE RATIO ([\d.]+)%", t)
    return {"fonte": "Avantis Investors, página oficial do ETF", "link": url, **({"taxa": num(m.group(1)) / 100} if m else {})}


def ssga(slug: str) -> dict:
    url = f"https://www.ssga.com/us/en/intermediary/etfs/the-financial-select-sector-spdr-fund-{slug}"
    s = pagina(url)
    m = re.search(r'Gross Expense Ratio.{0,400}?"originalValue":"([\d.]+)"', s, re.S)
    t = texto(s)
    out = {"fonte": "State Street (SPDR), página oficial do ETF", "link": url}
    if m:
        out["taxa"] = num(m.group(1)) / 100
    m = re.search(r"30 Day SEC Yield (?:as of [A-Za-z]{3} \d{2} \d{4} )?([\d.]+)%", t)
    if m:
        out["yield_sec"] = num(m.group(1)) / 100
    return out


# ---------------------------------------------------------------- SEC N-PORT (carteira trimestral)
def nport(serie: str) -> dict:
    r = S.get(f"https://efts.sec.gov/LATEST/search-index?q=%22{serie}%22&forms=NPORT-P", tentativas=2).json()
    hs = sorted(r["hits"]["hits"], key=lambda h: (h["_source"].get("period_ending", ""), h["_source"].get("file_date", "")), reverse=True)
    if not hs:
        return {}
    h = hs[0]
    adsh, doc = h["_id"].split(":")
    cik = int(h["_source"]["ciks"][0])
    arq = CACHE / f"nport2_{serie}_{adsh}.json"
    if arq.exists():
        return json.loads(arq.read_text(encoding="utf-8"))
    url = f"https://www.sec.gov/Archives/edgar/data/{cik}/{adsh.replace('-', '')}/{doc}"
    xml = S.get(url, tentativas=2, timeout=180).content
    raiz = ET.fromstring(xml)
    ns = {"n": raiz.tag.split("}")[0].strip("{")} if raiz.tag.startswith("{") else {}
    q = (lambda p: p if not ns else "n:" + p.replace("/", "/n:"))  # noqa: E731
    pos = []
    for s in raiz.iter(("{%s}invstOrSec" % ns["n"]) if ns else "invstOrSec"):
        f = lambda k: (s.find(q(k), ns).text if s.find(q(k), ns) is not None else None)  # noqa: E731
        tk = s.find(q("identifiers/ticker"), ns)
        pos.append({"nome": (f("name") or "").strip(), "titulo": (f("title") or "").strip(), "pct": num(f("pctVal")) or 0,
                    "valor": num(f("valUSD")) or 0, "tipo": f("assetCat"), "emissor": f("issuerCat"), "pais": f("invCountry"),
                    "ticker": tk.get("value") if tk is not None else None, "venc": f("debtSec/maturityDt"), "cupom": num(f("debtSec/couponRt"))})
    out = {"posicoes": pos, "periodo": h["_source"].get("period_ending"), "entregue": h["_source"].get("file_date"),
           "link": f"https://www.sec.gov/Archives/edgar/data/{cik}/{adsh.replace('-', '')}/"}
    CACHE.mkdir(parents=True, exist_ok=True)
    arq.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    return out


TESOURO = re.compile(r"^(united states treasury|us treasury|u\.s\. treasury|united states of america|treasury bill|us tsy|u s treasury)", re.I)


COMUNS = {"BANK", "LIFE", "STEEL", "POWER", "MOTOR", "INDIA", "GROUP", "TATA", "OIL", "GAS", "AND", "OF", "THE"}


def limpa_nome(nome: str) -> str:
    if re.search(r"cash funds|money market|liquidity fund|BlackRock Funds III", nome, re.I):
        return "Fundo de caixa"
    nome = re.sub(r"\s*/The$", "", nome).strip(" ,&")
    nome = re.sub(r",?\s+inc$", "", nome, flags=re.I).strip(" ,&")
    nome = re.sub(r"(\s+(corp|llc|inc|ltd|co|lp|plc|sa|nv|ag|hldgs|holdings|llc/cap|cap))+$", "", nome, flags=re.I).strip(" ,&/")
    if len(nome.split()) > 1 and sum(1 for w in nome.split() if w.isupper() and len(w) > 2) >= len(nome.split()) // 2:
        nome = " ".join(w if (len(w) <= 5 and w.isupper() and w not in COMUNS) else w.capitalize() for w in nome.split())
    return nome


def completa_nport(n: dict, rf: bool) -> list[dict]:
    """Carteira completa: em ações, uma linha por empresa (com o código); em renda fixa, um título por linha."""
    if not rf:
        tks = {}
        for p in n.get("posicoes", []):
            if p.get("ticker") and p["pct"] > 0:
                nm = limpa_nome(re.sub(r",?\s+(class [a-z]|cl [a-z]|inc\.?|incorporated|corp\.?|corporation|co\.?|company|ltd\.?|limited|plc|n\.v\.|s\.a\.|ag|se)$", "", p["nome"] or p["titulo"], flags=re.I).strip(" ,"))
                tks.setdefault(nm, re.sub(r"[^A-Z0-9.]", "", p["ticker"].upper())[:12])
        return [{**x, **({"tk": tks[x["nome"]]} if tks.get(x["nome"]) else {})} for x in agrupa_nport(n, False)]
    out = []
    for p in sorted(n.get("posicoes", []), key=lambda x: -x["pct"]):
        if p["pct"] <= 0:
            continue
        nome = "Tesouro americano" if TESOURO.search(p["nome"] or "") else limpa_nome(p["nome"] or p["titulo"])
        det = []
        if p.get("cupom") is not None:
            det.append(f"cupom {str(round(p['cupom'], 3)).replace('.', ',')}%")
        if p.get("venc"):
            det.append(f"vence {p['venc'][5:7]}/{p['venc'][:4]}")
        out.append({"nome": nome, "peso": p["pct"] / 100, **({"det": " · ".join(det)} if det else {})})
    return out


def agrupa_nport(n: dict, por_emissor: bool) -> list[dict]:
    """Junta classes da mesma empresa (GOOG e GOOGL) e, em renda fixa, os títulos do mesmo emissor."""
    g = {}
    for p in n.get("posicoes", []):
        if p["pct"] <= 0:
            continue
        nome = p["nome"] or p["titulo"]
        if por_emissor and TESOURO.search(nome):
            nome = "Tesouro americano"
        if not por_emissor:
            for _ in range(2):
                nome = re.sub(r",?\s+(class [a-z]|cl [a-z]|inc\.?|incorporated|corp\.?|corporation|co\.?|company|ltd\.?|limited|plc|n\.v\.|s\.a\.|ag|se)$", "", nome, flags=re.I).strip(" ,")
        nome = limpa_nome(nome)
        g[nome] = g.get(nome, 0) + p["pct"] / 100
    return [{"nome": k, "peso": v} for k, v in sorted(g.items(), key=lambda x: -x[1])]


# ---------------------------------------------------------------- CVM, carteira (CDA) dos ETFs brasileiros
SELIC = {"210100": "LFT", "760199": "NTN-B", "100000": "LTN", "950199": "NTN-F", "760100": "NTN-B", "770100": "NTN-C"}


def fmt_cnpj(c: str) -> str:
    c = re.sub(r"\D", "", c).zfill(14)
    return f"{c[:2]}.{c[2:5]}.{c[5:8]}/{c[8:12]}-{c[12:]}"


def cda_etfs(cnpjs: list[str]) -> dict:
    """Carteira mensal (CDA) da CVM. Os fundos de índice ficam no arquivo cda_fie; o mês mais novo costuma vir parcial,
    então cada ETF usa o mês mais recente em que aparece (até 5 meses para trás)."""
    import zipfile
    import fi_infra
    falta, out = {fmt_cnpj(c) for c in cnpjs}, {}
    for k in range(0, 6):
        if not falta:
            break
        d = HOJE.replace(day=1) - pd.DateOffset(months=k)
        a = f"{d.year}{d.month:02d}"
        arq = fi_infra.baixar(f"{fi_infra.CVM_FI}/CDA/DADOS/cda_fi_{a}.zip", fi_infra.CACHE / f"cda_fi_{a}.zip", 24 if k <= 2 else None)
        if not arq:
            continue
        try:
            z = zipfile.ZipFile(arq)
        except zipfile.BadZipFile:
            continue
        for nome in z.namelist():
            if not nome.endswith(".csv") or "CONFID" in nome or "_PL_" in nome:
                continue
            for ch in pd.read_csv(z.open(nome), sep=";", encoding="latin1", dtype=str, chunksize=400000):
                if "CNPJ_FUNDO_CLASSE" not in ch:
                    break
                m = ch[ch["CNPJ_FUNDO_CLASSE"].isin(falta)]
                for c, g in m.groupby("CNPJ_FUNDO_CLASSE"):
                    out.setdefault(c, {"ref": f"{a[:4]}-{a[4:]}", "linhas": []})["linhas"].append(g)
        falta -= set(out)
    return {c: {"ref": v["ref"], "linhas": pd.concat(v["linhas"])} for c, v in out.items()}


_SND = {}


def nome_empresa(n: str) -> str:
    n = re.sub(r"\s+(S/A|S\.A\.?|SA|LTDA\.?|S\.A\. - EM RECUPERAÇÃO JUDICIAL)$", "", n.strip(), flags=re.I)
    sig = {"BTG", "CPFL", "CEMIG", "COPEL", "EDP", "CCR", "MRV", "BRK", "TIM", "RD", "JBS", "BRF", "XP", "B3", "SPE", "CTEEP", "ISA", "CSN", "SABESP", "TAG"}
    lig = {"E", "DE", "DO", "DA", "DOS", "DAS", "EM"}
    out = []
    for i, w in enumerate(n.split()):
        out.append(w if w in sig or (len(w) == 2 and w.isalpha() and w not in lig) else w.lower() if i and w in lig else w.capitalize())
    return " ".join(out)


def snd() -> dict:
    """Cadastro de debêntures do SND (ANBIMA): código, empresa, indexador, taxa e vencimento."""
    if _SND:
        return _SND
    arq = CACHE / "snd_caracteristicas.tsv"
    if not arq.exists() or time.time() - arq.stat().st_mtime > 24 * 3600:
        r = requests.get("https://www.debentures.com.br/exploreosnd/consultaadados/emissoesdedebentures/caracteristicas_e.asp?Ativo=", headers=NAV, timeout=240)
        r.raise_for_status()
        CACHE.mkdir(parents=True, exist_ok=True)
        arq.write_bytes(r.content)
    linhas = arq.read_bytes().decode("latin1").splitlines()
    i = next(k for k, l in enumerate(linhas) if l.startswith("Codigo do Ativo"))
    h = [x.strip() for x in linhas[i].split("\t")]
    ix = {k: h.index(k) for k in ("Codigo do Ativo", "Empresa", "Data de Vencimento", "indice", "Percentual Multiplicador/Rentabilidade", "Juros Criterio Novo - Taxa")}
    for l in linhas[i + 1:]:
        c = l.split("\t")
        if len(c) < len(h) - 5:
            continue
        g = lambda k: c[ix[k]].strip()  # noqa: E731
        idx, pct, tx = g("indice").upper(), num(g("Percentual Multiplicador/Rentabilidade").replace(",", ".")), num(g("Juros Criterio Novo - Taxa").replace(",", "."))
        fmt = lambda v: str(round(v, 2)).replace(".", ",")  # noqa: E731
        if idx in ("DI", "CDI"):
            rent = f"{fmt(pct)}% do CDI" if pct and pct > 100 and not tx else f"CDI + {fmt(tx)}%" if tx else "CDI"
        elif "IPCA" in idx:
            rent = f"IPCA + {fmt(tx)}%" if tx else "IPCA"
        elif idx in ("PRE", "PRÉ", "") and tx:
            rent = f"prefixada {fmt(tx)}%"
        else:
            rent = idx.title() if idx else ""
        v = g("Data de Vencimento")
        _SND[g("Codigo do Ativo")] = {"empresa": nome_empresa(g("Empresa")), "rent": rent, "venc": f"{v[3:5]}/{v[6:]}" if len(v) == 10 else ""}
    return _SND


def cda_br(cda: dict, cnpj: str) -> tuple[list[dict], str | None]:
    reg = cda.get(fmt_cnpj(cnpj))
    if not reg:
        return [], None
    linhas, tot = {}, 0.0
    for _, r in reg["linhas"].iterrows():
        g = lambda k: ("" if pd.isna(r.get(k)) else str(r.get(k)).strip())  # noqa: E731
        ap = g("TP_APLIC").lower()
        v = num(g("VL_MERC_POS_FINAL"))
        if not v or v <= 0 or any(w in ap for w in ("valores a pagar", "valores a receber", "obrigações", "passivas", "futuro", "swap", "opções", "termo")):
            continue
        tk, det = None, None
        if ap.startswith("ações"):
            nome = g("CD_ATIVO") or g("DS_ATIVO") or "Ação"
            tk = g("CD_ATIVO") or None
        elif "títulos públicos" in ap:
            tp, venc = SELIC.get(g("CD_SELIC"), "Título público"), g("DT_VENC")[:10]
            nome = f"{tp} {venc[5:7]}/{venc[:4]}" if len(venc) == 10 else tp
        elif "compromissadas" in ap or "disponibilidades" in ap:
            nome = "Caixa e compromissadas"
        elif "debêntures" in ap:
            cod = g("CD_ATIVO")
            try:
                inf = snd().get(cod) or {}
            except Exception as ex:
                print(f"SND: {ex}")
                inf = {}
            nome = f"{inf['empresa']} ({cod})" if inf.get("empresa") else (cod or g("EMISSOR").title() or "Debênture")
            det = " · ".join(x for x in (inf.get("rent"), f"vence {inf['venc']}" if inf.get("venc") else "") if x) or None
        elif "cotas de fundos" in ap:
            nome = "Cotas de fundos"
        else:
            nome = g("CD_ATIVO") or g("DS_ATIVO") or g("EMISSOR") or g("TP_APLIC")
        if nome not in linhas:
            linhas[nome] = {"v": 0.0, **({"tk": tk} if tk else {}), **({"det": det} if det else {})}
        linhas[nome]["v"] += v
        tot += v
    lst = [{"nome": k, "peso": x["v"] / tot, **{c: x[c] for c in ("tk", "det") if c in x}} for k, x in sorted(linhas.items(), key=lambda y: -y[1]["v"])] if tot else []
    return lst, reg["ref"]


def top10(lista: list[dict]) -> dict:
    lista = [x for x in lista if x.get("peso")]
    tot = sum(x["peso"] for x in lista) or 1
    t = [{**x, "peso": x["peso"] / tot if tot > 1.0 else x["peso"]} for x in lista[:10]]
    resto = max(0.0, 1 - sum(x["peso"] for x in t))
    return {"top": t, "outros": resto if resto > 0.0005 else 0.0, "n_posicoes": len(lista)}


# ---------------------------------------------------------------- documentos oficiais (CVM e SEC)
FORMS_SEC = {"N-CSR": "Relatório anual aos cotistas (N-CSR)", "N-CSRS": "Relatório semestral aos cotistas (N-CSRS)", "497K": "Resumo do prospecto (497K)",
             "10-K": "Relatório anual (10-K)", "10-Q": "Relatório trimestral (10-Q)", "NPORT-P": "Carteira trimestral (N-PORT)"}


def docs_sec(chave: str, tipos: list[str]) -> list[dict]:
    out = []
    for tp in tipos:
        u = f"https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK={chave}&type={tp}&dateb=&owner=include&count=10&output=atom"
        try:
            s = S.get(u, tentativas=2).text
        except Exception as ex:
            print(f"SEC {chave} {tp}: {ex}")
            continue
        for e in re.findall(r"<entry>(.*?)</entry>", s, re.S):
            f = re.search(r"<filing-type>(.*?)<", e)
            d = re.search(r"<filing-date>(.*?)<", e)
            l = re.search(r"<filing-href>(.*?)<", e)
            if f and d and l and f.group(1) in FORMS_SEC:
                out.append({"tipo": FORMS_SEC[f.group(1)], "entrega": d.group(1), "link": H.unescape(l.group(1)), "fonte": "SEC"})
        time.sleep(0.25)
    vistos, uniq = set(), []
    for x in sorted(out, key=lambda x: x["entrega"], reverse=True):
        if (x["tipo"], x["entrega"]) not in vistos:
            vistos.add((x["tipo"], x["entrega"]))
            uniq.append(x)
    return uniq[:10]


def documentos(e: dict) -> list[dict]:
    if e.get("cnpj"):
        import fi_infra
        return [{"tipo": x["tipo"], "entrega": (x.get("entrega") or "")[:10], "referencia": x.get("referencia"), "link": x["link"], "fonte": "CVM"}
                for x in fi_infra.documentos_cvm(fmt_cnpj(e["cnpj"]))[:20]]
    if e.get("sec_series"):
        return docs_sec(e["sec_series"], ["N-CSR", "497K"])
    if e.get("bolsa") != "Londres" and e.get("bolsa") != "B3":
        return docs_sec(e["ticker"], ["10-K", "10-Q"])
    return []


# ---------------------------------------------------------------- montagem
def montar(e: dict, anterior: dict | None, blocos_cda: dict) -> dict:
    t = e["ticker"]
    d = {k: e.get(k) for k in ("ticker", "nome", "gestora", "indice", "descricao", "bolsa", "moeda", "grupo", "classe", "distribui", "pagina", "ucits",
                                "etp", "alavancagem", "subjacente", "subjacente_nome", "isin", "emissor", "listagem", "setor", "bdr_de")}
    d["taxa"], d["taxa_fonte"] = e.get("taxa"), "cadastro conferido em duas fontes: " + " e ".join(e.get("taxa_fontes", []))
    try:
        d.update(mercado(e))
    except Exception as ex:
        print(f"{t}: Yahoo: {ex}")
        if anterior:
            for k in ("preco", "data_preco", "var_dia", "var_12m", "var_ano", "volatilidade", "liquidez_21", "semanal", "proventos", "rend_12m", "dy_12m", "min_52s", "max_52s"):
                d[k] = anterior.get(k)
    gest = {}
    try:
        if e.get("fonte_rf") == "grao":
            gest = grao(e)
        elif e.get("ishares_us"):
            gest = ishares_us(e["ishares_us"])
        elif e.get("ishares_uk"):
            gest = ishares_uk(e["ishares_uk"])
        elif e.get("vanguard"):
            gest = vanguard(e["vanguard"])
        elif e.get("fonte_rf") == "jpm":
            gest = jpm(e["isin"])
        elif e.get("avantis"):
            gest = avantis(e["avantis"])
        elif e.get("ssga"):
            gest = ssga(e["ssga"])
    except Exception as ex:
        print(f"{t}: gestora: {ex}")
        gest = (anterior or {}).get("gestora_dados") or {}
    d["gestora_dados"] = {k: v for k, v in gest.items() if k not in ("carteira", "tabela", "proventos_gestora")}
    if gest.get("taxa"):
        d["taxa"], d["taxa_fonte"] = gest["taxa"], gest["fonte"]
    # conferência da taxa com o Yahoo
    ty = d.get("taxa_yahoo")
    if d.get("taxa") and ty:
        d["taxa_conferencia"] = {"yahoo": ty, "bate": abs(ty - d["taxa"]) <= 0.00015}
    # renda fixa: yield e duration
    if e.get("classe") == "renda_fixa":
        rf = {"fonte": gest.get("fonte"), "link": gest.get("link"), "data": gest.get("data")}
        if gest.get("tabela"):
            yp = yield_no_preco(gest["tabela"], d.get("preco"))
            rf.update({"yield_tela": yp, "yield_cota": gest.get("yield_cota"), "cota_ref": gest.get("cota_ref"), "indexador": gest.get("indexador"),
                       "metodo": "tabela preço x yield da gestora, interpolada no preço de tela"})
        for k in ("ytm", "yield_sec", "yield_12m", "duration", "duration_texto", "data_carteira", "pmc_dias"):
            if gest.get(k) is not None:
                rf[k] = gest[k]
        if e.get("indexador"):
            rf["indexador"] = e["indexador"]
        if e.get("duration_texto") and not rf.get("duration_texto"):
            rf["duration_texto"] = e["duration_texto"]
        d["renda_fixa"] = {k: v for k, v in rf.items() if v is not None}
    # proventos: conferência com a gestora (Vanguard)
    if gest.get("proventos_gestora") and d.get("proventos"):
        y = {p["data_com"]: p["valor"] for p in d["proventos"]}
        comp = [(p["data_com"], p["valor"], y.get(p["data_com"])) for p in gest["proventos_gestora"] if p["tipo"] == "Dividend"][:4]
        dif = [c for c in comp if c[2] is None or abs(c[2] - c[1]) > 0.001]
        d["proventos_conferencia"] = {"fonte": "Vanguard", "comparados": len(comp), "divergentes": [c[0] for c in dif]}
        d["frequencia"] = gest.get("frequencia")
    # carteira
    cart, ref, fonte_cart, link_cart, completa = [], None, None, None, None
    if e.get("composicao_fixa"):
        cart = [{"nome": n, "peso": p} for n, p in e["composicao_fixa"]]
        fonte_cart = e.get("composicao_rotulo") or "Composição do fundo"
    elif gest.get("carteira"):
        cart, ref, link_cart = gest["carteira"], gest.get("data_carteira"), gest.get("link")
        fonte_cart = gest.get("fonte_carteira") or gest["fonte"] + ", carteira diária"
        completa = cart if not gest.get("tipo_carteira") else None
    elif e.get("sec_series") and not e.get("sem_carteira"):   # alavancado com derivativos: o N-PORT não diz nada útil
        try:
            n = nport(e["sec_series"])
            cart = agrupa_nport(n, e.get("classe") == "renda_fixa")
            completa = completa_nport(n, e.get("classe") == "renda_fixa")
            ref, fonte_cart, link_cart = n.get("periodo"), "SEC, formulário N-PORT (entregue em " + "/".join(reversed(str(n.get("entregue") or "")[:10].split("-"))) + ")", n.get("link")
        except Exception as ex:
            print(f"{t}: N-PORT: {ex}")
    elif e.get("cnpj"):
        cart, ref = cda_br(blocos_cda, e["cnpj"])
        fonte_cart = "CVM, carteira mensal do fundo (CDA)"
        completa = cart
    if not cart and e.get("ucits"):
        try:
            th = yf.Ticker(e["yahoo"]).funds_data.top_holdings
            if th is not None and len(th):
                cart = [{"nome": r["Name"], "peso": float(r["Holding Percent"])} for _, r in th.iterrows()]
                fonte_cart = "Yahoo Finance (dados da Morningstar)"
        except Exception as ex:
            print(f"{t}: Yahoo carteira: {ex}")
    if cart:
        tp = top10(cart) if not e.get("composicao_fixa") else {"top": cart, "outros": 0.0, "n_posicoes": len(cart)}
        if fonte_cart and fonte_cart.startswith("Yahoo"):
            tp["outros"] = max(0.0, 1 - sum(x["peso"] for x in tp["top"]))
            tp["n_posicoes"] = None
        d["carteira"] = {**tp, "ref": ref, "fonte": fonte_cart, "link": link_cart, "tipo": gest.get("tipo_carteira") if gest.get("carteira") else None}
        if completa and len(completa) > len(tp["top"]):
            tot = sum(x["peso"] for x in completa) or 1
            d["carteira"]["completa"] = [{**x, "peso": round(x["peso"] / tot if tot > 1.0 else x["peso"], 6)} for x in completa[:2000]]
            d["carteira"]["n_posicoes"] = len(completa)
    elif anterior and anterior.get("carteira"):
        d["carteira"] = anterior["carteira"]
    if e.get("metal_padrao") and d.get("carteira"):
        try:
            import metais_etf
            d["metais"] = metais_etf.exposicao(d["carteira"], e["metal_padrao"], t)
        except Exception as ex:
            print(f"{t}: metais: {ex}")
    try:
        d["documentos"] = documentos(e)
    except Exception as ex:
        print(f"{t}: documentos: {ex}")
        d["documentos"] = (anterior or {}).get("documentos") or []
    d["atualizado_em"] = dt.datetime.now().isoformat(timespec="seconds")
    return d


def main():
    cad = json.loads((DATA / "etfs.json").read_text(encoding="utf-8"))["etfs"]
    so = set(sys.argv[1:])
    SAIDA.mkdir(parents=True, exist_ok=True)
    blocos = {}
    cnpjs = [e["cnpj"] for e in cad if e.get("cnpj") and (not so or e["ticker"] in so)]
    if cnpjs:
        try:
            blocos = cda_etfs(cnpjs)
            print("CDA da CVM: " + ", ".join(f"{c} {v['ref']}" for c, v in blocos.items()))
        except Exception as ex:
            print(f"CDA: {ex}")
    idx = []
    for e in cad:
        arq = SAIDA / f"{e['ticker']}.json"
        ant = json.loads(arq.read_text(encoding="utf-8")) if arq.exists() else None
        if so and e["ticker"] not in so:
            if ant:
                idx.append(ant)
            continue
        d = montar(e, ant, blocos)
        arq.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        rf = d.get("renda_fixa") or {}
        print(f"{e['ticker']}: preço {d.get('preco')} taxa {d.get('taxa')} DY {d.get('dy_12m')} vol {d.get('volatilidade')} "
              f"yield {rf.get('yield_tela') or rf.get('ytm') or rf.get('yield_sec')} dur {rf.get('duration')} carteira {len((d.get('carteira') or {}).get('top', []))}")
        idx.append(d)
        time.sleep(0.3)
    resumo = [{k: d.get(k) for k in ("ticker", "nome", "gestora", "indice", "bolsa", "moeda", "grupo", "classe", "taxa", "preco", "var_dia", "data_preco",
                                       "var_ano", "var_12m", "dy_12m", "volatilidade", "liquidez_21", "distribui", "ucits",
                                       "etp", "alavancagem", "subjacente", "subjacente_nome", "setor", "bdr_de")} |
              {"yield": ((d.get("renda_fixa") or {}).get("yield_tela") or (d.get("renda_fixa") or {}).get("ytm") or (d.get("renda_fixa") or {}).get("yield_sec")),
               "duration": (d.get("renda_fixa") or {}).get("duration"), "yahoo": next((e["yahoo"] for e in cad if e["ticker"] == d["ticker"]), None)} for d in idx]
    (SAIDA / "_index.json").write_text(json.dumps({"atualizado_em": dt.datetime.now().isoformat(timespec="seconds"), "etfs": resumo},
                                                  ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(resumo)} ETFs gravados")


if __name__ == "__main__":
    main()
