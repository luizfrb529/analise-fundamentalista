"""Juros futuros (DI) da B3: curva DI x pré oficial, prazos fixos e contratos DI1, com histórico.

Fontes (todas da B3, oficiais):
- Arquivo TaxaSwap do pregão (pesquisapregao, curva "DIxPRE" de Taxas Referenciais): a curva de cada dia,
  com vértices nos vencimentos dos contratos DI1 e em prazos fixos. Dá o histórico desde anos atrás.
- Boletim Diário (arquivos.b3.com.br/bdi, tabela ConsolidatedTradesDerivatives): taxa de ajuste e volume de
  cada contrato DI1 no último pregão.
- Cotações com atraso (cotacao.b3.com.br, DerivativeQuotation/DI1): lista de contratos negociados e vencimentos.
Conferência: curva prefixada da ANBIMA (ETTJ, títulos públicos). Não é o mesmo instrumento (títulos e não DI),
por isso a diferença esperada é de alguns décimos; acima de 1 ponto percentual o robô avisa.

Uso: python pipeline/juros_futuros.py [--desde AAAA-MM-DD]
Sem --desde, busca só os pregões que faltam desde o último gravado (até 40 dias para trás).
"""
import datetime as dt
import io
import json
import math
import re
import sys
import time
import zipfile
from pathlib import Path

import requests

RAIZ = Path(__file__).resolve().parent.parent
SAIDA = RAIZ / "data" / "mercado" / "juros_futuros.json"
UA = {"User-Agent": "Mozilla/5.0 (analise-fundamentalista)"}
TS_URL = "https://www.b3.com.br/pesquisapregao/download?filelist=TS{:%y%m%d}.ex_"
BDI = "https://arquivos.b3.com.br/bdi/table/export"
API_DI1 = "https://cotacao.b3.com.br/mds/api/v1/DerivativeQuotation/DI1"
ANBIMA = "https://www.anbima.com.br/informacoes/est-termo/CZ.asp"

# prazos fixos em dias úteis (base 252)
VERTICES = [("6m", "6 meses", 126), ("1a", "1 ano", 252), ("2a", "2 anos", 504), ("3a", "3 anos", 756),
            ("5a", "5 anos", 1260), ("10a", "10 anos", 2520)]
DIAS_CONTRATOS = 400      # histórico guardado por contrato (dias corridos)
ANOS_VERTICES = 5         # histórico guardado dos prazos fixos
MESES = "FGHJKMNQUVXZ"


def curva_pre(d: dt.date):
    """Curva DIxPRE do arquivo TaxaSwap do pregão d: lista de (dias corridos, dias úteis, taxa % a.a.).
    None se não houve pregão (arquivo ausente ou sem a curva)."""
    r = None
    for tent in range(3):
        try:
            r = requests.get(TS_URL.format(d), headers=UA, timeout=60)
            break
        except requests.RequestException as e:
            print(f"TaxaSwap {d} (tentativa {tent + 1}): {e}")
            time.sleep(5)
    if r is None:
        return None
    if r.status_code != 200 or len(r.content) < 1000:
        return None
    try:
        z = zipfile.ZipFile(io.BytesIO(r.content))
        interno = z.read(z.namelist()[0])
        try:
            z2 = zipfile.ZipFile(io.BytesIO(interno))
            interno = z2.read(z2.namelist()[0])
        except zipfile.BadZipFile:
            pass
    except zipfile.BadZipFile:
        return None
    pts = []
    for l in interno.decode("latin1").splitlines():
        if l[21:26].strip() != "PRE" or l[11:19] != f"{d:%Y%m%d}":
            continue
        dc, du = int(l[41:46]), int(l[46:51])
        tx = float(l[52:66]) / 1e7 * (-1 if l[51] == "-" else 1)
        if du > 0 and 0 < tx < 100:
            pts.append((dc, du, round(tx, 4)))
    pts = sorted(set(pts))
    return pts or None


def interp(pts, x, idx):
    """Taxa no prazo x (dias úteis se idx=1, corridos se idx=0) por juros exponenciais (flat forward na base 252)."""
    if not pts:
        return None
    xs = [p[idx] for p in pts]
    if x < xs[0] or x > xs[-1]:
        return None
    for a, b in zip(pts, pts[1:]):
        if a[idx] <= x <= b[idx]:
            if b[idx] == a[idx]:
                return a[2]
            if idx == 1:
                fa, fb = math.log(1 + a[2] / 100) * a[1], math.log(1 + b[2] / 100) * b[1]
                f = fa + (fb - fa) * (x - a[1]) / (b[1] - a[1])
                return round((math.exp(f / x) - 1) * 100, 4)
            return round(a[2] + (b[2] - a[2]) * (x - a[0]) / (b[0] - a[0]), 4)
    return pts[-1][2] if x == xs[-1] else None


