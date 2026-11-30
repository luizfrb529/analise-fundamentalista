"""Aba 'Carteira dos gurus': carteiras públicas de grandes investidores, sempre pelo relatório oficial mais recente.

Fontes:
  SEC, formulário 13F-HR (trimestral, até 45 dias após o fim do trimestre): ações americanas de cada gestora (CIK em
    data/gurus.json). Opções (puts/calls) e títulos de dívida (quantidade em PRN, como debêntures conversíveis) ficam fora. O 13F identifica o papel pelo CUSIP; o ticker vem do OpenFIGI
    (Bloomberg, mapeamento aberto), guardado em data/fontes/cusip_ticker.json. Setor pelo código SIC da SEC.
  CVM, carteira mensal dos fundos (CDA, bloco de ações): fundos dos gurus brasileiros (CNPJ em data/gurus.json).
    A CVM permite sigilo de até 90 dias (às vezes mais): vale o mês mais recente com a carteira aberta.
Comparação com o relatório anterior (13F do trimestre anterior; na CVM, carteira aberta de 3 meses antes) para
classificar cada posição em nova, aumentou, reduziu, mantida ou zerada.
Grava data/gurus/indice.json e data/gurus/<id>.json.
Uso: python pipeline/gurus.py [--cvm]   (--cvm força baixar a carteira da CVM fora da segunda-feira)
"""
from __future__ import annotations

import datetime as dt
import functools
import json
import re
import sys
import time
import zipfile
from pathlib import Path

import pandas as pd
import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sources as S  # noqa: E402

RAIZ = Path(__file__).resolve().parents[1]
CONF = RAIZ / "data" / "gurus.json"
SAIDA = RAIZ / "data" / "gurus"
CUSIP = RAIZ / "data" / "fontes" / "cusip_ticker.json"
SIC = RAIZ / "data" / "fontes" / "sec_setores.json"
CACHE_FI = Path(__file__).resolve().parent / ".cache" / "fi"
CVM_FI = "https://dados.cvm.gov.br/dados/FI/DOC"
H = {"User-Agent": S.UA}
HOJE = dt.date.today()


# ------------------------------------------------------------------ SEC 13F
def _sec(url: str):
    for k in range(4):
        r = requests.get(url, headers=H, timeout=60)
        if r.status_code == 200:
            time.sleep(0.15)
            return r
        time.sleep(2 * (k + 1))
    r.raise_for_status()


def filings_13f(cik: int) -> list[dict]:
    """13F-HR por período (o mais recente primeiro), com a última versão de cada período."""
    j = _sec(f"https://data.sec.gov/submissions/CIK{cik:010d}.json").json()
    f = j["filings"]["recent"]
    por = {}
    for i, form in enumerate(f["form"]):
        if form not in ("13F-HR", "13F-HR/A"):
            continue
        per = f["reportDate"][i]
        item = {"acc": f["accessionNumber"][i], "periodo": per, "data": f["filingDate"][i], "form": form}
        # emenda que só acrescenta posições (13F-HR/A do tipo "new holdings") fica de fora; vale o 13F-HR original
        if per not in por or (form == "13F-HR" and por[per]["form"] != "13F-HR"):
            por[per] = item
    return [por[k] for k in sorted(por, reverse=True)]


def infotable(cik: int, acc: str) -> list[dict]:
    base = f"https://www.sec.gov/Archives/edgar/data/{cik}/{acc.replace('-', '')}"
    itens = _sec(f"{base}/index.json").json()["directory"]["item"]
    xmls = [x["name"] for x in itens if x["name"].lower().endswith(".xml") and x["name"].lower() != "primary_doc.xml"]
    linhas = []
    for nome in xmls:
        t = _sec(f"{base}/{nome}").text
        if "infoTable" not in t:
            continue
        t = re.sub(r"<(/?)[\w-]+:", r"<\1", t)   # tira prefixos de namespace
        for bloco in re.findall(r"<infoTable>(.*?)</infoTable>", t, re.S):
            def g(tag):
                m = re.search(rf"<{tag}>\s*([^<]*?)\s*</{tag}>", bloco)
                return m.group(1) if m else None
            if g("putCall") or (g("sshPrnamtType") or "").upper() == "PRN":   # opções e títulos de dívida (conversíveis) ficam fora
                continue
            linhas.append({"nome": g("nameOfIssuer"), "classe": g("titleOfClass"), "cusip": (g("cusip") or "").upper(),
                           "valor": float(g("value") or 0), "qtd": float(g("sshPrnamt") or 0), "tipo_qtd": g("sshPrnamtType")})
    # o mesmo papel aparece em várias linhas (um por gestor/discrição): soma
    agg = {}
    for x in linhas:
        a = agg.setdefault(x["cusip"], {**x, "valor": 0.0, "qtd": 0.0})
        a["valor"] += x["valor"]
        a["qtd"] += x["qtd"]
    return list(agg.values())


