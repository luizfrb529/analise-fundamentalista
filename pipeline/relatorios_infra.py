"""Relatório mensal do gestor dos FI-Infra (relatório gerencial ou carta do gestor), sempre o mais recente.

Os FI-Infra não usam o FundosNet. Fontes oficiais, nesta ordem:
  - B3, página do fundo listado, "Comunicados e outros documentos": PDF entregue pelo administrador, com data de entrega.
  - Gestora, só para quem não entrega o relatório na B3 (hoje a XP): catálogo público de arquivos da página do fundo.

Cada PDF novo é aberto uma vez: só entra se for mesmo um PDF, citar o fundo e tiver o mês de referência confirmado.
O que já foi conferido fica em data/fiis/_fi_infra_relatorios.json, então cada execução só baixa o que é novo e uma
falha da fonte nunca apaga o que já estava publicado.
"""
from __future__ import annotations

import datetime as dt
import io
import json
import re
import threading
import time
import unicodedata
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests

import fiis as F

ARQ = F.SAIDA / "_fi_infra_relatorios.json"
B3_LISTA = "https://sistemaswebb3-listados.b3.com.br/fundsListedProxy/Search/GetListDocsFunds"
B3_PDF = "https://documentos-fundos.b3.com.br/documents/d/guest/"
CATALOGO = "https://apicatalog.mziq.com/filemanager/company/{}/filter/categories/year/meta"
# fundos cujo relatório não vai para a B3: código do fundo no catálogo público usado pela página oficial da gestora
GESTORA = {"XPID11": {"id": "cf2230ed-ee5c-46f8-afea-ec29399a5282", "categoria": "relatorio_gerencial", "fonte": "XP Asset"}}
UA = {"User-Agent": "Mozilla/5.0"}
MESES = F.MESES
EH_RELATORIO = re.compile(r"relatorio\s+(gerencial|mensal)|carta\s+d[oe]\s+gest(or|ao)")


def sem_acento(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s or "") if unicodedata.category(c) != "Mn").lower()


_NOMES = {sem_acento(m): i + 1 for i, m in enumerate(MESES)}
_ABREV = {k[:3]: v for k, v in _NOMES.items()}
_RE_MES = re.compile(r"(" + "|".join(_NOMES) + r")(?:\s+de)?\s*[/\-]?\s*(20\d\d)")
_RE_ABREV = re.compile(r"\b(" + "|".join(_ABREV) + r")[a-z]{0,8}\s*[/\-]\s*(\d{4}|\d{2})\b")


def mes_do_texto(s: str) -> str | None:
    """Primeiro mês/ano citado, como 'AAAA-MM' ('Novembro/2026', 'março de 2026', 'Nov/26')."""
    s = re.sub(r"\s+", " ", sem_acento(s))
    m = _RE_MES.search(s)
    if m:
        return f"{m.group(2)}-{_NOMES[m.group(1)]:02d}"
    m = _RE_ABREV.search(s)
    if m:
        return f"{m.group(2) if len(m.group(2)) == 4 else '20' + m.group(2)}-{_ABREV[m.group(1)]:02d}"
    return None


def mes_anterior(data: str) -> str:
    y, m = int(data[:4]), int(data[5:7])
    return f"{y - 1}-12" if m == 1 else f"{y}-{m - 1:02d}"


def referencia(titulo: str, pdf: str, entrega: str | None) -> str | None:
    """Mês do relatório. O título manda, menos quando a capa do PDF traz o mês esperado para a entrega
    (há título digitado errado na B3: a carta de fevereiro entregue em março como 'Janeiro')."""
    capa, tit = mes_do_texto(pdf), mes_do_texto(titulo)
    if entrega and capa == mes_anterior(entrega):
        return capa
    ref = tit or capa
    if ref and entrega and ref >= entrega[:7]:   # relatório mensal só sai depois de o mês fechar
        return None
    return ref


