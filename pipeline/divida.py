"""Quadro 'Dívida e capacidade de pagamento': cronograma de vencimentos de cada empresa.

Fontes oficiais:
  Brasil (ações): CVM, Formulário de Referência (FRE), tabelas de valores mobiliários de dívida emitidos pela empresa
    (debêntures, notas comerciais, notas promissórias, CRI/CRA com lastro na empresa) e de títulos no exterior (bonds),
    cada um com data de vencimento e saldo devedor (em reais). Empréstimos bancários, BNDES e outras linhas não
    entram no FRE: ficam como 'outras dívidas', sem cronograma público estruturado.
  EUA (stocks e BDRs): SEC, XBRL do último 10-K: principal da dívida de longo prazo que vence em 12 meses, no 2º,
    3º, 4º e 5º ano e depois do 5º ano (LongTermDebtMaturitiesRepaymentsOfPrincipal...).
Os indicadores de capacidade (caixa, fluxo de caixa livre, Ebitda, juros) vêm de data/fundamentals.json.
Grava data/divida/<TICKER>.json.
Uso: python pipeline/divida.py   (depois do update.py, que deixa o FRE e os dados da SEC no cache)
"""
from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sources as S  # noqa: E402

RAIZ = Path(__file__).resolve().parents[1]
SAIDA = RAIZ / "data" / "divida"
CACHE = Path(__file__).resolve().parent / ".cache"
HOJE = dt.date.today()
TIPOS_DIVIDA = ("debêntures", "nota comercial", "notas comerciais", "nota promissória", "notas promissórias",
                "certificados de recebíveis", "certificado de recebíveis", "debentures")
FORA = ("BANCO", "SEGURADORA", "HOLDING_FIN")
SEC_ANOS = [("LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths", "12 meses"),
            ("LongTermDebtMaturitiesRepaymentsOfPrincipalInYearTwo", "2º ano"),
            ("LongTermDebtMaturitiesRepaymentsOfPrincipalInYearThree", "3º ano"),
            ("LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFour", "4º ano"),
            ("LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFive", "5º ano"),
            ("LongTermDebtMaturitiesRepaymentsOfPrincipalAfterYearFive", "Depois do 5º ano")]


def _n(v):
    try:
        x = float(str(v).replace(",", "."))
        return x if x == x else None
    except (TypeError, ValueError):
        return None


def fre_tabelas() -> tuple[pd.DataFrame, pd.DataFrame]:
    pastas = sorted(CACHE.glob("cvm_FRE_*"), reverse=True)
    for p in pastas:
        o, t = p / "fre_cia_aberta_outro_valor_mobiliario.csv", p / "fre_cia_aberta_titulo_exterior.csv"
        if o.exists():
            return pd.read_csv(o, dtype=str), (pd.read_csv(t, dtype=str) if t.exists() else pd.DataFrame())
    return pd.DataFrame(), pd.DataFrame()


def faixa(venc: dt.date) -> str:
    dias = (venc - HOJE).days
    if dias <= 365:
        return "12 meses"
    anos = int((dias - 1) // 365) + 1
    return f"{anos}º ano" if anos <= 5 else "Depois do 5º ano"


def brasil(cnpj: str, outros: pd.DataFrame, ext: pd.DataFrame) -> dict | None:
    itens = []
    for df, origem in ((outros, "local"), (ext, "exterior")):
        if df.empty:
            continue
        x = df[df["CNPJ_Companhia"] == cnpj]
        if x.empty:
            continue
        x = x[x["Versao"] == x["Versao"].astype(int).max().astype(str)] if "Versao" in x else x
        for _, r in x.iterrows():
            tipo = "Bond no exterior" if origem == "exterior" else str(r.get("Valor_Mobiliario") or "").strip()
            if origem == "local" and not any(k in tipo.lower() for k in TIPOS_DIVIDA):
                continue
            try:
                venc = dt.date.fromisoformat(str(r.get("Data_Vencimento"))[:10])
            except ValueError:
                continue
            if venc < HOJE:
                continue
            saldo = _n(r.get("Saldo_Devedor")) or _n(r.get("Valor")) or _n(r.get("Valor_Nominal"))
            if not saldo:
                continue
            itens.append({"nome": str(r.get("Identificacao_Valor_Mobiliario") or "").strip()[:140], "tipo": "Bond no exterior" if origem == "exterior" else tipo,
                          "vencimento": venc.isoformat(), "saldo": round(saldo, 2), "faixa": faixa(venc)})
    if not itens:
        return None
    ref = None
    try:
        x = outros[outros["CNPJ_Companhia"] == cnpj]
        ref = f"Formulário de Referência de {str(x['Data_Referencia'].iloc[0])[:4]}, versão {x['Versao'].astype(int).max()}"
    except Exception:
        pass
    itens.sort(key=lambda i: i["vencimento"])
    return {"fonte": "CVM, Formulário de Referência: debêntures, notas comerciais, CRI/CRA e bonds (saldo devedor em reais)",
            "referencia_rotulo": ref, "titulos": itens}


def eua(cik) -> dict | None:
    arq = CACHE / f"sec_facts_{int(cik)}.json"
    if not arq.exists():
        try:
            facts = S.sec_companyfacts(int(cik))
        except Exception:
            return None
    else:
        facts = json.loads(arq.read_text(encoding="utf-8"))
    g = (facts.get("facts") or {}).get("us-gaap") or {}
    ultimo = None
    for tag, _ in SEC_ANOS:
        for v in ((g.get(tag) or {}).get("units") or {}).get("USD", []):
            if str(v.get("form", "")).startswith(("10-K", "20-F", "40-F")) and (not ultimo or v["end"] > ultimo):
                ultimo = v["end"]
    if not ultimo:
        return None
    faixas = []
    for tag, rot in SEC_ANOS:
        vals = [v for v in ((g.get(tag) or {}).get("units") or {}).get("USD", []) if v.get("end") == ultimo and str(v.get("form", "")).startswith(("10-K", "20-F", "40-F"))]
        if vals:
            faixas.append({"faixa": rot, "valor": float(sorted(vals, key=lambda v: v.get("filed", ""))[-1]["val"])})
    if not faixas:
        return None
    return {"fonte": "SEC, XBRL do relatório anual (10-K): principal da dívida de longo prazo por ano de vencimento",
            "referencia": ultimo, "faixas_sec": faixas}


def main():
    uni = json.loads((RAIZ / "data" / "universe.json").read_text(encoding="utf-8"))
    fund = json.loads((RAIZ / "data" / "fundamentals.json").read_text(encoding="utf-8"))
    cad = json.loads((CACHE / "cvm_cadastro.json").read_text(encoding="utf-8")) if (CACHE / "cvm_cadastro.json").exists() else {}
    outros, ext = fre_tabelas()
    SAIDA.mkdir(parents=True, exist_ok=True)
    n = 0
    for a in uni:
        t = a["ticker"]
        f = fund.get(t) or {}
        if a.get("modelo_analise") in FORA or not f:
            continue
        doc = None
        if a["tipo"] == "ACAO_BR":
            cnpj = (cad.get(str(f.get("cd_cvm") or "")) or {}).get("cnpj")
            doc = brasil(cnpj, outros, ext) if cnpj else None
        elif f.get("cik"):
            doc = eua(f["cik"])
        if doc:
            doc["ticker"] = t
            (SAIDA / f"{t}.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            n += 1
    print(f"dívida: cronograma gravado para {n} empresas")


if __name__ == "__main__":
    main()
