"""Aba "Aluguel de ações": ranking diário do aluguel (BTC) de todos os papéis da B3 e série por ativo.

Fonte: Boletim Diário da B3 (arquivos.b3.com.br/bdi), tabelas
  BTBLendingOpenPosition   posição em aberto (ações alugadas e R$), linha "Total" de cada papel
  BTBLoanBalance           contratos do dia e taxas (tomador e doador, em fração ao ano); sem contrato no dia,
                           a B3 repete a última taxa ("taxa herdada")
  ConsolidatedTradesEquities  fechamento e quantidade negociada no dia (dias para zerar a posição)
  InstrumentsEquities      categoria do papel e quantidade de ações da classe (MktCptlstn)
O boletim só guarda os últimos 21 dias: o robô diário acumula a série em data/aluguel/serie/<T>.json.
Grava data/aluguel/dia/<AAAA-MM-DD>.json (ranking do dia, todos os papéis) e data/aluguel/indice.json.
Uso: python pipeline/aluguel.py [--dias 21]
"""
import datetime as dt
import json
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sources as S  # noqa: E402

RAIZ = Path(__file__).resolve().parents[1]
PASTA = RAIZ / "data" / "aluguel"
GUARDAR_DIAS = 60            # arquivos de ranking diário mantidos
MIN_SERIE = 1_000_000        # só guarda série de quem já teve pelo menos R$ 1 mi alugado
CATEG = {"SHARES": "Ação", "UNITS": "Unit", "FUNDS": "FII", "ETF EQUITIES": "ETF", "BDR": "BDR"}


def tabela(nome: str, data: str) -> tuple[list, list]:
    corpo = {"Name": nome, "Date": data, "FinalDate": data, "ClientId": "", "Filters": {}}
    for tentativa in range(3):
        try:
            r = requests.post(f"{S.B3_BDI}/table/export", json=corpo, timeout=300, headers={"Accept": "application/json"})
            r.raise_for_status()
            j = r.json()
            return [c["name"] for c in j.get("columns", [])], j.get("values", [])
        except Exception as e:
            ult = e
    raise ult


def linhas(nome: str, data: str) -> list[dict]:
    cols, vals = tabela(nome, data)
    return [dict(zip(cols, v)) for v in vals]


def cadastro(data: str) -> dict:
    """{ticker: {categoria, acoes da classe, empresa}} do cadastro de instrumentos (mercado à vista)."""
    out = {}
    for r in linhas("InstrumentsEquities", data):
        if r.get("SgmtNm") != "CASH" or r.get("MktNm") != "EQUITY-CASH":
            continue
        cat = CATEG.get(str(r.get("SctyCtgyNm") or "").upper())
        if not cat:
            continue
        out[r["TckrSymb"]] = {"cat": cat, "acoes": r.get("MktCptlstn"), "empresa": r.get("CrpnNm"), "emissor": r.get("Asst")}
    return out