def data_entrega(ticker: str, data: str | None, arquivo: str) -> str | None:
    """Data de entrega da B3; quando ela destoa do carimbo do próprio arquivo (erro de digitação), vale o carimbo."""
    d = (data or "")[:10] or None
    m = re.match(ticker[:4] + r"[_-](20\d\d-\d\d-\d\d)T", arquivo)
    if m and (not d or abs((dt.date.fromisoformat(d) - dt.date.fromisoformat(m.group(1))).days) > 5):
        return m.group(1)
    return d


def lista_b3(ticker: str, ano: int, categoria: str = "ComunicadoAoMercado", tentativas: int = 8) -> list[dict] | None:
    """Documentos do ano. A consulta da B3 às vezes responde vazio: insiste. None = sem resposta."""
    q = {"language": "pt-br", "idCEM": ticker[:4], "category": categoria, "typeFund": "FI-INFRA", "pageNumber": 1, "pageSize": 100,
         "keyword": "", "dateInitial": f"{ano}-01-01", "dateFinal": f"{ano}-12-31"}
    for i in range(tentativas):
        try:
            r = requests.post(B3_LISTA, json=q, headers=UA, timeout=45)
            if r.status_code == 200 and r.text.strip():
                return r.json().get("results") or []
        except (requests.RequestException, ValueError):
            pass
        time.sleep(1.5)
    return None


def candidatos_b3(ticker: str, docs: list[dict]) -> list[dict]:
    out = []
    for d in docs:
        tit = re.sub(r"\s+", " ", d.get("subject") or "").strip()
        if d.get("publicado") is False or not d.get("urlReport") or not EH_RELATORIO.search(sem_acento(tit)):
            continue
        # carta avulsa, com dia no título ("Carta do Gestor - 24/07/2024"), não é o relatório do mês
        if "carta" in sem_acento(tit) and not mes_do_texto(tit):
            continue
        out.append({"titulo": tit, "entrega": data_entrega(ticker, d.get("deliveryDate"), d["urlReport"]), "fonte": "B3",
                    "tipo": "Carta do gestor" if "carta" in sem_acento(tit) else "Relatório gerencial",
                    "link": B3_PDF + urllib.parse.quote(d["urlReport"])})
    return out


def candidatos_gestora(ticker: str, ano: int) -> list[dict]:
    g = GESTORA[ticker]
    r = requests.post(CATALOGO.format(g["id"]), json={"year": ano, "categories": [g["categoria"]], "language": "pt_BR", "published": True}, headers=UA, timeout=45)
    r.raise_for_status()
    out = []
    for d in (r.json().get("data") or {}).get("document_metas") or []:
        if d.get("internal_name") != g["categoria"] or not d.get("permalink"):
            continue
        ref = (d.get("file_date") or "")[:7]   # a data do catálogo é o fim do mês de referência, não a da entrega
        out.append({"titulo": f"{MESES[int(ref[5:7]) - 1]}/{ref[:4]}" if len(ref) == 7 else "", "entrega": None, "fonte": g["fonte"],
                    "tipo": "Relatório gerencial", "link": d["permalink"]})
    return out


def conferir(ticker: str, cnpj: str, c: dict) -> str | None:
    """Abre o PDF e devolve o mês de referência; None quando não é o relatório deste fundo."""
    from pypdf import PdfReader
    r = requests.get(c["link"], headers=UA, timeout=120)
    if r.status_code != 200 or r.content[:5] != b"%PDF-":
        raise RuntimeError(f"HTTP {r.status_code}, não é PDF")
    pgs = PdfReader(io.BytesIO(r.content)).pages
    txt = " ".join((p.extract_text() or "") for p in pgs[:4])
    # relatório diagramado só com imagens (Capitânia até 2025): não há texto para conferir, valem o fundo e o mês
    # registrados pela B3, desde que o arquivo tenha sido entregue por este fundo
    if len(txt) < 150 * min(len(pgs), 4) and c["link"].startswith(B3_PDF + ticker[:4]) and mes_do_texto(c["titulo"]):
        return referencia(c["titulo"], "", c["entrega"])
    if ticker not in re.sub(r"\s+", "", txt).upper() and cnpj not in re.sub(r"\D", "", txt):
        print(f"{ticker}: {c['link']} não cita o fundo, fora")
        return None
    return referencia(c["titulo"], txt, c["entrega"])