def contratos_b3():
    """Contratos DI1 listados (cotações com atraso da B3): {código: vencimento}."""
    r = requests.get(API_DI1, headers=UA, timeout=60)
    r.raise_for_status()
    out = {}
    for x in r.json().get("Scty", []):
        v = x["asset"]["AsstSummry"].get("mtrtyCode")
        if x.get("symb", "").startswith("DI1") and v and not v.startswith("9999"):
            out[x["symb"]] = v
    return dict(sorted(out.items(), key=lambda kv: kv[1]))


def ajustes_bdi(d: dt.date):
    """Taxa de ajuste e negócios de cada DI1 no Boletim Diário do pregão d."""
    corpo = {"Name": "ConsolidatedTradesDerivatives", "Date": d.isoformat(), "FinalDate": d.isoformat(), "ClientId": "", "Filters": {}}
    j = requests.post(BDI, json=corpo, timeout=180, headers={"Accept": "application/json"}).json()
    cols = [c["name"] for c in j.get("columns", [])]
    if not {"TckrSymb", "AdjstdQtTax"} <= set(cols):
        return {}
    i = {c: cols.index(c) for c in cols}
    out = {}
    for row in j.get("values", []):
        t = str(row[i["TckrSymb"]])
        if re.fullmatch(r"DI1[FGHJKMNQUVXZ]\d\d", t) and row[i["AdjstdQtTax"]]:
            out[t] = {"ajuste": float(row[i["AdjstdQtTax"]]), "contratos": row[i["FinInstrmQty"]] or 0,
                      "volume": row[i["NtlFinVol"]] or 0}
    return out


def anbima():
    """ETTJ prefixada da ANBIMA (data, {dias úteis: taxa})."""
    h = requests.get(ANBIMA, headers=UA, timeout=60).text
    t = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", h))
    m = re.search(r"(\d{2}/\d{2}/\d{4})", t)
    data = dt.datetime.strptime(m.group(1), "%d/%m/%Y").date().isoformat() if m else None
    ini = t.find("Vértices ETTJ IPCA ETTJ PRE")
    fim = t.find("PREFIXADOS", ini)
    out = {}
    for du, ipca, pre in re.findall(r"([\d.]+) (\d+,\d+) (\d+,\d+) \d+,\d+", t[ini:fim]):
        out[int(du.replace(".", ""))] = float(pre.replace(",", "."))
    return data, out


def vencimento(codigo: str):
    """Vencimento aproximado de um DI1 pelo código (primeiro dia útil do mês; aqui, primeiro dia de semana)."""
    m, a = MESES.index(codigo[3]) + 1, 2000 + int(codigo[4:6])
    d = dt.date(a, m, 1)
    while d.weekday() >= 5:
        d += dt.timedelta(days=1)
    return d.isoformat()


