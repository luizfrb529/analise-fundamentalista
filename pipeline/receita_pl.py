"""
Receita trimestral (cerca de 10 anos), P/L histórico semanal e P/L projetado pelo consenso de analistas.

Saída: data/receita/<TICKER>.json para ações da B3 e stocks dos EUA (o BDR usa o arquivo da stock pareada).

  python pipeline/receita_pl.py --backfill   # uma vez, local: monta a série longa pela CVM (DFP/ITR) e pela SEC (XBRL)
  python pipeline/receita_pl.py              # robô diário: junta os trimestres novos do histórico, recalcula o P/L e as projeções

Fontes
  Receita e lucro: CVM (DFP/ITR, consolidado) e SEC EDGAR (XBRL), as mesmas do restante do site.
  P/L histórico: preço semanal x ações / lucro dos últimos 4 trimestres já divulgados na data (45 dias após o
  trimestre; 90 dias após o último trimestre do exercício, prazo do balanço anual).
  P/L projetado: só stocks dos EUA, só quando o LPA de consenso do Yahoo Finance e o da Nasdaq (Zacks) concordam
  (diferença de até 10%). É estimativa de analistas, não é guidance da empresa. Para a B3 não há duas fontes
  abertas e confiáveis de consenso, então não há projeção.
  Receita projetada: estimativa média dos analistas no Yahoo Finance (trimestre atual, próximo trimestre, exercício
  atual e próximo). Fonte única: não há segunda fonte aberta e independente; o site mostra o aviso. Os trimestres sem
  estimativa própria recebem a parte que falta da estimativa anual, dividida igualmente. Bancos e seguradoras ficam
  de fora (o conceito de receita do Yahoo não é a receita de intermediação da CVM).
  Dívida líquida: fim de cada exercício (histórico do site) e o último balanço divulgado.
"""
from __future__ import annotations

import datetime as dt
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "pipeline"))

import indicators as I  # noqa: E402

DATA = RAIZ / "data"
SAIDA = DATA / "receita"
HOJE = dt.date.today()
TOL_CONSENSO = 0.10
PL_MAX = 300


def _d(s):
    return dt.date.fromisoformat(str(s)[:10])


def _ler(p: Path, padrao=None):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return padrao


def _grava(p: Path, obj):
    p.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def universo():
    return [a for a in _ler(DATA / "universe.json", []) if a["tipo"] in ("ACAO_BR", "STOCK_US")]


def _num(v):
    return None if v is None else round(float(v), 2)


# ------------------------------------------------------------------ backfill (série longa)
def backfill_b3(ativos):
    import cvm
    import sources as S
    meta = _ler(RAIZ / "pipeline" / ".cache" / "cvm_DFP_2025" / "_meta.json", {})
    fund = _ler(DATA / "fundamentals.json", {})
    cods = set(meta.get("codigos") or []) | {str(fund.get(a["ticker"], {}).get("cd_cvm")) for a in ativos if fund.get(a["ticker"], {}).get("cd_cvm")}
    cad = S.cvm_cadastro()
    cnpjs = set(meta.get("cnpjs") or []) | {cad[c]["cnpj"] for c in cods if c in cad}
    ano = HOJE.year
    print("CVM: DFP e ITR de", ano - 10, "a", ano)
    dfp = {y: S.cvm_arquivo("DFP", y, cods, cnpjs, 3650 if y < ano - 1 else 1) for y in range(ano - 10, ano)}
    itr = {y: S.cvm_arquivo("ITR", y, cods, cnpjs, 3650 if y < ano - 1 else 1) for y in range(ano - 10, ano + 1)}
    base = cvm.BaseCVM(dfp, itr)
    out = {}
    for a in ativos:
        t = a["ticker"]
        cd = str(fund.get(t, {}).get("cd_cvm") or "")
        if not cd:
            continue
        gm = "BANCO" if a.get("modelo_analise") == "BANCO" else ("SEGURADORA" if a.get("modelo_analise") == "SEGURADORA" else "GERAL")
        try:
            q = I.trimestres_por_diferenca(base.acumulados(cd, gm, f"{ano - 10}-01-01"))
            out[t] = I.serie_trimestral(q, n=60)
        except Exception as e:
            print("  ", t, "CVM:", e)
    return out