def mapear_cusips(cusips: list[str]) -> dict:
    cache = json.loads(CUSIP.read_text(encoding="utf-8")) if CUSIP.exists() else {}
    faltam = [c for c in dict.fromkeys(cusips) if c and c not in cache]
    for i in range(0, len(faltam), 10):
        lote = faltam[i:i + 10]
        for k in range(6):
            r = requests.post("https://api.openfigi.com/v3/mapping", timeout=60,
                              json=[{"idType": "ID_CUSIP", "idValue": c, "exchCode": "US"} for c in lote])
            if r.status_code == 429:
                time.sleep(15)
                continue
            break
        if r.status_code != 200:
            print(f"OpenFIGI {r.status_code}: lote ignorado")
            continue
        for c, res in zip(lote, r.json()):
            d = (res.get("data") or [{}])[0]
            cache[c] = {"ticker": (d.get("ticker") or "").replace("/", "-") or None, "nome": d.get("name"), "tipo": d.get("securityType")}
        time.sleep(2.5)   # sem chave: 25 pedidos por minuto
        if i and i % 500 == 0:
            CUSIP.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
            print(f"  OpenFIGI: {i}/{len(faltam)}")
    CUSIP.parent.mkdir(parents=True, exist_ok=True)
    CUSIP.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
    return cache


def setor_sic(sic: int | None) -> str:
    if not sic:
        return "Outros"
    faixas = [(100, 999, "Agro"), (1000, 1299, "Mineração"), (1300, 1399, "Petróleo e gás"), (1400, 1499, "Mineração"),
              (1500, 1799, "Construção"), (2000, 2199, "Consumo não cíclico"), (2200, 2399, "Consumo cíclico"),
              (2400, 2699, "Materiais básicos"), (2700, 2799, "Mídia e comunicação"), (2800, 2829, "Materiais básicos"),
              (2830, 2836, "Saúde"), (2837, 2899, "Consumo não cíclico"), (2900, 2999, "Petróleo e gás"),
              (3000, 3499, "Indústria"), (3500, 3569, "Indústria"), (3570, 3579, "Tecnologia"), (3580, 3599, "Indústria"),
              (3600, 3699, "Tecnologia"), (3700, 3709, "Indústria"), (3710, 3716, "Consumo cíclico"), (3717, 3799, "Indústria"),
              (3800, 3839, "Indústria"), (3840, 3851, "Saúde"), (3852, 3999, "Consumo cíclico"), (4000, 4799, "Transporte e logística"),
              (4800, 4899, "Mídia e comunicação"), (4900, 4999, "Energia elétrica e saneamento"), (5000, 5199, "Indústria"),
              (5200, 5999, "Varejo e consumo cíclico"), (6000, 6499, "Financeiro"), (6500, 6599, "Imobiliário"),
              (6700, 6797, "Financeiro"), (6798, 6798, "Imobiliário"), (6799, 6799, "Financeiro"), (7000, 7099, "Consumo cíclico"),
              (7370, 7379, "Tecnologia"), (7800, 7999, "Mídia e comunicação"), (8000, 8099, "Saúde"), (8700, 8799, "Serviços")]
    for a, b, n in faixas:
        if a <= sic <= b:
            return n
    return "Serviços"


def setores(tickers: list[str]) -> dict:
    """Setor de cada ticker americano pelo código SIC da SEC (cache em data/fontes/sec_setores.json)."""
    cache = json.loads(SIC.read_text(encoding="utf-8")) if SIC.exists() else {}
    faltam = [t for t in dict.fromkeys(tickers) if t and t not in cache]
    if faltam:
        mapa = {v["ticker"].upper().replace(".", "-"): v["cik_str"] for v in _sec("https://www.sec.gov/files/company_tickers.json").json().values()}
        for t in faltam:
            cik = mapa.get(t.upper())
            if not cik:
                cache[t] = None
                continue
            try:
                j = _sec(f"https://data.sec.gov/submissions/CIK{int(cik):010d}.json").json()
                cache[t] = {"sic": int(j.get("sic") or 0) or None, "desc": j.get("sicDescription")}
            except Exception:
                continue
        SIC.parent.mkdir(parents=True, exist_ok=True)
        SIC.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
    return cache