def main():
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    hv = {k: dict(v) for k, v in (antes.get("historico_vertices") or {}).items()}
    hc = {k: dict(v) for k, v in (antes.get("historico_contratos") or {}).items()}
    curvas = dict(antes.get("curvas") or {})          # curva completa por data (só as datas usadas na comparação)
    hoje = dt.date.today()
    if "--desde" in sys.argv:
        ini = dt.date.fromisoformat(sys.argv[sys.argv.index("--desde") + 1])
    else:
        ult = max((max(v) for v in hv.values() if v), default=None)
        ini = max(dt.date.fromisoformat(ult) + dt.timedelta(days=1), hoje - dt.timedelta(days=40)) if ult \
            else hoje - dt.timedelta(days=365 * ANOS_VERTICES + 10)

    contratos = contratos_b3()
    print(f"{len(contratos)} contratos DI1 listados; buscando curvas de {ini} a {hoje}")
    # dias úteis a buscar: todos no último ano; antes disso, um por semana (sexta, ou o dia útil anterior se feriado)
    diario = hoje - dt.timedelta(days=DIAS_CONTRATOS)
    dias, d = [], ini
    while d <= hoje:
        if d.weekday() < 5 and (d >= diario or d.weekday() == 4):
            dias.append(d)
        d += dt.timedelta(days=1)
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=4) as ex:   # poucas conexões ao mesmo tempo, para não sobrecarregar a B3
        res = list(ex.map(curva_pre, dias))
    todas = {d.isoformat(): c for d, c in zip(dias, res) if c}
    for d, c in zip(dias, res):   # sexta sem pregão: tenta a quinta
        if not c and d < diario:
            c2 = curva_pre(d - dt.timedelta(days=1))
            if c2:
                todas[(d - dt.timedelta(days=1)).isoformat()] = c2
    print(f"{len(todas)} pregões novos")

    for ds, c in todas.items():
        for vid, _, du in VERTICES:
            v = interp(c, du, 1)
            if v is not None:
                hv.setdefault(vid, {})[ds] = v
        d = dt.date.fromisoformat(ds)
        for cod, venc in contratos.items():
            dc = (dt.date.fromisoformat(venc) - d).days
            if dc > 0:
                v = interp(c, dc, 0)
                if v is not None:
                    hc.setdefault(cod, {})[ds] = v
    # poda
    lim_v = (hoje - dt.timedelta(days=365 * ANOS_VERTICES + 10)).isoformat()
    lim_c = (hoje - dt.timedelta(days=DIAS_CONTRATOS)).isoformat()
    hv = {k: {d: x for d, x in sorted(v.items()) if d >= lim_v} for k, v in hv.items()}
    hc = {k: {d: x for d, x in sorted(v.items()) if d >= lim_c} for k, v in hc.items() if k in contratos}
    datas = sorted({d for v in hv.values() for d in v})
    if not datas:
        raise SystemExit("sem curva da B3; mantém o arquivo anterior")
    ultima = datas[-1]

    # curvas completas para comparar (último pregão, 1 semana, 1 mês, 6 meses e 1 ano antes)
    def perto(alvo):
        cand = [d for d in datas if d <= alvo]
        return cand[-1] if cand else None
    u = dt.date.fromisoformat(ultima)
    marcos = {"ultimo": ultima, "1s": perto((u - dt.timedelta(days=7)).isoformat()),
              "1m": perto((u - dt.timedelta(days=30)).isoformat()), "6m": perto((u - dt.timedelta(days=182)).isoformat()),
              "1a": perto((u - dt.timedelta(days=365)).isoformat())}
    novas = {}
    for k, ds in marcos.items():
        if not ds:
            continue
        if ds in curvas:
            novas[ds] = curvas[ds]
            continue
        c = todas.get(ds) or curva_pre(dt.date.fromisoformat(ds))
        if c:   # até 11 anos, sem repetir pontos muito próximos
            pts, ult_dc = [], -99
            for dc, du, tx in c:
                if dc <= 4100 and dc - ult_dc >= 25:
                    pts.append([dc, du, tx])
                    ult_dc = dc
            novas[ds] = pts
    curvas = novas

    # último pregão: ajuste e negócios de cada contrato (Boletim Diário) e conferência
    try:
        aj = ajustes_bdi(u)
    except Exception as e:
        print(f"Boletim Diário: {e}")
        aj = {}
    lista = []
    for cod, venc in contratos.items():
        h = hc.get(cod, {})
        taxa_curva = h.get(ultima)
        a = aj.get(cod) or {}
        lista.append({"codigo": cod, "vencimento": venc, "taxa": a.get("ajuste") or taxa_curva, "taxa_curva": taxa_curva,
                      "contratos": a.get("contratos"), "volume": a.get("volume")})
        if a.get("ajuste") and taxa_curva and abs(a["ajuste"] - taxa_curva) > 0.15:
            print(f"aviso {cod}: ajuste do Boletim {a['ajuste']} difere da curva {taxa_curva}")
    conf = {}
    try:
        d_anb, anb = anbima()
        for vid, _, du in VERTICES:
            if du in anb and hv.get(vid, {}).get(ultima) is not None:
                dif = round(hv[vid][ultima] - anb[du], 4)
                conf[vid] = {"anbima": anb[du], "diferenca": dif}
                if abs(dif) > 1:
                    print(f"aviso: {vid} B3 {hv[vid][ultima]} x ANBIMA {anb[du]} ({d_anb})")
        conf = {"data": d_anb, "vertices": conf}
    except Exception as e:
        print(f"ANBIMA: {e}")

    out = {"atualizado_em": dt.datetime.now().isoformat(timespec="seconds"), "data": ultima,
           "fonte": "B3: Taxas Referenciais DI x pré (arquivo TaxaSwap do pregão) e Boletim Diário (ajuste dos contratos DI1)",
           "vertices": [{"id": i, "nome": n, "du": du} for i, n, du in VERTICES],
           "marcos": marcos, "curvas": curvas, "contratos": lista, "conferencia": conf,
           "historico_vertices": {k: [[d, x] for d, x in v.items()] for k, v in hv.items()},
           "historico_contratos": {k: [[d, x] for d, x in v.items()] for k, v in hc.items()}}
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"gravado {SAIDA} ({SAIDA.stat().st_size // 1024} KB), último pregão {ultima}")


if __name__ == "__main__":
    main()