def dia(data: str, cad: dict, volumes: dict) -> list[dict]:
    pos = {r["TckrSymb"]: r for r in linhas("BTBLendingOpenPosition", data) if str(r.get("Market")).strip().lower() == "total"}
    taxas = {}
    for r in linhas("BTBLoanBalance", data):
        t = taxas.setdefault(r["TckrSymb"], {"tkr": r.get("TkrAvrgRate"), "dnr": r.get("DnrAvrgRate"), "contratos": 0, "valor_dia": 0.0, "empresa": r.get("Company")})
        t["contratos"] += r.get("QtyCtrctsDay") or 0
        t["valor_dia"] += r.get("BRLValue") or 0
    neg = {r["TckrSymb"]: r for r in linhas("ConsolidatedTradesEquities", data) if r.get("SgmtNm") == "CASH"}
    for tk, r in neg.items():
        if r.get("FinInstrmQty"):
            volumes.setdefault(tk, []).append(float(r["FinInstrmQty"]))
    # valor de mercado da empresa: soma das classes de ação (ON, PN...) a fechamento
    vm_emp = {}
    for tk, c in cad.items():
        if c["cat"] == "Ação" and c.get("acoes") and tk in neg and neg[tk].get("LastPric"):
            vm_emp[c["emissor"]] = vm_emp.get(c["emissor"], 0.0) + c["acoes"] * neg[tk]["LastPric"]
    out = []
    for tk, p in pos.items():
        c = cad.get(tk, {})
        tx = taxas.get(tk, {})
        qtd, valor = p.get("StockBalance") or 0, p.get("Balance") or 0
        if not qtd:
            continue
        vols = volumes.get(tk) or []
        vol_med = sum(vols[-21:]) / len(vols[-21:]) if vols else None
        vm = vm_emp.get(c.get("emissor")) if c.get("cat") == "Ação" else None
        out.append({"t": tk, "nome": c.get("empresa") or p.get("Company") or tx.get("empresa"), "tipo": c.get("cat") or "Outro",
                    "classe": p.get("Type"), "qtd": qtd, "valor": round(valor, 2),
                    "taxa": tx.get("tkr"), "taxa_doador": tx.get("dnr"), "herdada": (tx.get("contratos") or 0) == 0,
                    "contratos_dia": tx.get("contratos") or 0,
                    "pct_acoes": qtd / c["acoes"] if c.get("acoes") else None,
                    "vm": round(vm, 0) if vm else None, "pct_vm": valor / vm if vm else None,
                    "dias_zerar": qtd / vol_med if vol_med else None, "preco": (neg.get(tk) or {}).get("LastPric")})
    return out


def arred(x: dict) -> dict:
    """Arredonda para o arquivo ficar leve (o site lê o ranking do dia inteiro)."""
    for k, n in (("taxa", 6), ("taxa_doador", 6), ("pct_acoes", 6), ("pct_vm", 6), ("dias_zerar", 2), ("d_pct", 6), ("d_valor", 4)):
        if isinstance(x.get(k), float):
            x[k] = round(x[k], n)
    return {k: v for k, v in x.items() if v is not None and v is not False}