# ------------------------------------------------------------------ CVM (CDA)
@functools.lru_cache(maxsize=None)
def cda_mes(ym: str) -> dict | None:
    arq = CACHE_FI / f"cda_fi_{ym}.zip"
    if not arq.exists():
        CACHE_FI.mkdir(parents=True, exist_ok=True)
        try:
            r = requests.get(f"{CVM_FI}/CDA/DADOS/cda_fi_{ym}.zip", timeout=300)
        except Exception:
            return None
        if r.status_code != 200:
            return None
        arq.write_bytes(r.content)
    try:
        z = zipfile.ZipFile(arq)
    except zipfile.BadZipFile:
        arq.unlink(missing_ok=True)
        return None
    out = {}
    for nome in z.namelist():
        for chave in ("BLC_4", "PL", "CONFID"):
            if nome == f"cda_fi_{chave}_{ym}.csv":
                out[chave] = pd.read_csv(z.open(nome), sep=";", encoding="latin1", dtype=str)
    return out


def _n(v):
    try:
        return float(str(v).replace(",", "."))
    except (TypeError, ValueError):
        return None


def carteira_cvm(blocos: dict, cnpj: str) -> tuple[list[dict], float | None]:
    pl = blocos.get("PL")
    plv = None
    if pl is not None:
        x = pl[pl["CNPJ_FUNDO_CLASSE"] == cnpj]
        plv = _n(x["VL_PATRIM_LIQ"].iloc[0]) if len(x) else None
    df = blocos.get("BLC_4")
    if df is None:
        return [], plv
    x = df[df["CNPJ_FUNDO_CLASSE"] == cnpj]
    agg = {}
    for _, r in x.iterrows():
        aplic = str(r.get("TP_APLIC") or "").lower()
        if "opç" in aplic or "opc" in aplic or "recebidos em empréstimo" in aplic or "obriga" in aplic:
            continue
        t = str(r.get("CD_ATIVO") or "").strip().upper()
        if not t or t == "NAN":
            continue
        a = agg.setdefault(t, {"ticker": t, "nome": str(r.get("EMISSOR") or r.get("DS_ATIVO") or "").strip(), "valor": 0.0, "qtd": 0.0})
        a["valor"] += _n(r.get("VL_MERC_POS_FINAL")) or 0
        a["qtd"] += _n(r.get("QT_POS_FINAL")) or 0
    return [a for a in agg.values() if a["valor"] > 0], plv


def meses_cvm(cnpj: str, n: int = 9) -> list[tuple[str, list, float | None]]:
    """Meses com a carteira aberta (ações somando ao menos 50% do PL), do mais recente para trás."""
    out = []
    for k in range(1, n + 1):
        d = HOJE.replace(day=1) - pd.DateOffset(months=k)
        ym = f"{d.year}{d.month:02d}"
        b = cda_mes(ym)
        if not b:
            continue
        pos, pl = carteira_cvm(b, cnpj)
        soma = sum(p["valor"] for p in pos)
        if pos and pl and soma >= 0.5 * pl:
            out.append((f"{ym[:4]}-{ym[4:]}", pos, pl))
    return out


# ------------------------------------------------------------------ montagem
def classificar(atual: list[dict], anterior: list[dict] | None, chave: str) -> tuple[list[dict], list[dict]]:
    ant = {p[chave]: p for p in (anterior or [])}
    for p in atual:
        a = ant.get(p[chave])
        if anterior is None:
            p["mov"], p["var_qtd"] = None, None
        elif not a:
            p["mov"], p["var_qtd"] = "nova", None
        else:
            v = p["qtd"] / a["qtd"] - 1 if a["qtd"] else None
            p["var_qtd"] = v
            p["mov"] = "aumentou" if v is not None and v > 0.005 else "reduziu" if v is not None and v < -0.005 else "mantida"
    zeradas = []
    if anterior is not None:
        atuais = {p[chave] for p in atual}
        zeradas = [{"ticker": a.get("ticker"), "nome": a.get("nome"), "qtd": a["qtd"], "valor": a["valor"]} for k, a in ant.items() if k not in atuais]
        zeradas.sort(key=lambda x: -x["valor"])
    return atual, zeradas


