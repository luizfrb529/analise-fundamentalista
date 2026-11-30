"""BDRs das stocks: para cada stock americana do site, procura um BDR negociado na B3 e o cadastra na aba BDRs.

Regra do usuário: stock e BDR sempre juntos. Se a empresa tem BDR na B3, ele entra na aba BDRs.
Fontes:
  B3, Boletim Diário: tabela InstrumentsEquities (todos os BDRs listados, com o nome da empresa de origem) e
    ConsolidatedTradesEquities (último preço e negócios dos últimos pregões).
  Yahoo Finance: fechamento da ação no exterior e do dólar (BRL=X) no mesmo dia.
Proporção (quantos BDRs = 1 ação): preço da ação no exterior x dólar ÷ preço do BDR. Só entra quando o resultado
fica a menos de 3% de um número inteiro, em pelo menos dois pregões, o que também confirma que o BDR é da empresa
certa. BDR sem negócios nos últimos pregões fica de fora (sem preço confiável). Depois, o update.py confere a
proporção pelo preço a cada execução.
Grava os BDRs novos em data/universe.json (tipo BDR_EXTERIOR) e a lista conferida em data/fontes/bdrs_b3.json.
Uso: python pipeline/bdrs.py [--simular]
"""
from __future__ import annotations

import datetime as dt
import json
import re
import sys
import unicodedata
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import aluguel as AL  # noqa: E402  (tabela do Boletim Diário)
import sources as S  # noqa: E402

RAIZ = Path(__file__).resolve().parents[1]
UNI = RAIZ / "data" / "universe.json"
SAIDA = RAIZ / "data" / "fontes" / "bdrs_b3.json"
SUFIXOS = r"\b(INC|INCORPORATED|CORP|CORPORATION|CO|COMPANY|LTD|LIMITED|PLC|SA|NV|AG|SE|LLC|LP|HOLDINGS?|GROUP|THE|CLASS [A-Z]|CL [A-Z]|DRN|ED|N V)\b"


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().upper()
    s = re.sub(r"[^A-Z0-9 ]", " ", s.replace("&", " AND "))
    s = re.sub(SUFIXOS, " ", s)
    return re.sub(r"\s+", " ", s).strip()


def pregoes(n: int) -> list[str]:
    out, d = [], dt.date.today()
    while len(out) < n:
        d -= dt.timedelta(days=1)
        if d.weekday() < 5:
            out.append(d.isoformat())
    return out


