"""Fluxo da B3: saldo (compras menos vendas) de cada tipo de investidor, no último dia, no mês e no ano.

Fonte única e oficial: B3, Boletim Diário do Mercado (BDI), tabela "Participação dos investidores", que traz as compras
e as vendas em R$ mil de cada tipo de investidor, acumuladas do início do mês até um pregão (com cerca de dois pregões
de atraso em relação à data de publicação).
  Pregões recentes: API do BDI (tabela SharesInvesVolum), disponível só para as últimas semanas.
  Meses fechados do ano: PDF do BDI publicado logo depois do fim do mês, que informa "Dados acumulados do início do
  mês até o dia dd/mm/aaaa"; vale o PDF cujo acumulado vai até o último pregão do mês.
Saldo do dia = acumulado do mês no pregão menos o do pregão anterior (no primeiro pregão do mês, o próprio acumulado).
Ano = soma dos meses fechados + mês corrente. Meses fechados ficam guardados e não são baixados de novo.
Grava data/mercado/fluxo_b3.json. Uso: python pipeline/fluxo_b3.py
"""
from __future__ import annotations

import datetime as dt
import io
import json
import re
import sys
from pathlib import Path

import pypdf

sys.path.insert(0, str(Path(__file__).resolve().parent))
import aluguel as AL  # noqa: E402
import sources as S  # noqa: E402

RAIZ = Path(__file__).resolve().parents[1]
SAIDA = RAIZ / "data" / "mercado" / "fluxo_b3.json"
BDI = "https://arquivos.b3.com.br/bdi"
TIPOS = {"investidor estrangeiro": "estrangeiro", "institucionais": "institucional", "investidores individuais": "pessoa_fisica",
         "instituições financeiras": "instituicao_financeira", "outros": "outros"}


def _tipo(nome: str) -> str | None:
    return TIPOS.get(re.sub(r"\s+", " ", str(nome or "")).strip().lower())


def api(d: str) -> dict | None:
    """{tipo: {compras, vendas}} em R$ mil, acumulado do mês, da tabela publicada em d (vazio se não há)."""
    try:
        cols, vals = AL.tabela("SharesInvesVolum", d)
    except Exception:
        return None
    out = {}
    # a API devolve uma coluna a mais que o cabeçalho: [tipo, compras, % compras, vendas, % vendas, ...]
    for v in vals:
        t = _tipo(v[0]) if v else None
        if t and len(v) >= 5 and v[1] is not None and v[3] is not None:
            out[t] = {"compras": float(v[1]), "vendas": float(v[3])}
    return out if len(out) == len(TIPOS) else None


def _num(s: str) -> float:
    return float(s.replace(".", "").replace(",", "."))


def pdf(d: str) -> tuple[str, dict] | None:
    """(pregão até o qual vai o acumulado, {tipo: {compras, vendas}}) lidos do PDF do BDI publicado em d."""
    ymd = d.replace("-", "")
    for n in ("02", "01", "00"):
        try:
            r = S.get(f"{BDI}/download/bdi/{d}/BDI_{n}_{ymd}.pdf", timeout=120)
        except Exception:
            continue
        if r.status_code != 200 or not r.content.startswith(b"%PDF"):
            continue
        for pg in pypdf.PdfReader(io.BytesIO(r.content)).pages:
            t = pg.extract_text() or ""
            k = t.find("Participação dos investidores\n")
            if k < 0:
                continue
            bloco = t[k:k + 1500]
            m = re.search(r"até o dia (\d{2})/(\d{2})/(\d{4})", bloco)
            out = {}
            for linha in bloco.splitlines():
                mm = re.match(r"(.+?)\s+([\d.]+)\s+[\d,]+\s+([\d.]+)\s+[\d,]+\s*$", linha.strip())
                if mm and _tipo(mm.group(1)):
                    out[_tipo(mm.group(1))] = {"compras": _num(mm.group(2)), "vendas": _num(mm.group(3))}
            if m and len(out) == len(TIPOS):
                return f"{m[3]}-{m[2]}-{m[1]}", out
    return None


def saldo(x: dict) -> dict:
    return {t: round((v["compras"] - v["vendas"]) * 1000, 2) for t, v in x.items()}   # R$ mil -> R$