def resumo(g: dict, pos: list[dict]) -> dict:
    total = sum(p["valor"] for p in pos) or 1
    for p in pos:
        p["peso"] = p["valor"] / total
    pos.sort(key=lambda p: -p["valor"])
    top5 = sum(p["peso"] for p in pos[:5])
    set_ = {}
    for p in pos:
        set_[p.get("setor") or "Outros"] = set_.get(p.get("setor") or "Outros", 0) + p["peso"]
    setores_ = sorted(set_.items(), key=lambda x: -x[1])
    movs = {k: sum(1 for p in pos if p.get("mov") == k) for k in ("nova", "aumentou", "reduziu", "mantida")}
    return {"total": total, "n": len(pos), "top5": top5, "concentracao": "Alta" if top5 >= 0.6 else "Média" if top5 >= 0.35 else "Baixa",
            "top3": [p.get("ticker") or p["nome"] for p in pos[:3]], "setores": [{"setor": s, "peso": w} for s, w in setores_],
            "movimentos": movs}


def universo() -> dict:
    u = json.loads((RAIZ / "data" / "universe.json").read_text(encoding="utf-8"))
    return {a["ticker"]: a for a in u}


def main():
    conf = json.loads(CONF.read_text(encoding="utf-8"))["gurus"]
    uni = universo()
    SAIDA.mkdir(parents=True, exist_ok=True)
    brutos, mantidos = {}, {}
    # 1) carteiras
    for g in conf:
        try:
            if g["fonte"] == "sec":
                fl = filings_13f(g["cik"])
                if not fl:
                    print(f"{g['nome']}: sem 13F")
                    continue
                atual = infotable(g["cik"], fl[0]["acc"])
                anterior = infotable(g["cik"], fl[1]["acc"]) if len(fl) > 1 else None
                brutos[g["id"]] = {"g": g, "atual": atual, "anterior": anterior, "ref": fl[0], "ref_ant": fl[1] if len(fl) > 1 else None}
                print(f"{g['nome']}: 13F de {fl[0]['periodo']} com {len(atual)} papéis, US$ {sum(x['valor'] for x in atual) / 1e9:,.2f} bi")
            else:
                velho = SAIDA / f"{g['id']}.json"
                if velho.exists() and HOJE.weekday() != 0 and "--cvm" not in sys.argv:   # CVM: baixa a carteira às segundas
                    mantidos[g["id"]] = json.loads(velho.read_text(encoding="utf-8"))
                    print(f"{g['nome']}: mantida a carteira da CVM de {mantidos[g['id']]['periodo']}")
                    continue
                # a casa pode ter vários fundos de ações (master, previdência, institucional): vale o que tem a carteira
                # aberta mais recente na CVM (empate: o de maior patrimônio), para usar sempre a última posição divulgada
                melhor = None
                for cnpj in g.get("cnpjs") or [g["cnpj"]]:
                    m_ = meses_cvm(cnpj)
                    if m_ and (not melhor or (m_[0][0], m_[0][2] or 0) > (melhor[1][0][0], melhor[1][0][2] or 0)):
                        melhor = (cnpj, m_)
                if not melhor:
                    print(f"{g['nome']}: sem carteira aberta na CVM")
                    continue
                cnpj, ms = melhor
                ym, pos, pl = ms[0]
                plf = (cda_mes(ym.replace("-", "")) or {}).get("PL")
                nm = plf[plf["CNPJ_FUNDO_CLASSE"] == cnpj]["DENOM_SOCIAL"].iloc[0] if plf is not None and (plf["CNPJ_FUNDO_CLASSE"] == cnpj).any() else None
                g = {**g, "fundo": f"{nm.strip().title() if nm else 'Fundo'} (CNPJ {cnpj})"}
                alvo_ant = (pd.Timestamp(ym + "-01") - pd.DateOffset(months=3)).strftime("%Y-%m")
                ant = next((m for m in ms[1:] if m[0] <= alvo_ant), ms[1] if len(ms) > 1 else None)
                brutos[g["id"]] = {"g": g, "atual": pos, "anterior": ant[1] if ant else None, "pl": pl,
                                   "ref": {"periodo": pd.Timestamp(ym + "-01").to_period("M").end_time.strftime("%Y-%m-%d")},
                                   "ref_ant": {"periodo": pd.Timestamp(ant[0] + "-01").to_period("M").end_time.strftime("%Y-%m-%d")} if ant else None}
                print(f"{g['nome']}: CVM {ym} com {len(pos)} ações, R$ {sum(x['valor'] for x in pos) / 1e9:,.2f} bi")
        except Exception as e:
            print(f"{g['nome']}: ERRO {e}")
    # 2) tickers e setores dos papéis americanos
    cus = [x["cusip"] for b in brutos.values() if b["g"]["fonte"] == "sec" for lst in (b["atual"], b["anterior"] or []) for x in lst]
    mapa = mapear_cusips(cus)
    for b in brutos.values():
        if b["g"]["fonte"] != "sec":
            continue
        for lst in (b["atual"], b["anterior"] or []):
            for x in lst:
                m = mapa.get(x["cusip"]) or {}
                x["ticker"] = m.get("ticker")
                x["etf"] = (m.get("tipo") or "") in ("ETP", "Mutual Fund", "Closed-End Fund")
    tick_us = [x["ticker"] for b in brutos.values() if b["g"]["fonte"] == "sec" for x in b["atual"] if x.get("ticker") and not x.get("etf")]
    sic = setores(tick_us)
    # 3) montagem
    indice, tops = [], set()
    for gid, b in brutos.items():
        g, sec = b["g"], b["g"]["fonte"] == "sec"
        chave = "cusip" if sec else "ticker"
        pos, zeradas = classificar(b["atual"], b["anterior"], chave)
        for p in pos:
            if sec:
                p["setor"] = "Fundos e ETFs" if p.get("etf") else setor_sic((sic.get(p.get("ticker") or "") or {}).get("sic"))
                if p.get("ticker") in uni:
                    p["nome"] = uni[p["ticker"]].get("nome") or p["nome"]
            else:
                u = uni.get(p["ticker"])
                p["setor"] = (u or {}).get("setor_macro") or "Outros"
                p["nome"] = (u or {}).get("nome") or p["nome"]
            p["no_site"] = bool(p.get("ticker") and p["ticker"] in uni)
        r = resumo(g, pos)
        for p in pos:
            if p["peso"] >= 0.02 and p.get("ticker") and not p.get("etf"):
                tops.add((p["ticker"], "STOCK_US" if sec else "ACAO_BR"))
        moeda = "USD" if sec else "BRL"
        doc = {"id": gid, "nome": g["nome"], "gestora": g["gestora"], "bio": g["bio"], "pais": g["pais"], "aviso": g.get("aviso"),
               "moeda": moeda, "fonte": "SEC, formulário 13F-HR" if sec else "CVM, carteira mensal do fundo (CDA)",
               "periodo": b["ref"]["periodo"], "divulgado_em": b["ref"].get("data"),
               "periodo_anterior": (b.get("ref_ant") or {}).get("periodo"),
               "url": f"https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK={g['cik']}&type=13F-HR" if sec else
                      "https://dados.cvm.gov.br/dataset/fi-doc-cda",
               "pl_fundo": b.get("pl"), "fundo": g.get("fundo"),
               **r,
               "posicoes": [{k: p.get(k) for k in ("ticker", "nome", "classe", "qtd", "valor", "peso", "mov", "var_qtd", "setor", "no_site", "etf")}
                            for p in pos],
               "zeradas": zeradas[:60]}
        doc["posicoes"] = [{k: v for k, v in p.items() if v is not None and v is not False} for p in doc["posicoes"]]
        (SAIDA / f"{gid}.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        indice.append({k: doc[k] for k in ("id", "nome", "gestora", "pais", "moeda", "periodo", "divulgado_em", "total", "n", "top3", "top5",
                                             "concentracao", "aviso", "movimentos")} | {"setor_top": r["setores"][0] if r["setores"] else None})
    for gid, doc in mantidos.items():
        indice.append({k: doc.get(k) for k in ("id", "nome", "gestora", "pais", "moeda", "periodo", "divulgado_em", "total", "n", "top3", "top5",
                                                 "concentracao", "aviso", "movimentos")} | {"setor_top": (doc.get("setores") or [None])[0]})
    ordem = [g["id"] for g in conf]
    indice.sort(key=lambda x: ordem.index(x["id"]))
    (SAIDA / "indice.json").write_text(json.dumps({"atualizado_em": dt.datetime.now().isoformat(timespec="seconds"), "gurus": indice,
                                                    "candidatos_site": sorted(tops - {(t, k) for t, k in tops if t in uni})},
                                                   ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    faltam = sorted(t for t, _ in tops if t not in uni)
    print(f"gurus: {len(indice)} carteiras gravadas; papéis com 2% ou mais de alguma carteira fora do site: {len(faltam)}")
    print(" ".join(faltam))


if __name__ == "__main__":
    main()