def backfill_us(ativos):
    import sec
    import sources as S
    fund = _ler(DATA / "fundamentals.json", {})
    out = {}
    for a in ativos:
        t = a["ticker"]
        cik = fund.get(t, {}).get("cik") or a.get("cik")
        if not cik:
            continue
        try:
            facts = S.sec_companyfacts(int(cik))
            fz = sec.fundamentos(facts, a.get("moeda_reporte") or "USD")
            q = fz.get("trimestrais") or {}
            # a empresa às vezes troca a conta do XBRL (Revenues x RevenueFromContract...): completa os buracos com as outras
            for c in ("receita", "lucro_liq"):
                q[c] = dict(q.get(c) or {})
                for nome in sec.CONCEITOS.get(c, []):
                    for f, v in sec._trimestres(sec._serie(facts, [nome], False)).items():
                        q[c].setdefault(f, v)
            out[t] = I.serie_trimestral(q, n=60)
        except Exception as e:
            print("  ", t, "SEC:", e)
    return out


# ------------------------------------------------------------------ série trimestral
def juntar(antigos: list, novos: list, desde: str) -> list:
    por = {x["fim"]: x for x in antigos or []}
    for x in novos or []:
        por[x["fim"]] = x
    out = []
    for f in sorted(por):
        if f < desde:
            continue
        x = por[f]
        if x.get("receita") is None and x.get("lucro_liq") is None:
            continue
        out.append({"fim": f, "rotulo": I.rotulo_trimestre(f), "receita": _num(x.get("receita")), "lucro_liq": _num(x.get("lucro_liq"))})
    return out


def conferir_receita_banco(tri: list, razao_max: float = 1.6) -> list:
    """Bancos: a linha de receita de intermediação da CVM muda de leiaute entre ITR e DFP em alguns anos, e a
    diferença entre acumulados gera trimestres sem sentido (negativos ou com saltos). Um ano só fica com receita
    se todos os trimestres forem positivos e o maior não passar de razao_max vezes o menor; o lucro fica sempre."""
    anos = {}
    for x in tri:
        anos.setdefault(x["fim"][:4], []).append(x)
    for xs in anos.values():
        v = [x["receita"] for x in xs if x.get("receita") is not None]
        if not v:
            continue
        if min(v) <= 0 or max(v) > razao_max * min(v):
            for x in xs:
                x["receita"] = None
    return tri


# ------------------------------------------------------------------ P/L semanal
def pl_semanal(hist: dict, tri: list, k_atual: float | None = None) -> list:
    """[[data, P/L]] com o lucro dos últimos 4 trimestres já divulgados em cada semana."""
    anual = hist.get("anual") or {}
    sem = (hist.get("precos") or {}).get("semanal") or []
    # ações equivalentes ao papel (valor de mercado / preço no fim de cada exercício), já ajustadas por eventos
    fator = sorted((v["fim"], v["valor_mercado"] / v["preco_fim"]) for v in anual.values()
                   if v.get("fim") and v.get("valor_mercado") and v.get("preco_fim"))
    if not fator or not sem:
        return []
    meses_fy = {int(v["fim"][5:7]) for v in anual.values() if v.get("fim")}
    lucro = [(x["fim"], x["lucro_liq"]) for x in tri if x.get("lucro_liq") is not None]
    publ = []
    for f, v in lucro:
        lag = 90 if int(f[5:7]) in meses_fy else 45
        publ.append((_d(f) + dt.timedelta(days=lag), f, v))
    out = []
    for data, preco in sem:
        w = _d(data)
        disp = [(f, v) for p, f, v in publ if p <= w][-4:]
        if len(disp) < 4 or not preco:
            continue
        if not 250 <= (_d(disp[-1][0]) - _d(disp[0][0])).days <= 300:
            continue   # trimestres não consecutivos
        ltm = sum(v for _, v in disp)
        k = [x for f, x in fator if f <= data]
        k = k[-1] if k else fator[0][1]
        if k_atual and data > fator[-1][0]:
            k = k_atual   # depois do último exercício: ações atuais (valor de mercado de hoje / preço de hoje)
        pl = preco * k / ltm if ltm > 0 else None
        out.append([data, round(pl, 2) if pl is not None and pl <= PL_MAX else None])
    while out and out[0][1] is None:
        out.pop(0)
    return out