def carregar() -> dict:
    return json.loads(ARQ.read_text(encoding="utf-8")) if ARQ.exists() else {}


def atualizar(infra: list[dict]) -> dict[str, list[dict]]:
    """Relatórios conferidos por fundo, do mês mais novo para o mais antigo (um por mês, a última versão entregue)."""
    base = carregar()
    ano = F.HOJE.year
    trava = threading.Lock()

    def um(f: dict) -> None:
        t, cnpj = f["ticker"], F.so_digitos(f["cnpj"]).zfill(14)
        reg = base[t]
        tem = {x["link"] for x in reg["itens"]}
        fora = set(reg["recusados"])
        for a in (ano - 2, ano - 1, ano):
            if a in reg["anos"]:
                continue
            try:
                if t in GESTORA:
                    cands, ok = candidatos_gestora(t, a), True
                else:
                    docs = lista_b3(t, a, tentativas=8 if a == ano else 5)
                    cands, ok = candidatos_b3(t, docs or []), docs is not None
            except Exception as e:
                print(f"{t}: lista de relatórios {a}: {e}")
                continue
            if not ok:
                # fundo novo não tem documentos nos anos anteriores e a B3 responde vazio: desiste depois de 3 execuções
                reg["vazios"][str(a)] = reg["vazios"].get(str(a), 0) + 1
                print(f"{t}: B3 sem resposta para os documentos de {a}")
                if a < ano and reg["vazios"][str(a)] >= 3:
                    reg["anos"].append(a)
                continue
            falhou = False
            for c in cands:
                if c["link"] in tem or c["link"] in fora:
                    continue
                try:
                    ref = conferir(t, cnpj, c)
                except Exception as e:
                    print(f"{t}: {c['link']}: {e}")
                    falhou = True
                    continue
                if not ref:
                    reg["recusados"].append(c["link"])
                    continue
                reg["itens"].append({"ref": ref, "entrega": c["entrega"], "tipo": c["tipo"], "link": c["link"], "fonte": c["fonte"]})
                tem.add(c["link"])
            if a < ano - 1 or (a == ano - 1 and F.HOJE.month > 2):
                if not falhou:
                    reg["anos"].append(a)
        reg["itens"].sort(key=lambda x: (x["ref"], x["entrega"] or ""), reverse=True)
        if not reg["itens"]:
            print(f"{t}: ATENÇÃO, nenhum relatório mensal encontrado")
        elif reg["itens"][0]["ref"] < (F.HOJE.replace(day=1) - dt.timedelta(days=62)).strftime("%Y-%m"):
            print(f"{t}: ATENÇÃO, relatório mensal mais recente é de {reg['itens'][0]['ref']}")
        with trava:
            ARQ.parent.mkdir(parents=True, exist_ok=True)
            ARQ.write_text(json.dumps(base, ensure_ascii=False, indent=1), encoding="utf-8")

    for f in infra:   # cria todos antes: o arquivo é gravado enquanto os outros fundos ainda rodam
        base.setdefault(f["ticker"], {"anos": [], "vazios": {}, "recusados": [], "itens": []})
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(um, infra))
    out = {}
    for f in infra:
        por_mes = {}
        for x in base.get(f["ticker"], {}).get("itens", []):
            por_mes.setdefault(x["ref"], x)   # a lista está da última entrega para a primeira: vale a versão mais nova
        out[f["ticker"]] = list(por_mes.values())
    return out


def como_documento(x: dict) -> dict:
    ref = f"{MESES[int(x['ref'][5:7]) - 1]}/{x['ref'][:4]}"
    return {"id": x["link"].rsplit("/", 1)[-1], "entrega": x["entrega"], "mes": x["ref"], "categoria": f"Relatório gerencial ({x['fonte']})", "tipo": x["tipo"],
            "especie": "", "referencia": ref, "link": x["link"]}


if __name__ == "__main__":
    lista = [f for f in json.loads((F.SAIDA.parent / "fiis.json").read_text(encoding="utf-8")) if f.get("tipo") == "infra"]
    for t, l in atualizar(lista).items():
        print(t, len(l), "relatórios:", ", ".join(x["ref"] for x in l))
