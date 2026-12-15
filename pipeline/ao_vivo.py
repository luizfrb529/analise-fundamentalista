"""Dados ao vivo do site, gravados no ramo "mercado" pelo robô cotacoes-faixa (.github/workflows/mercado.yml).

  python pipeline/ao_vivo.py precos   saida/precos.json [anterior.json]   preço de tela das empresas (a cada 3 min no pregão)
  python pipeline/ao_vivo.py noticias saida/noticias.json  notícias da imprensa de todas as empresas (de hora em hora)

O preço vem do Yahoo Finance, com atraso de até 15 minutos na B3. As notícias vêm do Google News RSS,
com a mesma consulta do pipeline diário. Fatos relevantes e resultados continuam no pipeline diário (CVM e SEC).
"""
import datetime as dt
import json
import sys
from pathlib import Path
from zoneinfo import ZoneInfo

import pandas as pd
import yfinance as yf

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sources as S  # noqa: E402

RAIZ = Path(__file__).resolve().parents[1]
AGORA = dt.datetime.now(ZoneInfo("America/Sao_Paulo"))


def universo() -> list:
    return json.loads((RAIZ / "data" / "universe.json").read_text(encoding="utf-8"))


def precos() -> dict:
    fiis = RAIZ / "data" / "fiis.json"
    univ = universo()
    stocks = {a["ticker"] for a in univ if a.get("tipo") == "STOCK_US"}
    tickers = [a["ticker"] for a in univ] + ([f["ticker"] for f in json.loads(fiis.read_text(encoding="utf-8"))] if fiis.exists() else [])
    sim = {t: (t if t in stocks else t + ".SA") for t in tickers}   # stocks americanas não levam .SA
    etfs = RAIZ / "data" / "etfs.json"
    if etfs.exists():   # ETFs: o cadastro já traz o símbolo do Yahoo (.SA na B3, .L em Londres, sem sufixo nos EUA)
        for e in json.loads(etfs.read_text(encoding="utf-8"))["etfs"]:
            if e["ticker"] not in sim:
                tickers.append(e["ticker"])
                sim[e["ticker"]] = e["yahoo"]
    df = yf.download(list(sim.values()), period="7d", interval="1d", group_by="ticker", progress=False, auto_adjust=False, threads=True)
    out, fatores = {}, S.fatores_cotacao()
    for t in tickers:
        try:
            bruto = (df[sim[t]] if isinstance(df.columns, pd.MultiIndex) else df)
            c = S.normalizar_cotacao(bruto, fatores.get(sim[t]))["Close"].dropna()
        except KeyError:
            continue
        if len(c) < 2:
            continue
        out[t] = {"preco": round(float(c.iloc[-1]), 4), "var_dia": float(c.iloc[-1] / c.iloc[-2] - 1), "data": c.index[-1].strftime("%Y-%m-%d")}
    return out


def noticias() -> dict:
    por_ticker, feed = {}, {}
    for a in universo():
        t, nome = a["ticker"], a["nome"]
        try:
            itens = S.noticias_empresa(nome, t, a.get("ticker_exterior") if a["tipo"].startswith("BDR") or a["tipo"] == "STOCK_US" else None, 15)
        except Exception as e:
            print(f"{t}: {e}")
            continue
        por_ticker[t] = itens
        for x in itens:
            chave = (x.get("titulo") or "").strip().lower()
            if chave:
                item = feed.setdefault(chave, {**x, "tickers": []})
                if t not in item["tickers"]:
                    item["tickers"].append(t)
    lista = sorted(feed.values(), key=lambda x: str(x.get("data") or ""), reverse=True)[:150]
    return {"por_ticker": por_ticker, "feed": lista}


def main():
    modo, saida = sys.argv[1], Path(sys.argv[2])
    dados = precos() if modo == "precos" else noticias()
    # coleta vazia ou muito incompleta (Yahoo fora do ar ou limitando acessos): não troca o arquivo bom por um pior
    n = len(dados if modo == "precos" else dados["por_ticker"])
    antes = 0
    if modo == "precos" and len(sys.argv) > 3 and Path(sys.argv[3]).exists():
        antes = len(json.loads(Path(sys.argv[3]).read_text(encoding="utf-8")).get("precos") or {})
    if n == 0 or n < antes * 0.8:
        sys.exit(f"{modo}: coleta incompleta ({n} empresas, antes {antes}); mantém o arquivo anterior")
    saida.write_text(json.dumps({"atualizado_em": AGORA.isoformat(timespec="seconds"), **({"precos": dados} if modo == "precos" else dados)},
                                ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{modo}: {len(dados if modo == 'precos' else dados['por_ticker'])} empresas gravadas em {saida}")


if __name__ == "__main__":
    main()
