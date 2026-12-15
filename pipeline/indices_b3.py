"""Participação de cada ação no Ibovespa (IBOV) e no Índice Small Cap (SMLL).

Fonte oficial: B3, "Carteira do dia" de cada índice (sistemaswebb3-listados.b3.com.br), que traz a quantidade teórica
de cada ação e a participação calculada sobre o último fechamento.
Conferência: a participação é recalculada com a quantidade teórica da B3 e o preço de fechamento do site
(data/prices.json, Yahoo/brapi). Se a diferença passar de 0,05 ponto percentual numa ação, ela fica anotada e o
arquivo não é trocado (mantém o dia anterior).
Grava data/mercado/indices_b3.json. Uso: python pipeline/indices_b3.py
"""
from __future__ import annotations

import base64
import datetime as dt
import json
import sys
from pathlib import Path

import requests

RAIZ = Path(__file__).resolve().parents[1]
SAIDA = RAIZ / "data" / "mercado" / "indices_b3.json"
URL = "https://sistemaswebb3-listados.b3.com.br/indexProxy/indexCall/GetPortfolioDay/{}"
INDICES = {"IBOV": "Ibovespa", "SMLL": "Índice Small Cap"}
TOLERANCIA = 0.05   # ponto percentual


def num(txt: str) -> float:
    return float(txt.replace(".", "").replace(",", "."))


def carteira(indice: str) -> dict:
    q = json.dumps({"language": "pt-br", "pageNumber": 1, "pageSize": 400, "index": indice, "segment": "1"})
    r = requests.get(URL.format(base64.b64encode(q.encode()).decode()), timeout=40,
                     headers={"User-Agent": "Mozilla/5.0"})
    r.raise_for_status()
    j = r.json()
    itens = {x["cod"].strip(): {"part": num(x["part"]), "qtd": num(x["theoricalQty"])} for x in j["results"]}
    if len(itens) != j["page"]["totalRecords"] or len(itens) < 30:
        raise RuntimeError(f"{indice}: carteira incompleta ({len(itens)} de {j['page']['totalRecords']})")
    soma = sum(v["part"] for v in itens.values())
    if abs(soma - 100) > 0.1:
        raise RuntimeError(f"{indice}: participações somam {soma:.3f}%")
    data = dt.datetime.strptime(j["header"]["date"], "%d/%m/%y").date().isoformat()
    return {"data": data, "itens": itens}


def conferir(indice: str, c: dict, precos: dict) -> dict:
    """Recalcula a participação com o preço de fechamento do site e compara com a da B3."""
    valores = {t: v["qtd"] * precos[t]["preco"] for t, v in c["itens"].items()
               if (precos.get(t) or {}).get("preco")}
    if len(valores) < len(c["itens"]) * 0.6:
        return {"ok": None, "texto": f"só {len(valores)} de {len(c['itens'])} ações com preço no site; sem conferência"}
    # normaliza só sobre as ações com preço, comparando com a soma da B3 dessas mesmas ações
    base_b3 = sum(c["itens"][t]["part"] for t in valores)
    total = sum(valores.values())
    difs = {t: v / total * base_b3 - c["itens"][t]["part"] for t, v in valores.items()}
    pior = max(difs, key=lambda t: abs(difs[t]))
    ok = abs(difs[pior]) <= TOLERANCIA
    return {"ok": ok, "acoes": len(valores), "maior_diferenca_pp": round(difs[pior], 4), "acao": pior,
            "texto": f"recalculada com o preço de fechamento do site em {len(valores)} de {len(c['itens'])} ações; "
                     f"maior diferença {difs[pior]:+.3f}".replace(".", ",") + f" ponto percentual ({pior})"}


def main():
    precos = json.loads((RAIZ / "data" / "prices.json").read_text(encoding="utf-8"))
    out = {"atualizado_em": dt.datetime.now().isoformat(timespec="seconds"),
           "fonte": "B3, carteira do dia de cada índice (participação sobre o último fechamento)",
           "link": "https://www.b3.com.br/pt_br/market-data-e-indices/indices/indices-amplos/indice-ibovespa-ibovespa-composicao-da-carteira.htm",
           "indices": {}}
    for ind, nome in INDICES.items():
        c = carteira(ind)
        conf = conferir(ind, c, precos)
        print(f"{ind}: {len(c['itens'])} ações, carteira de {c['data']}; conferência: {conf['texto']}")
        if conf["ok"] is False:
            print(f"ATENÇÃO {ind}: participação da B3 não bate com o recálculo; mantém o arquivo anterior")
            sys.exit(1)
        out["indices"][ind] = {"nome": nome, "data": c["data"], "acoes": len(c["itens"]), "conferencia": conf["texto"],
                               "part": {t: round(v["part"], 3) for t, v in
                                        sorted(c["itens"].items(), key=lambda kv: -kv[1]["part"])}}
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"gravado {SAIDA}")


if __name__ == "__main__":
    main()