# ------------------------------------------------------------------ projeção (consenso de analistas)
_MES = {m: i for i, m in enumerate(("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"), 1)}


def _nasdaq(t: str) -> list:
    import requests
    r = requests.get(f"https://api.nasdaq.com/api/analyst/{t}/earnings-forecast",
                     headers={"User-Agent": "Mozilla/5.0", "Accept": "application/json"}, timeout=25)
    rows = (((r.json() or {}).get("data") or {}).get("yearlyForecast") or {}).get("rows") or []
    out = []
    for x in rows[:2]:
        mes, ano = str(x.get("fiscalEnd") or " ").split()[:2]
        out.append({"fim": f"{int(ano):04d}-{_MES[mes]:02d}", "lpa": x.get("consensusEPSForecast"), "n": x.get("noOfEstimates")})
    return out


def _yahoo(t: str) -> list:
    import yfinance as yf
    e = yf.Ticker(t).earnings_estimate
    if e is None or e.empty:
        return []
    out = []
    for p in ("0y", "+1y"):
        if p in e.index:
            v = e.loc[p, "avg"]
            out.append({"lpa": None if v != v else float(v), "n": int(e.loc[p, "numberOfAnalysts"]) if "numberOfAnalysts" in e.columns and e.loc[p, "numberOfAnalysts"] == e.loc[p, "numberOfAnalysts"] else None})
    return out


def projecao(t: str, preco: float, moeda_ok: bool) -> dict | None:
    if not moeda_ok or not preco:
        return None
    try:
        nq, yh = _nasdaq(t), _yahoo(t)
    except Exception as e:
        return {"erro": str(e)[:120], "data": HOJE.isoformat()}
    anos = []
    for n, y in zip(nq, yh):
        a, b = n.get("lpa"), y.get("lpa")
        if not a or not b or a <= 0 or b <= 0:
            continue
        if abs(a - b) / max(abs(a), abs(b)) > TOL_CONSENSO:
            continue
        lpa = (a + b) / 2
        anos.append({"fim_exercicio": n["fim"], "lpa_nasdaq": round(a, 4), "lpa_yahoo": round(b, 4),
                     "analistas": max(n.get("n") or 0, y.get("n") or 0) or None, "pl": round(preco / lpa, 2)})
    return {"data": HOJE.isoformat(), "preco": round(preco, 2), "anos": anos}


# ------------------------------------------------------------------ receita projetada (Yahoo, fonte única)
def _yahoo_receita(sim: str) -> dict:
    import yfinance as yf
    e = yf.Ticker(sim).revenue_estimate
    if e is None or e.empty:
        return {}
    out = {}
    for p in ("0q", "+1q", "0y", "+1y"):
        if p in e.index:
            r = e.loc[p]
            v = r.get("avg")
            if v is None or v != v or v <= 0:
                continue
            n = r.get("numberOfAnalysts")
            out[p] = {"media": float(v), "analistas": int(n) if n == n and n is not None else None}
    moeda = str(e["currency"].dropna().iloc[0]) if "currency" in e.columns and e["currency"].notna().any() else None
    return {"linhas": out, "moeda": moeda}


def _fim_mes(a: int, m: int) -> dt.date:
    return (dt.date(a + (m == 12), m % 12 + 1, 1) - dt.timedelta(days=1))