def main():
    simular = "--simular" in sys.argv
    uni = json.loads(UNI.read_text(encoding="utf-8"))
    stocks = {a["ticker"]: a for a in uni if a["tipo"] == "STOCK_US"}
    ja = {a.get("ticker_exterior") for a in uni if a["tipo"].startswith("BDR")}
    tickers_site = {a["ticker"] for a in uni}
    sec = {v["ticker"].upper().replace(".", "-"): v["title"] for v in S.get("https://www.sec.gov/files/company_tickers.json", headers={"User-Agent": S.UA}).json().values()}

    datas = pregoes(8)
    inst = []
    for d in datas:
        inst = [r for r in AL.linhas("InstrumentsEquities", d) if r.get("SctyCtgyNm") == "BDR" and r.get("SgmtNm") == "CASH"]
        if inst:
            break
    bdrs = [r for r in inst if re.fullmatch(r"[A-Z0-9]{4}3[1-5]", r["TckrSymb"] or "")]
    print(f"BDRs de ações na B3: {len(bdrs)}")
    # negócios dos últimos pregões
    neg = {}
    for d in datas[:5]:
        for r in AL.linhas("ConsolidatedTradesEquities", d):
            t = r.get("TckrSymb")
            if t and r.get("LastPric") and (r.get("TradQty") or 0) > 0:
                neg.setdefault(t, {})[d] = {"preco": float(r["LastPric"]), "negocios": int(r.get("TradQty") or 0), "volume": float(r.get("NtlFinVol") or 0)}

    # candidatos: mesmo nome da empresa (SEC x B3) ou código-base igual ao ticker americano
    cand = {}
    for t, a in stocks.items():
        if t in ja:
            continue
        nomes = {norm(sec.get(t, "")), norm(a.get("nome"))} - {""}
        for r in bdrs:
            base = r["TckrSymb"][:4].rstrip("0123456789")
            if norm(r.get("CrpnNm")) in nomes or base == t.replace("-", "")[:4] and len(t) <= 4:
                cand.setdefault(t, []).append(r["TckrSymb"])
    exts = sorted(cand)
    px = S.precos_yf(exts + ["BRL=X"], anos=1)
    fx = px.get("BRL=X")
    novos, conferidos = [], []
    for t in exts:
        df = px.get(t)
        if df is None or fx is None:
            continue
        melhor = None
        for b in cand[t]:
            dias = neg.get(b) or {}
            props = []
            for d, v in dias.items():
                ts = pd.Timestamp(d)
                us = df["Close"][df.index.tz_localize(None) <= ts] if getattr(df.index, "tz", None) else df["Close"][df.index <= ts]
                f = fx["Close"][fx.index.tz_localize(None) <= ts] if getattr(fx.index, "tz", None) else fx["Close"][fx.index <= ts]
                if len(us) and len(f):
                    props.append(float(us.iloc[-1]) * float(f.iloc[-1]) / v["preco"])
            if not props:
                continue
            r = sorted(props)[len(props) // 2]
            inteiro = round(r)
            bons = [p for p in props if inteiro >= 1 and abs(p / inteiro - 1) < 0.03]
            vol = sum(v["volume"] for v in dias.values())
            if inteiro >= 1 and len(bons) >= min(2, len(props)) and abs(r / inteiro - 1) < 0.03:
                if not melhor or vol > melhor["volume"]:
                    melhor = {"bdr": b, "proporcao": inteiro, "calculada": round(r, 3), "pregoes": len(props), "volume": vol, "ultimo": max(dias)}
        if melhor:
            conferidos.append({"ext": t, **melhor})
            if melhor["bdr"] not in tickers_site:
                a = stocks[t]
                novos.append({"ticker": melhor["bdr"], "nome": a["nome"], "tipo": "BDR_EXTERIOR", "setor_macro": a.get("setor_macro"), "setor_micro": a.get("setor_micro"),
                              "ticker_exterior": t, "bolsa_exterior": a.get("bolsa_exterior"), "proporcao_bdr": melhor["proporcao"],
                              "proporcao_fonte": f"Calculada pelo preço (B3, Boletim Diário, e Yahoo com o dólar do dia): {melhor['calculada']:.2f} em {melhor['pregoes']} pregão(ões) até {melhor['ultimo']}, arredondada para {melhor['proporcao']}. Conferida pelo preço a cada execução do pipeline.",
                              "moeda_reporte": a.get("moeda_reporte") or "USD", "modelo_analise": a.get("modelo_analise") or "GERAL", "segmento_listagem": "BDR", "tag_along": None,
                              "sensibilidade": {"selic_caindo": 0, "dolar_subindo": 2, "commodities_subindo": 0, "pib_acelerando": 0, "inflacao_subindo": 0, "risco_fiscal_subindo": 1},
                              **({"cik": a["cik"]} if a.get("cik") else {})})
    sem = sorted(set(stocks) - ja - {c["ext"] for c in conferidos})
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps({"atualizado_em": dt.datetime.now().isoformat(timespec="seconds"), "conferidos": conferidos,
                                 "sem_bdr_liquido": sem}, ensure_ascii=False, indent=0), encoding="utf-8")
    print(f"stocks com BDR conferido: {len(conferidos)}; BDRs novos para o site: {len(novos)}")
    print(" ".join(f"{n['ticker']}({n['ticker_exterior']} 1:{n['proporcao_bdr']})" for n in novos))
    if novos and not simular:
        # entra logo depois do último BDR já cadastrado
        pos = max(i for i, a in enumerate(uni) if a["tipo"].startswith("BDR")) + 1
        uni[pos:pos] = novos
        txt = "[\n" + ",\n".join("  " + json.dumps(a, ensure_ascii=False) for a in uni) + "\n]\n"
        UNI.write_text(txt, encoding="utf-8")
        print("universe.json atualizado")


if __name__ == "__main__":
    main()