def mes_fechado(ano: int, mes: int, cache: dict) -> dict | None:
    """Saldo do mês inteiro (R$): PDFs do BDI dos primeiros dias úteis do mês seguinte, em ordem; vale o último cujo
    acumulado ainda é do mês (a publicação seguinte já começa o mês novo, então ele vai até o último pregão)."""
    chave = f"{ano}-{mes:02d}"
    if chave in cache:
        return cache[chave]
    d, vistos, achado, virou = dt.date(ano + (mes == 12), mes % 12 + 1, 1), 0, None, False
    while vistos < 8:
        if d.weekday() < 5:
            vistos += 1
            lido = pdf(d.isoformat())
            if lido:
                ate, val = lido
                if ate[:7] == chave:
                    achado = {"ate": ate, "publicado": d.isoformat(), "saldo": saldo(val)}
                elif ate[:7] > chave:
                    virou = True
                    break
        d += dt.timedelta(days=1)
    if achado and virou:      # só vale se a publicação seguinte confirmou a virada do mês
        cache[chave] = achado
        print(f"{chave}: fechado até {achado['ate']} (BDI de {achado['publicado']})")
        return achado
    print(f"{chave}: sem PDF do BDI com o mês fechado")
    return None


def main():
    hoje = dt.date.today()
    velho = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    cache = velho.get("meses", {})

    # publicações recentes pela API (dias úteis das últimas cinco semanas)
    pubs, d = [], hoje
    while d > hoje - dt.timedelta(days=35):
        if d.weekday() < 5:
            v = api(d.isoformat())
            if v:
                pubs.append((d.isoformat(), v))
        d -= dt.timedelta(days=1)
    pubs.sort()
    if len(pubs) < 2:
        raise SystemExit("API do BDI sem a tabela de participação dos investidores")
    # pregão de cada publicação: dois pregões antes da data de publicação (confirmado pelo PDF da mais recente que tiver)
    # pregão de cada publicação: dois pregões antes dela (as publicações saem em todo pregão, então contam o calendário)
    pregao = {pubs[i][0]: pubs[i - 2][0] for i in range(2, len(pubs))}
    serie = [(pregao[p], v) for p, v in pubs if p in pregao]
    conferido = None
    for p, _ in reversed(pubs[-4:]):
        if p not in pregao:
            continue
        lido = pdf(p)
        if lido:
            conferido = {"publicado": p, "pdf_ate": lido[0], "regra": pregao[p], "ok": lido[0] == pregao[p] and saldo(lido[1]) == saldo(dict(pubs)[p])}
            break
    if conferido and not conferido["ok"]:
        raise SystemExit(f"PDF e API do BDI não batem: {conferido}")

    ult_dia, ult = serie[-1]
    ant_dia, ant = serie[-2]
    mes_atual = saldo(ult)
    dia = {t: round(mes_atual[t] - (saldo(ant)[t] if ant_dia[:7] == ult_dia[:7] else 0), 2) for t in mes_atual}

    # histórico diário recente (saldo de cada pregão)
    diario = []
    for i in range(1, len(serie)):
        (d0, v0), (d1, v1) = serie[i - 1], serie[i]
        s1, s0 = saldo(v1), saldo(v0)
        diario.append({"data": d1, **{t: round(s1[t] - (s0[t] if d0[:7] == d1[:7] else 0), 2) for t in s1}})

    ano, mes = int(ult_dia[:4]), int(ult_dia[5:7])
    meses = {}
    for m in range(1, mes):
        r = mes_fechado(ano, m, cache)
        if r:
            meses[f"{ano}-{m:02d}"] = r
    # mês anterior também pode vir da própria API (quando a publicação do último pregão ainda está nela)
    faltam = [f"{ano}-{m:02d}" for m in range(1, mes) if f"{ano}-{m:02d}" not in meses]
    acum_ano = {t: round(sum(meses[k]["saldo"][t] for k in meses) + mes_atual[t], 2) for t in mes_atual}
    out = {
        "atualizado_em": dt.datetime.now().isoformat(timespec="seconds"),
        "pregao": ult_dia, "pregao_anterior": ant_dia,
        "dia": dia, "mes": mes_atual, "ano": acum_ano if not faltam else None, "meses_faltando": faltam,
        "por_mes": {k: meses[k]["saldo"] for k in sorted(meses)} | {ult_dia[:7]: mes_atual},
        "diario": diario[-20:],
        "conferencia": conferido,
        "fonte": "B3, Boletim Diário do Mercado (BDI), tabela Participação dos investidores: compras e vendas acumuladas no mês, em R$ mil. "
                 "Pregões recentes pela API do BDI; meses fechados pelos PDFs do BDI publicados logo após o fim de cada mês.",
        "meses": {**cache},
    }
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"fluxo B3: pregão {ult_dia}; meses fechados {len(meses)}; faltando {faltam}")
    for t in mes_atual:
        print(f"  {t:24s} dia {dia[t]/1e9:8.2f} bi  mês {mes_atual[t]/1e9:8.2f} bi  ano {(acum_ano[t]/1e9):8.2f} bi")


if __name__ == "__main__":
    main()