def _prox_tri(d: dt.date) -> dt.date:
    m = d.month + 3
    return _fim_mes(d.year + (m > 12), (m - 1) % 12 + 1)


def receita_projetada(tri: list, est: dict, mes_fy: int) -> list:
    """Trimestres futuros até o fim do próximo exercício: [{fim, receita, tipo}] com tipo 'trimestre' (estimativa
    trimestral do Yahoo) ou 'anual' (parte que falta da estimativa do exercício, dividida igualmente)."""
    L = (est or {}).get("linhas") or {}
    rec = [x for x in tri if x.get("receita")]
    if not rec or not L:
        return []
    ult = _d(rec[-1]["fim"])
    fy = lambda d: d.year if d.month <= mes_fy else d.year + 1   # exercício nomeado pelo ano em que termina
    q0 = _prox_tri(ult)
    q1 = _prox_tri(q0)
    fy0 = fy(q0)
    fut, d = [], q0
    while fy(d) <= fy0 + 1:
        fut.append(d)
        d = _prox_tri(d)
    v = {}
    if "0q" in L:
        v[q0] = (L["0q"]["media"], "trimestre")
    if "+1q" in L:
        v[q1] = (L["+1q"]["media"], "trimestre")
    # conferência: a estimativa do trimestre atual tem de ser da mesma ordem do último trimestre divulgado
    base = rec[-1]["receita"]
    if q0 in v and not 0.5 <= v[q0][0] / base <= 2:
        return []
    for k, ano in (("0y", fy0), ("+1y", fy0 + 1)):
        if k not in L:
            continue
        qs = [q for q in fut if fy(q) == ano]
        feito = sum(x["receita"] for x in rec if fy(_d(x["fim"])) == ano)
        feito += sum(v[q][0] for q in qs if q in v)
        falta = [q for q in qs if q not in v]
        if not falta:
            continue
        cada = (L[k]["media"] - feito) / len(falta)
        if cada <= 0 or not 0.33 <= cada / base <= 3:
            continue
        for q in falta:
            v[q] = (cada, "anual")
    return [{"fim": q.isoformat(), "rotulo": I.rotulo_trimestre(q.isoformat()), "receita": round(val, 2), "tipo": tp}
            for q, (val, tp) in sorted(v.items())]


def divida_liquida(hist: dict, fund_t: dict) -> list:
    pts = {v["fim"]: v["divida_liquida"] for v in (hist.get("anual") or {}).values()
           if v.get("fim") and v.get("divida_liquida") is not None}
    db, dl = (fund_t or {}).get("data_balanco"), ((fund_t or {}).get("ind") or {}).get("divida_liquida")
    if db and dl is not None:
        pts[str(db)[:10]] = dl
    return [[f, round(float(x), 2)] for f, x in sorted(pts.items())]