def main():
    dias = int(sys.argv[sys.argv.index("--dias") + 1]) if "--dias" in sys.argv else 21
    (PASTA / "dia").mkdir(parents=True, exist_ok=True)
    (PASTA / "serie").mkdir(parents=True, exist_ok=True)
    ultimo = S.b3_ultimo_pregao()
    datas, d = [], dt.date.fromisoformat(ultimo)
    while len(datas) < dias:
        if d.weekday() < 5:
            datas.append(d.isoformat())
        d -= dt.timedelta(days=1)
    datas.sort()
    feitos = {p.stem for p in (PASTA / "dia").glob("*.json")}
    cad = cadastro(ultimo)
    volumes, novos = {}, []
    for data in datas:
        try:
            r = dia(data, cad, volumes)        # roda todos para acumular o volume médio, mesmo os já gravados
        except Exception as e:
            print(f"{data}: {e}")
            continue
        if not r:
            continue                           # feriado: boletim sem posições
        if data not in feitos:
            novos.append(data)
        anterior = sorted(x for x in feitos | set(novos) if x < data)
        prev = {}
        if anterior:
            pa = PASTA / "dia" / f"{anterior[-1]}.json"
            if pa.exists():
                prev = {x["t"]: x for x in json.loads(pa.read_text(encoding="utf-8"))["linhas"]}
        for x in r:
            p = prev.get(x["t"])
            if p:
                x["d_pct"] = (x["pct_acoes"] - p["pct_acoes"]) if x.get("pct_acoes") is not None and p.get("pct_acoes") is not None else None
                x["d_valor"] = (x["valor"] / p["valor"] - 1) if p.get("valor") else None
        r = [arred(x) for x in r]
        (PASTA / "dia" / f"{data}.json").write_text(json.dumps({"data": data, "linhas": r}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        feitos.add(data)
        # série por ativo
        for x in r:
            arq = PASTA / "serie" / f"{x['t']}.json"
            if not arq.exists() and x["valor"] < MIN_SERIE:
                continue
            s = json.loads(arq.read_text(encoding="utf-8")) if arq.exists() else {"t": x["t"], "colunas": ["data", "taxa", "qtd", "valor", "pct_acoes", "herdada"], "serie": []}
            s["serie"] = [y for y in s["serie"] if y[0] != data] + [[data, x.get("taxa"), x["qtd"], x["valor"], x.get("pct_acoes"), bool(x.get("herdada"))]]
            s["serie"].sort()
            s["serie"] = s["serie"][-800:]
            arq.write_text(json.dumps(s, separators=(",", ":")), encoding="utf-8")
    todas = sorted(p.stem for p in (PASTA / "dia").glob("*.json"))
    for velha in todas[:-GUARDAR_DIAS]:
        (PASTA / "dia" / f"{velha}.json").unlink()
    todas = todas[-GUARDAR_DIAS:]
    (PASTA / "indice.json").write_text(json.dumps({"atualizado_em": dt.datetime.now().isoformat(timespec="seconds"), "datas": todas,
                                                   "fonte": "B3, Boletim Diário (empréstimo de ativos)"}, ensure_ascii=False), encoding="utf-8")
    print(f"aluguel: {len(novos)} dia(s) novo(s); {len(todas)} dias guardados; último {todas[-1] if todas else None}")




# ---------------------------------------------------------------- ranking por % do free float e radar de short squeeze
def _cvm_zip(doc: str, tabelas: tuple) -> dict:
    """Tabelas do FRE/FCA de todas as companhias (ano corrente, ou o anterior se ainda não houver), com cache de 7 dias."""
    import io
    import time
    import zipfile
    import pandas as pd
    out = {}
    for ano in (dt.date.today().year, dt.date.today().year - 1):
        arq = S.CACHE / f"cvm_{doc}_{ano}_todas.zip"
        if not arq.exists() or time.time() - arq.stat().st_mtime > 7 * 86400:
            try:
                r = requests.get(f"https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/{doc}/DADOS/{doc.lower()}_cia_aberta_{ano}.zip", timeout=300)
                r.raise_for_status()
                S.CACHE.mkdir(exist_ok=True)
                arq.write_bytes(r.content)
            except Exception as e:
                print(f"{doc} {ano}: {e}")
                if not arq.exists():
                    continue
        z = zipfile.ZipFile(arq)
        for t in tabelas:
            nome = f"{doc.lower()}_cia_aberta_{t}_{ano}.csv"
            if nome in z.namelist() and t not in out:
                df = pd.read_csv(io.BytesIO(z.read(nome)), sep=";", encoding="latin-1", dtype=str)
                df["Versao"] = pd.to_numeric(df["Versao"], errors="coerce")
                df = df.sort_values(["Data_Referencia", "Versao"]).drop_duplicates("CNPJ_Companhia" if t != "distribuicao_capital_classe_acao" else ["CNPJ_Companhia", "Sigla_Classe_Acoes_Preferenciais"], keep="last")
                out[t] = df
        if all(t in out for t in tabelas):
            break
    return out


def circulacao_por_ticker() -> dict:
    """{ticker: fração das ações da classe em circulação (free float oficial do Formulário de Referência, CVM)}.
    Aplicada sobre a quantidade atual de ações da classe na B3, o número fica certo mesmo depois de desdobramento."""
    fca = _cvm_zip("FCA", ("valor_mobiliario",)).get("valor_mobiliario")
    fre = _cvm_zip("FRE", ("distribuicao_capital", "distribuicao_capital_classe_acao"))
    dc, cls = fre.get("distribuicao_capital"), fre.get("distribuicao_capital_classe_acao")
    if fca is None or dc is None:
        return {}
    f = lambda v: float(str(v).replace(",", ".")) / 100 if str(v) not in ("nan", "", "None") else None
    por_cnpj = {r["CNPJ_Companhia"]: r for _, r in dc.iterrows()}
    classe = {}
    if cls is not None:
        for _, r in cls.iterrows():
            classe[(r["CNPJ_Companhia"], str(r["Sigla_Classe_Acoes_Preferenciais"]).strip().upper())] = f(r["Percentual_Acoes_Preferenciais_Circulacao"])
    out = {}
    for _, r in fca.iterrows():
        tk = str(r.get("Codigo_Negociacao") or "").strip().upper()
        d = por_cnpj.get(r["CNPJ_Companhia"])
        if not tk or d is None or str(r.get("Data_Fim_Negociacao") or "nan") not in ("nan", ""):
            continue
        suf = tk[4:]
        if suf == "3":
            p = f(d["Percentual_Acoes_Ordinarias_Circulacao"])
        elif suf == "4":
            p = classe.get((r["CNPJ_Companhia"], "PN")) or f(d["Percentual_Acoes_Preferenciais_Circulacao"])
        elif suf in ("5", "6", "7", "8"):
            p = classe.get((r["CNPJ_Companhia"], {"5": "PNA", "6": "PNB", "7": "PNC", "8": "PND"}[suf])) or f(d["Percentual_Acoes_Preferenciais_Circulacao"])
        else:
            continue
        if p and 0 < p <= 1:
            out[tk] = p
    return out


def _ajustar_eventos(pts: list) -> list:
    """pts = [[data, qtd, preco]]. Desdobramento ou grupamento aparecem como salto na quantidade alugada com o preço
    andando na proporção inversa; a série anterior é ajustada para o mesmo número de ações de hoje."""
    out = [list(p) for p in pts]
    for i in range(len(out) - 1, 0, -1):
        q0, q1, p0, p1 = out[i - 1][1], out[i][1], out[i - 1][2], out[i][2]
        if not (q0 and q1 and p0 and p1):
            continue
        r, pr = q1 / q0, p1 / p0
        if (r > 1.8 or r < 0.55) and 0.8 <= r * pr <= 1.25:
            for j in range(i):
                out[j][1] = out[j][1] * r if out[j][1] else out[j][1]
                out[j][2] = out[j][2] / r if out[j][2] else out[j][2]
    return out


def classificar_squeeze(x: dict) -> tuple:
    """Triagem transparente (não é recomendação). Entra quem tem pelo menos 5% do free float alugado e 2 dias para zerar.
    Nota 0 a 10 = % do free float (até 4 pontos, cheio em 25%) + dias para zerar (até 3, cheio em 10 dias)
    + taxa do aluguel (até 1, cheio em 20% a.a.) + alta do preço em 20 pregões (até 2, cheio em +20%).
    "Em observação" só com nota 5 ou mais."""
    pf, dias = x.get("pct_ff"), x.get("dias_zerar")
    if pf is None or dias is None or pf < 0.05 or dias < 2:
        return None, None
    lim = lambda v, c: max(0.0, min((v or 0) / c, 1.0))
    nota = 4 * lim(pf, 0.25) + 3 * lim(dias, 10) + 1 * lim(x.get("taxa"), 0.20) + 2 * lim(x.get("ret20"), 0.20)
    d7, r20, mm = x.get("d7_qtd"), x.get("ret20"), x.get("acima_mm20")
    if r20 is not None and r20 >= 0.10 and d7 is not None and d7 <= -0.05:
        grupo = "curso"           # alta forte com os vendidos já devolvendo ações
    elif r20 is not None and r20 >= 0.05 and mm and (d7 is None or d7 >= -0.02):
        grupo = "forte"           # preço subindo contra os vendidos, que mantêm ou aumentam a posição
    elif nota >= 5:
        grupo = "observacao"      # aluguel alto, preço ainda sem alta definida
    else:
        grupo = None
    return grupo, round(nota, 1)


def ranking():
    """Grava data/aluguel/ranking.json: ações com % do free float alugado, variação em 1, 7 e 21 pregões,
    minigráficos e o radar de short squeeze."""
    datas = sorted(p.stem for p in (PASTA / "dia").glob("*.json"))
    if not datas:
        return
    dias = {d: {x["t"]: x for x in json.loads((PASTA / "dia" / f"{d}.json").read_text(encoding="utf-8"))["linhas"]} for d in datas[-60:]}
    seq = list(dias)
    hoje = dias[seq[-1]]
    circ = circulacao_por_ticker()
    try:
        fund = json.loads((RAIZ / "data" / "fundamentals.json").read_text(encoding="utf-8"))
        fund = fund.get("ativos", fund)
    except Exception:
        fund = {}
    try:
        univ = {a["ticker"]: a for a in json.loads((RAIZ / "data" / "universe.json").read_text(encoding="utf-8"))}
    except Exception:
        univ = {}
    try:
        cad = cadastro(seq[-1])
    except Exception:
        cad = {}
    out = []
    for tk, x in hoje.items():
        unit = str(x.get("classe") or "").startswith("UNT")
        if x.get("tipo") != "Ação" and not unit:
            continue
        acoes = (cad.get(tk) or {}).get("acoes")
        pf = None
        ff_acoes = pct_circ = None
        if tk in circ and acoes:
            ff_acoes, pct_circ = acoes * circ[tk], circ[tk]
            pf = x["qtd"] / ff_acoes
        elif (fund.get(tk) or {}).get("aluguel", {}) and (fund[tk]["aluguel"] or {}).get("data") == seq[-1]:
            pf = fund[tk]["aluguel"].get("pct_free_float")
            if pf:
                ff_acoes = x["qtd"] / pf
        if pf is None or pf <= 0 or pf > 1.5:
            continue
        pts = _ajustar_eventos([[d, (dias[d].get(tk) or {}).get("qtd"), (dias[d].get(tk) or {}).get("preco")] for d in seq])
        pts = [p for p in pts if p[1]]
        qs = [p[1] for p in pts]
        pr = [p[2] for p in pts if p[2]]
        var = lambda n: (qs[-1] / qs[-1 - n] - 1) if len(qs) > n and qs[-1 - n] else None
        vals = [(dias[d].get(tk) or {}).get("valor") for d in seq if (dias[d].get(tk) or {}).get("valor")]
        varv = lambda n: (vals[-1] / vals[-1 - n] - 1) if len(vals) > n and vals[-1 - n] else None
        mm20 = sum(pr[-20:]) / 20 if len(pr) >= 20 else None
        u = univ.get(tk) or {}
        r = {"t": tk, "nome": u.get("nome") or (fund.get(tk) or {}).get("nome") or x.get("nome"), "setor": u.get("setor_macro"),
             "no_site": tk in univ, "pct_ff": pf, "ff_acoes": round(ff_acoes) if ff_acoes else None, "pct_circ": pct_circ,
             "acoes_classe": acoes if (acoes and pct_circ) else None, "qtd": x["qtd"], "valor": x["valor"], "taxa": x.get("taxa"), "dias_zerar": x.get("dias_zerar"),
             "preco": x.get("preco"), "d1_qtd": var(1), "d7_qtd": var(5), "d21_qtd": var(21), "d1_valor": varv(1), "d7_valor": varv(5), "d21_valor": varv(21),
             "ret5": (pr[-1] / pr[-6] - 1) if len(pr) > 5 else None, "ret20": (pr[-1] / pr[-21] - 1) if len(pr) > 20 else None,
             "acima_mm20": (pr[-1] > mm20) if mm20 else None,
             "sq": [round(q) for q in qs[-22:]], "sv": [round(v) for v in vals[-22:]], "sp": [round(p, 2) for p in pr[-22:]]}
        r["radar"], r["nota"] = classificar_squeeze(r)
        out.append(arred({k: (round(v, 5) if isinstance(v, float) and k not in ("qtd", "valor") else v) for k, v in r.items()}))
    out.sort(key=lambda r: -r["pct_ff"])
    (PASTA / "ranking.json").write_text(json.dumps({"data": seq[-1], "datas": seq[-22:], "total": len(out),
                                                    "valor_total": round(sum(r["valor"] for r in out)),
                                                    "fonte": "B3 (empréstimo de ativos, posições em aberto) e CVM (Formulário de Referência: ações em circulação)",
                                                    "linhas": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"ranking do aluguel: {len(out)} ações; radar: " + ", ".join(f"{g} {sum(1 for r in out if r.get('radar') == g)}" for g in ("forte", "curso", "observacao")))


if __name__ == "__main__":
    if "--so-ranking" not in sys.argv:
        main()
    ranking()