# ------------------------------------------------------------------ principal
def main():
    args = sys.argv[1:]
    backfill = "--backfill" in args
    so = {x.upper() for x in args if not x.startswith("--")}
    SAIDA.mkdir(exist_ok=True)
    ativos = [a for a in universo() if not so or a["ticker"] in so]
    longo = {}
    if backfill:
        longo.update(backfill_b3([a for a in ativos if a["tipo"] == "ACAO_BR"]))
        longo.update(backfill_us([a for a in ativos if a["tipo"] == "STOCK_US"]))
    desde = f"{HOJE.year - 11}-01-01"
    fund = _ler(DATA / "fundamentals.json", {})
    pend = []
    pend_rec = []
    feitos = 0
    for a in ativos:
        t = a["ticker"]
        hist = _ler(DATA / "history" / f"{t}.json")
        if not hist:
            continue
        p = SAIDA / f"{t}.json"
        velho = _ler(p, {}) or {}
        tri = juntar(longo.get(t) or velho.get("trimestres") or [], hist.get("trimestral") or [], desde)
        if not tri:
            continue
        if a.get("modelo_analise") == "BANCO":
            tri = conferir_receita_banco(tri)
        moeda = hist.get("moeda") or ("BRL" if a["tipo"] == "ACAO_BR" else "USD")
        rep = a.get("moeda_reporte") or ("BRL" if a["tipo"] == "ACAO_BR" else "USD")
        pl_ok = rep == moeda   # P/L só quando preço e lucro estão na mesma moeda
        sem0 = (hist.get("precos") or {}).get("semanal") or []
        vm = ((fund.get(t) or {}).get("ind") or {}).get("valor_mercado")
        k_atual = vm / sem0[-1][1] if vm and sem0 and sem0[-1][1] else None
        obj = {"ticker": t, "moeda": rep, "fonte": "CVM (DFP/ITR)" if a["tipo"] == "ACAO_BR" else "SEC EDGAR (XBRL)",
               "banco": a.get("modelo_analise") in ("BANCO", "SEGURADORA"),
               "trimestres": tri, "pl": pl_semanal(hist, tri, k_atual) if pl_ok else [],
               "projecao": velho.get("projecao"), "receita_yahoo": velho.get("receita_yahoo"),
               "divida": divida_liquida(hist, fund.get(t))}
        sem_rec = obj["banco"]
        anual = hist.get("anual") or {}
        meses = [int(v["fim"][5:7]) for v in anual.values() if v.get("fim")]
        mes_fy = max(set(meses), key=meses.count) if meses else 12
        ry = obj["receita_yahoo"] or {}
        ry_ok = ry.get("moeda") == rep and not sem_rec
        obj["receita_proj"] = receita_projetada(tri, ry, mes_fy) if ry_ok else []
        if not sem_rec and (not ry.get("data") or (HOJE - _d(ry["data"])).days >= 3 or ry.get("erro") or "--projecao" in args):
            sim = t + ".SA" if a["tipo"] == "ACAO_BR" else (a.get("ticker_exterior") or t).replace(".", "-")
            pend_rec.append((t, sim, mes_fy, rep))
        sem = (hist.get("precos") or {}).get("semanal") or []
        if a["tipo"] == "STOCK_US" and sem:
            pj = obj["projecao"] or {}
            if not pj.get("data") or (HOJE - _d(pj["data"])).days >= 3 or pj.get("erro") or "--projecao" in args:
                pend.append((t, a.get("ticker_exterior") or t, sem[-1][1], pl_ok))
        _grava(p, obj)
        feitos += 1
    print(f"{feitos} arquivos de receita e P/L")

    def um(x):
        t, ext, preco, ok = x
        time.sleep(0.2)
        return t, projecao(ext, preco, ok)
    with ThreadPoolExecutor(4) as ex:
        for t, pj in ex.map(um, pend):
            p = SAIDA / f"{t}.json"
            obj = _ler(p)
            obj["projecao"] = pj
            _grava(p, obj)
    ok = sum(1 for t, *_ in pend if ((_ler(SAIDA / f"{t}.json") or {}).get("projecao") or {}).get("anos"))
    print(f"projeções: {len(pend)} consultadas, {ok} com consenso conferido")

    def um_rec(x):
        t, sim, mes_fy, rep = x
        time.sleep(0.2)
        try:
            r = _yahoo_receita(sim)
        except Exception as e:
            r = {"erro": str(e)[:120]}
        r["data"] = HOJE.isoformat()
        return x, r
    n_rec = 0
    with ThreadPoolExecutor(4) as ex:
        for (t, sim, mes_fy, rep), r in ex.map(um_rec, pend_rec):
            p = SAIDA / f"{t}.json"
            obj = _ler(p)
            obj["receita_yahoo"] = r
            obj["receita_proj"] = receita_projetada(obj["trimestres"], r, mes_fy) if r.get("moeda") == rep else []
            n_rec += bool(obj["receita_proj"])
            _grava(p, obj)
    print(f"receita projetada: {len(pend_rec)} consultadas, {n_rec} com estimativa")


if __name__ == "__main__":
    main()
