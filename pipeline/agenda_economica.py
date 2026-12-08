"""Agenda econômica (Brasil, EUA e China): calendário de divulgações, dado anterior e dado atual, das fontes oficiais.

Uso:
  python pipeline/agenda_economica.py saida/agenda.json            atualiza o que saiu (rodada do robô ao vivo)
  python pipeline/agenda_economica.py saida/agenda.json --tudo     busca tudo de novo (calendários e séries)
  python pipeline/agenda_economica.py --expectativas saida/expectativas.json   histórico do Focus (Banco Central)

Fontes (sempre o órgão que publica o dado):
  Brasil: IBGE (API do SIDRA e calendário oficial), Banco Central (SGS, calendários .ics e Focus), FGV IBRE (IGP-M,
          valor pela série do SGS e data pelo calendário de divulgação da FGV), Ministério do Trabalho (Caged, via SGS).
  EUA: BLS (CPI, PPI, emprego; calendário lido do site do BLS e guardado em data/agenda/calendario_bls.json), BEA
       (PIB, PCE), Census (varejo), Departamento do Trabalho (seguro-desemprego), Fed (juros e reuniões); valores pela
       API do BLS e pelo FRED (Fed de St. Louis). ISM (release no PR Newswire), Universidade de Michigan e Conference
       Board (números do próprio publicador).
  China: Escritório Nacional de Estatísticas (NBS, releases e calendário em inglês) e Banco Central da China (LPR).

Robô ao vivo: a cada rodada (5 minutos), só busca de novo o indicador cuja divulgação já passou e ainda não apareceu
na série; uma vez a cada 6 horas busca tudo. Datas sem calendário oficial publicado seguem a regra do publicador e
ficam marcadas como estimadas.
"""
from __future__ import annotations

import datetime as dt
from decimal import Decimal, ROUND_HALF_UP
import html
import json
import time
import re
import sys
from pathlib import Path
from zoneinfo import ZoneInfo

import requests

RAIZ = Path(__file__).resolve().parents[1]
BR = ZoneInfo("America/Sao_Paulo")
NY = ZoneInfo("America/New_York")
PEQUIM = ZoneInfo("Asia/Shanghai")
AGORA = dt.datetime.now(BR)
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9,pt-BR;q=0.8"}
SES = requests.Session()
SES.headers.update(UA)


class _CifrasAntigas(requests.adapters.HTTPAdapter):
    """O portal da FGV IBRE só aceita cifras antigas de TLS."""
    def init_poolmanager(self, *a, **k):
        import ssl
        c = ssl.create_default_context()
        c.set_ciphers("DEFAULT@SECLEVEL=1")
        k["ssl_context"] = c
        return super().init_poolmanager(*a, **k)


SES.mount("https://portalibre.fgv.br", _CifrasAntigas())
CAL_BLS = RAIZ / "data" / "agenda" / "calendario_bls.json"
CAL_SECEX = RAIZ / "data" / "agenda" / "calendario_secex.json"
MESES_EN = {m: i + 1 for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"])}
MESES_PT = {m: i + 1 for i, m in enumerate(["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"])}
MESES_PT_LONGO = {m: i + 1 for i, m in enumerate(["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto",
                                                   "setembro", "outubro", "novembro", "dezembro"])}
AVISOS: list[str] = []


_PAGINAS: dict = {}


def get(url: str, timeout: int = 30, tentativas: int = 2) -> requests.Response:
    """GET com memória na rodada: a mesma página não é baixada duas vezes."""
    if url in _PAGINAS:
        return _PAGINAS[url]
    ult = None
    for _ in range(tentativas):
        try:
            r = SES.get(url, timeout=(15, timeout), stream=True)
            ini, partes = time.time(), []
            for parte in r.iter_content(65536):   # limite de tempo total, não só entre pacotes
                partes.append(parte)
                if time.time() - ini > timeout:
                    r.close()
                    raise requests.Timeout(f"mais de {timeout}s baixando")
            r._content = b"".join(partes)
            if (r.encoding or "").lower() in ("iso-8859-1", "latin-1", ""):   # sem charset no cabeçalho: quase sempre é UTF-8
                try:
                    r._content.decode("utf-8")
                    r.encoding = "utf-8"
                except UnicodeDecodeError:
                    pass
            if r.status_code == 200:
                _PAGINAS[url] = r
                return r
            ult = RuntimeError(f"HTTP {r.status_code}")
        except requests.RequestException as e:
            ult = e
    raise RuntimeError(f"{url}: {ult}")


def texto(h: str) -> str:
    h = re.sub(r"<script.*?</script>|<style.*?</style>", " ", h, flags=re.S | re.I)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h))).strip()


def iso(d: dt.datetime) -> str:
    return d.astimezone(BR).isoformat(timespec="minutes")


def mes(a: int, m: int) -> str:
    return f"{a}-{m:02d}"


def soma_meses(per: str, n: int) -> str:
    a, m = int(per[:4]), int(per[5:7])
    t = a * 12 + m - 1 + n
    return mes(t // 12, t % 12 + 1)


def tri(a: int, q: int) -> str:
    return f"{a}-T{q}"


# ============================================================ séries (valores)
def _col_periodo(cab: dict) -> str:
    """Coluna do período (Mês, Trimestre, Trimestre móvel) pelo cabeçalho do SIDRA, não pelo formato do código."""
    for k, nome in cab.items():
        if k.endswith("C") and re.match(r"(Mês|Trimestre)", nome):
            return k
    raise RuntimeError("SIDRA sem coluna de período")


def sidra(consulta: str, n: int = 14) -> list:
    """[[periodo, valor]] de uma consulta do SIDRA (IBGE). Período mensal AAAA-MM; trimestral AAAA-Tn."""
    d = get(f"https://apisidra.ibge.gov.br/values/{consulta}/p/last%20{n}").json()
    kp = _col_periodo(d[0])
    out = []
    for x in d[1:]:
        cod = str(x.get(kp, ""))
        if not cod or x["V"] in ("...", "-", "X", ""):
            continue
        a, p = int(cod[:4]), int(cod[4:])
        per = tri(a, p) if d[0][kp].startswith("Trimestre (") else mes(a, p)   # "Trimestre Móvel" usa o mês final
        out.append([per, float(x["V"])])
    return out


def sidra_tri(consulta: str, n: int = 10) -> list:
    d = get(f"https://apisidra.ibge.gov.br/values/{consulta}/p/last%20{n}").json()
    kp = _col_periodo(d[0])
    out = []
    for x in d[1:]:
        cod = str(x.get(kp, ""))
        if cod and x["V"] not in ("...", "-", "X", ""):
            out.append([tri(int(cod[:4]), int(cod[4:])), float(x["V"])])
    return out


def sgs(cod: int, n: int = 30) -> list:
    d = get(f"https://api.bcb.gov.br/dados/serie/bcdata.sgs.{cod}/dados/ultimos/{n}?formato=json").json()
    return [[f"{x['data'][6:10]}-{x['data'][3:5]}-{x['data'][:2]}", float(x["valor"])] for x in d]


def fred(serie: str, desde: str = "2023-01-01") -> list:
    linhas = get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={serie}&cosd={desde}", timeout=25, tentativas=1).text.strip().splitlines()[1:]
    out = []
    for l in linhas:
        d, v = l.split(",")
        if v not in (".", ""):
            out.append([d, float(v)])
    return out


def var_pct(serie: list, passo: int = 1) -> list:
    """Variação % contra o mês exato de passo meses antes; sem esse mês na fonte (ex.: out/2025 nos EUA), fica de fora."""
    m = dict((p, v) for p, v in serie)
    return [[p, round((v / m[soma_meses(p, -passo)] - 1) * 100, 3)] for p, v in serie if soma_meses(p, -passo) in m]


def tri_soma(per: str, n: int) -> str:
    a, q = int(per[:4]), int(per[-1])
    k = a * 4 + (q - 1) + n
    return tri(k // 4, k % 4 + 1)


def var_tri(serie: list, anualizar: bool = False) -> list:
    """Variação % contra o trimestre anterior, a partir do nível (índice ou valor real); anualizada se pedido."""
    m = dict((p, v) for p, v in serie)
    out = []
    for p, v in serie:
        a = m.get(tri_soma(p, -1))
        if a:
            r = v / a
            out.append([p, round(((r ** 4 if anualizar else r) - 1) * 100, 4)])
    return out


def razao(num: list, den: list, fator: float = 100) -> list:
    d = dict(den)
    return [[p, round(v / d[p] * fator, 4)] for p, v in num if d.get(p)]


def igpm_indice() -> list:
    """Número-índice do IGP-M (FGV, ago/1994 = 100), republicado pelo Ipeadata com três casas."""
    v = get("http://www.ipeadata.gov.br/api/odata4/ValoresSerie(SERCODIGO='IGP12_IGPM12')", timeout=60).json()["value"]
    return [[x["VALDATA"][:7], float(x["VALVALOR"])] for x in v if x.get("VALVALOR") is not None][-30:]


def igpm(passo: int) -> list:
    try:
        return var_pct(igpm_indice(), passo)
    except Exception as e:
        AVISOS.append(f"IGP-M pelo índice do Ipeadata: {e}; usando a variação do SGS")
        return por_mes(sgs(189, 16)) if passo == 1 else []


def comexstat_saldo() -> list:
    """Saldo da balança comercial (exportação menos importação, FOB, US$ milhões) pela API oficial do Comex Stat (MDIC)."""
    hoje = AGORA.date()
    ini = f"{hoje.year - 2}-01"
    tot = {}
    for fluxo, sinal in (("export", 1), ("import", -1)):
        corpo = {"flow": fluxo, "monthDetail": True, "period": {"from": ini, "to": f"{hoje.year}-12"}, "filters": [], "details": [], "metrics": ["metricFOB"]}
        r = SES.post("https://api-comexstat.mdic.gov.br/general", json=corpo, timeout=60)
        r.raise_for_status()
        for x in r.json()["data"]["list"]:
            k = mes(int(x["year"]), int(x["monthNumber"]))
            tot.setdefault(k, [0, 0])
            tot[k][0 if sinal > 0 else 1] += float(x["metricFOB"])
    return sorted([[k, round((e - i) / 1e6, 3)] for k, (e, i) in tot.items() if e and i])


def por_mes(serie: list) -> list:
    return [[d[:7], v] for d, v in serie]


_BLS: dict = {}


BLS_TODAS = ["CUSR0000SA0", "CUUR0000SA0", "CUSR0000SA0L1E", "WPSFD4", "CES0000000001", "LNS14000000", "LNS13000000", "LNS11000000"]


def _num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def bls(series: list[str]) -> dict:
    """API v1 do BLS (sem chave): várias séries numa chamada. Devolve {serie: [[AAAA-MM, valor]]}."""
    falta = [s for s in series if s not in _BLS]
    if falta and not _BLS:
        falta = sorted(set(falta) | set(BLS_TODAS))   # uma chamada só para todas as séries (limite diário da v1)
    if falta:
        r = SES.post("https://api.bls.gov/publicAPI/v1/timeseries/data/", json={"seriesid": falta}, timeout=60)
        j = r.json()
        if j.get("status") != "REQUEST_SUCCEEDED":
            raise RuntimeError(f"BLS: {j.get('message')}")
        for s in j["Results"]["series"]:
            _BLS[s["seriesID"]] = sorted([[f"{x['year']}-{x['period'][1:]}", _num(x["value"])] for x in s["data"]
                                          if x["period"].startswith("M") and x["period"] != "M13" and _num(x["value"]) is not None])
    return {s: _BLS.get(s, []) for s in series}


_BEA: dict = {}


def bea(codigo: str, freq: str = "Q") -> list:
    """Arquivo oficial completo das contas nacionais do BEA (NipaDataQ/M.txt): [[AAAA-MM ou AAAATn, valor]] da série."""
    if freq not in _BEA:
        t = get(f"https://apps.bea.gov/national/Release/TXT/NipaData{freq}.txt", timeout=120).text
        d = {}
        for linha in t.splitlines():
            cod, _, resto = linha.partition(",")
            if cod in ("A191RL", "A191RX", "DPCCRGM", "DPCCRG"):
                per, _, v = resto.partition(",")
                d.setdefault(cod, []).append([per, _num(v.strip('"').replace(",", ""))])
        _BEA[freq] = d
    out = []
    for per, v in _BEA[freq].get(codigo, []):
        if v is None:
            continue
        if "Q" in per:
            out.append([tri(int(per[:4]), int(per[-1])), v])
        else:
            out.append([f"{per[:4]}-{per[-2:]}", v])
    if not out:
        raise RuntimeError(f"BEA sem a série {codigo}")
    return out


def bls_ou_fred(serie_bls: str, serie_fred: str) -> list:
    """Valor primário pelo BLS; se a API do BLS falhar (limite diário), pelo FRED, que republica a mesma série."""
    try:
        v = bls([serie_bls])[serie_bls]
        if v:
            return v
    except Exception as e:
        AVISOS.append(f"BLS {serie_bls}: {e}; usando FRED")
    return por_mes(fred(serie_fred))


# ---------- EUA, publicadores privados (números do release do próprio publicador)
def ism() -> dict:
    h = get("https://www.prnewswire.com/news/institute-for-supply-management/").text
    out = {"industria": [], "servicos": []}
    for tipo, num, mes_, ano in re.findall(r"(Manufacturing|Services) PMI(?:®|&reg;)? at ([\d.]+)%; (\w+) (\d{4}) ISM", h):
        k = "industria" if tipo == "Manufacturing" else "servicos"
        per = mes(int(ano), MESES_EN[mes_[:3].lower()])
        if per not in {p for p, _ in out[k]}:
            out[k].append([per, float(num)])
    return {k: sorted(v) for k, v in out.items()}


def michigan() -> list:
    t = texto(get("https://www.sca.isr.umich.edu/").text)
    m = re.search(r"(Preliminary|Final) Results for (\w+) (\d{4}) .*?Index of Consumer Sentiment ([\d.]+) ([\d.]+)", t)
    if not m:
        raise RuntimeError("Michigan: layout mudou")
    a, mm = int(m.group(3)), MESES_EN[m.group(2)[:3].lower()]
    atual = mes(a, mm)
    return [[soma_meses(atual, -1), float(m.group(5))], [atual, float(m.group(4))]], m.group(1)


def conference_board() -> list:
    t = texto(get("https://www.conference-board.org/topics/consumer-confidence").text)
    m = re.search(r"Consumer Confidence Index ?®? (?:rose|fell|increased|decreased|declined|improved|was unchanged|edged (?:up|down))(?:[^.]|\.\d)*?to (\d+(?:\.\d+)?) \(1985=100\) in (\w+),? (?:up|down) from (\d+(?:\.\d+)?) in (\w+)", t)
    if not m:
        raise RuntimeError("Conference Board: layout mudou")
    mm = MESES_EN[m.group(2)[:3].lower()]
    a = AGORA.year if mm <= AGORA.month else AGORA.year - 1
    atual = mes(a, mm)
    return [[soma_meses(atual, -1), float(m.group(3))], [atual, float(m.group(1))]]


# ---------- China
_NBS_LISTA: list = []


def nbs_lista(paginas: int = 4) -> list:
    """[(titulo, url)] dos releases mais recentes do NBS em inglês."""
    if not _NBS_LISTA:
        base = "https://www.stats.gov.cn/english/PressRelease/"
        for i in range(paginas):
            try:
                h = get(base + ("" if i == 0 else f"index_{i}.html")).text
            except Exception:
                break
            for href, tit in re.findall(r'href="(\./\d{6}/t\d+_\d+\.html)"[^>]*>\s*(?:\d+\.)?([^<]+)<', h):
                _NBS_LISTA.append((html.unescape(tit).strip(), base + href[2:]))
    return _NBS_LISTA


def nbs_numero(titulo_re: str, valor_re: str, n: int = 6, sinal: bool = True) -> list:
    """Lê os n releases mais recentes cujo título casa com titulo_re e extrai o número de valor_re."""
    out = []
    for tit, url in nbs_lista():
        m = re.search(titulo_re, tit, re.I)
        if not m:
            continue
        try:
            t = texto(get(url).text)
        except Exception:
            continue
        v = re.search(valor_re, t, re.I)
        if not v:
            continue
        num = float(v.group("v"))
        verbo = (v.groupdict().get("verbo") or "").lower()
        if sinal and any(w in verbo for w in ("decreas", "down", "declin", "fell", "drop")):
            num = -num
        if sinal and any(w in verbo for w in ("unchanged", "flat")):
            num = 0.0
        g = m.groupdict()
        if g.get("q"):
            per = tri(int(g["ano"]), {"first": 1, "second": 2, "third": 3, "fourth": 4}.get(g["q"].lower(), 0) or int(g["q"][0]))
        else:
            per = mes(int(g["ano"]), MESES_EN[g["mes"][:3].lower()])
        if per not in {p for p, _ in out}:
            out.append([per, num])
        if len(out) >= n:
            break
    return sorted(out)


VERBO = r"(?P<verbo>increased|decreased|went up|went down|grew|rose|fell|declined|dropped|remained unchanged|remained flat|was flat|up|down)"


def china_cpi():
    return nbs_numero(r"Consumer Price Index in (?P<mes>\w+) (?P<ano>\d{4})", r"CPI\) " + VERBO + r"(?: by)? (?P<v>[\d.]+)% year on year")


def china_ppi():
    return nbs_numero(r"Producer Price Ind\w+ (?:for|in) (?:Industrial Products )?(?:in )?(?P<mes>\w+) (?P<ano>\d{4})",
                      r"producer price index for industrial products \(PPI\) " + VERBO + r"(?: by)? (?P<v>[\d.]+)% year on year")


def china_industria():
    return nbs_numero(r"Industrial Production Operation in (?P<mes>\w+) (?P<ano>\d{4})",
                      r"(?:value added|added value) of (?:the )?industr\w+ (?:enterprises )?above (?:the )?designated size[^.]*? " + VERBO + r"(?: by)? (?P<v>[\d.]+)%")


def china_varejo():
    return nbs_numero(r"Total Retail Sales of Consumer Goods (?:in|from January to) (?P<mes>\w+) (?P<ano>\d{4})",
                      r"In (?:\w+), the total retail sales of consumer goods(?:[^.]|\.\d)*? " + VERBO + r"(?: by)? (?P<v>[\d.]+)% year on year")


def china_investimento():
    return nbs_numero(r"Investment in Fixed Assets from January to (?P<mes>\w+) (?P<ano>\d{4})",
                      r"investment in fixed assets[^.]*? " + VERBO + r"(?: by)? (?P<v>[\d.]+)% year on year")


def china_pmi():
    ind = nbs_numero(r"Purchasing Managers.? Index for (?P<mes>\w+) (?P<ano>\d{4})",
                     r"index \(PMI\) of China.s manufacturing industry was (?P<v>\d+(?:\.\d+)?)%", sinal=False)
    ser = nbs_numero(r"Purchasing Managers.? Index for (?P<mes>\w+) (?P<ano>\d{4})",
                     r"non-manufacturing business activity index was (?P<v>\d+(?:\.\d+)?)%", sinal=False)
    return ind, ser


def china_economia_mensal() -> dict:
    """Release mensal 'National Economy ...' (o mês vem do texto): desemprego urbano e, nos meses de fim de trimestre, PIB."""
    des, pib = [], []
    for tit, url in nbs_lista():
        if not tit.lower().startswith("national economy"):
            continue
        try:
            t = texto(get(url).text)
        except Exception:
            continue
        m = re.search(r"surveyed urban unemployment rate (?:in|for) (\w+) (?:was|stood at) (?P<v>[\d.]+) percent", t, re.I) \
            or re.search(r"In (\w+), the (?:national )?(?:urban surveyed|surveyed urban) unemployment rate (?:was|stood at) (?P<v>\d+(?:\.\d+)?) ?(?:percent|%)", t, re.I)
        data = re.search(r"(\d{4})-(\d{2})-(\d{2}) \d{1,2}:\d{2}", t)
        if m and data:
            mm = MESES_EN.get(m.group(1)[:3].lower())
            if mm:
                a = int(data.group(1)) - (1 if mm > int(data.group(2)) else 0)
                per = mes(a, mm)
                if per not in {p for p, _ in des}:
                    des.append([per, float(m.group("v"))])
        bq = re.search(r"By quarter, the GDP for the first quarter(?:[^.]|\.\d)*\.", t)
        if bq and data:
            frase = bq.group(0)
            a = int(data.group(1)) - (1 if int(data.group(2)) < 3 else 0)   # release de janeiro traz o 4º tri do ano anterior
            for nome_q, v in re.findall(r"(first|second|third|fourth) quarter (?:increased by )?(\d+(?:\.\d+)?) percent", frase):
                per = tri(a, {"first": 1, "second": 2, "third": 3, "fourth": 4}[nome_q])
                if per not in {p for p, _ in pib}:
                    pib.append([per, float(v)])
        if len(des) >= 6 and len(pib) >= 3:
            break
    return {"desemprego": sorted(des), "pib": sorted(pib)}


def china_lpr() -> dict:
    h = get("https://www.pbc.gov.cn/en/3688229/3688335/3730276/3883798/index.html").text
    links = re.findall(r'href="([^"]+)"[^>]*>\s*Announcement on Loan Prime Rate \((\w+) (\d+), (\d{4})\)', h)
    um, cinco = [], []
    for href, mes_, dia, ano in links[:6]:
        try:
            t = texto(get("https://www.pbc.gov.cn" + href).text)
        except Exception:
            continue
        a = re.search(r"(?:one-year|1-year) LPR is (\d+(?:\.\d+)?)%", t)
        b = re.search(r"(?:over-five-year|5-year|over-5-year|over 5-year) LPR is (\d+(?:\.\d+)?)%", t)
        per = mes(int(ano), MESES_EN[mes_[:3].lower()])
        if a:
            um.append([per, float(a.group(1))])
        if b:
            cinco.append([per, float(b.group(1))])
    return {"1a": sorted(um), "5a": sorted(cinco)}


# ============================================================ calendários
_CACHE_CAL: dict = {}


def cal_ibge(alias: str) -> list:
    """Datas oficiais do calendário do IBGE (API). Hora em UTC no serviço; devolve datetime em Brasília."""
    if "ibge" not in _CACHE_CAL:
        itens = []
        de = (AGORA - dt.timedelta(days=60)).strftime("%m-%d-%Y")
        ate = (AGORA + dt.timedelta(days=120)).strftime("%m-%d-%Y")
        for pg in range(1, 30):
            d = get(f"https://servicodados.ibge.gov.br/api/v3/calendario/?de={de}&ate={ate}&qtd=100&page={pg}").json()
            itens += d["items"]
            if not d.get("nextPage"):
                break
        _CACHE_CAL["ibge"] = itens
    out = []
    for i in _CACHE_CAL["ibge"]:
        if i.get("alias_produto") == alias:
            d = dt.datetime.strptime(i["data_divulgacao"], "%d/%m/%Y %H:%M:%S").replace(tzinfo=dt.timezone.utc)
            out.append(d.astimezone(BR))
    return sorted(set(out))


def cal_bcb(lista: str, hora: tuple | None = None, segundo_dia: bool = False) -> list:
    """Calendário oficial do Banco Central em .ics. Para reuniões (Copom), a decisão sai no segundo dia, às 18h30."""
    chave = "bcb:" + lista
    if chave not in _CACHE_CAL:
        t = get("https://www.bcb.gov.br/api/exportarics/sitebcb/agendaics?lista=" + requests.utils.quote(lista), timeout=60).text
        _CACHE_CAL[chave] = re.findall(r"DTSTART;TZID=America/Sao_Paulo:(\d{8})T(\d{4})", t)
    datas = sorted({dt.datetime.strptime(d + h, "%Y%m%d%H%M").replace(tzinfo=BR) for d, h in _CACHE_CAL[chave]})
    datas = [d for d in datas if AGORA - dt.timedelta(days=400) < d < AGORA + dt.timedelta(days=400)]
    if segundo_dia:   # reuniões de dois dias: fica o segundo
        datas = [d for i, d in enumerate(datas) if i + 1 == len(datas) or (datas[i + 1].date() - d.date()).days != 1]
    if hora:
        datas = [d.replace(hour=hora[0], minute=hora[1]) for d in datas]
    return datas


def cal_fgv(nome: str) -> list:
    """Calendário de divulgação da FGV IBRE: devolve [(datetime, periodo)] do indicador."""
    if "fgv" not in _CACHE_CAL:
        _CACHE_CAL["fgv"] = texto(get("https://portalibre.fgv.br/calendario-de-divulgacao").text)
    out = []
    for d, h, per_m, per_a in re.findall(r"(\d{2}/\d{2}/\d{4}) (\d{1,2})h\d* " + re.escape(nome) + r"[^/]{0,60}?- (\w{3})/(\d{4})", _CACHE_CAL["fgv"]):
        out.append((dt.datetime.strptime(d, "%d/%m/%Y").replace(hour=int(h), tzinfo=BR), mes(int(per_a), MESES_PT[per_m.lower()])))
    return out


def cal_bls(chave: str) -> list:
    """Calendário do BLS guardado em arquivo (o site do BLS bloqueia robôs); [(datetime, periodo)]."""
    d = json.loads(CAL_BLS.read_text(encoding="utf-8"))
    return [(dt.datetime.fromisoformat(x["data"]).replace(tzinfo=NY).astimezone(BR), x["periodo"]) for x in d.get(chave, [])]


def cal_bea(padrao: str) -> list:
    """Calendário oficial do BEA em .ics (hora em UTC). Período tirado do título (mês ou trimestre)."""
    if "bea" not in _CACHE_CAL:
        t = get("https://www.bea.gov/news/schedule/ics/online-calendar-subscription.ics").text
        t = re.sub(r"\r?\n[ \t]", "", t)
        _CACHE_CAL["bea"] = re.findall(r"DTSTART:(\d{8}T\d{6})Z.*?SUMMARY:([^\r\n]+)", t, flags=re.S)
    out = []
    for d, tit in _CACHE_CAL["bea"]:
        tit = tit.replace(chr(92) + ",", ",")
        if not re.search(padrao, tit):
            continue
        quando = dt.datetime.strptime(d, "%Y%m%dT%H%M%S").replace(tzinfo=dt.timezone.utc).astimezone(BR)
        per = None
        m = re.search(r"(January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})", tit)
        q = re.search(r"(\d)\w{2} Quarter(?: and Year)? (\d{4})", tit)
        if q:
            per = tri(int(q.group(2)), int(q.group(1)))
        elif m:
            per = mes(int(m.group(2)), MESES_EN[m.group(1)[:3].lower()])
        out.append((quando, per))
    return sorted(set(out))


def cal_census(nome: str) -> list:
    out = []
    for ano in (AGORA.year, AGORA.year + 1):
        chave = f"census{ano}"
        if chave not in _CACHE_CAL:
            url = "https://www.census.gov/economic-indicators/calendar-listview" + ("" if ano == AGORA.year + 1 else f"-{ano}") + ".html"
            try:
                _CACHE_CAL[chave] = texto(get(url).text)
            except Exception:
                _CACHE_CAL[chave] = ""
        for mes_, dia, a, hh, mm, ap, pm_, pa in re.findall(re.escape(nome) + r" (\w+) (\d{1,2}), (\d{4}) (\d{1,2}):(\d{2}) (AM|PM) (\w+) (\d{4})", _CACHE_CAL[chave]):
            if mes_[:3].lower() not in MESES_EN or pm_[:3].lower() not in MESES_EN:
                continue
            h = int(hh) % 12 + (12 if ap == "PM" else 0)
            d = dt.datetime(int(a), MESES_EN[mes_[:3].lower()], int(dia), h, int(mm), tzinfo=NY).astimezone(BR)
            out.append((d, mes(int(pa), MESES_EN[pm_[:3].lower()])))
    return sorted(set(out))


def cal_fomc() -> list:
    """Reuniões do FOMC (site do Fed); a decisão sai no segundo dia, às 14h de Nova York."""
    if "fomc" not in _CACHE_CAL:
        _CACHE_CAL["fomc"] = texto(get("https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm").text)
    out = []
    for ano, bloco in re.findall(r"(\d{4}) FOMC Meetings (.*?)(?=\d{4} FOMC Meetings|Last Update|$)", _CACHE_CAL["fomc"]):
        bloco = bloco.split("Note:")[0]
        for m in re.finditer(r"(January|February|March|April|May|June|July|August|September|October|November|December)(?:/(January|February|March|April|May|June|July|August|September|October|November|December))? (\d{1,2})-(\d{1,2})", bloco):
            mes_fim = m.group(2) or m.group(1)
            out.append(dt.datetime(int(ano), MESES_EN[mes_fim[:3].lower()], int(m.group(4)), 14, 0, tzinfo=NY).astimezone(BR))
    return sorted(set(out))


def cal_nbs(linha: str) -> list:
    """Calendário anual do NBS (tabela com dia/semana por mês e hora de Pequim na linha seguinte)."""
    if "nbs" not in _CACHE_CAL:
        tabs = []
        try:
            h = get("https://www.stats.gov.cn/english/PressRelease/ReleaseCalendar/").text
            for href, ano in re.findall(r'href="(\./\d{6}/t\d+_\d+\.html)"[^>]*>[^<]*Calendar of NBS in (\d{4})', h)[:2]:
                tabs.append((int(ano), get("https://www.stats.gov.cn/english/PressRelease/ReleaseCalendar/" + href[2:]).text))
        except Exception as e:
            AVISOS.append(f"calendário NBS: {e}")
        _CACHE_CAL["nbs"] = tabs
    out = []
    for ano, h in _CACHE_CAL["nbs"]:
        linhas = re.findall(r"<tr.*?</tr>", re.sub(r"<script.*?</script>", "", h, flags=re.S), flags=re.S)
        celulas = [[texto(c) for c in re.findall(r"<td.*?</td>", r, flags=re.S)] for r in linhas]
        for i, c in enumerate(celulas):
            if len(c) >= 14 and re.search(linha, c[1], re.I):
                horas = celulas[i + 1] if i + 1 < len(celulas) else []
                k = 0
                for m_idx, cel in enumerate(c[2:14]):
                    for dia in re.findall(r"(\d{1,2})/[A-Z][a-z]{2}", cel):
                        hh = horas[k] if k < len(horas) else "9:30"
                        k += 1
                        try:
                            h_, mi = [int(x) for x in hh.split(":")]
                        except ValueError:
                            h_, mi = 9, 30
                        out.append(dt.datetime(ano, m_idx + 1, int(dia), h_, mi, tzinfo=PEQUIM).astimezone(BR))
    return sorted(set(out))


def dias_uteis_eua(a: int, m: int) -> list:
    d = dt.date(a, m, 1)
    out = []
    while d.month == m:
        if d.weekday() < 5 and not (d.month == 1 and d.day == 1) and not (d.month == 7 and d.day == 4):
            out.append(d)
        d += dt.timedelta(days=1)
    return out


def regra_mensal(fn, meses_frente: int = 3, meses_tras: int = 2) -> list:
    out = []
    for k in range(-meses_tras, meses_frente + 1):
        t = AGORA.year * 12 + AGORA.month - 1 + k
        r = fn(t // 12, t % 12 + 1)
        if r:
            out.append(r)
    return out


def ultimo_dia_semana(a: int, m: int, wd: int) -> dt.date:
    d = (dt.date(a + (m == 12), m % 12 + 1, 1) - dt.timedelta(days=1))
    while d.weekday() != wd:
        d -= dt.timedelta(days=1)
    return d


def n_dia_semana(a: int, m: int, wd: int, n: int) -> dt.date:
    d = dt.date(a, m, 1)
    while d.weekday() != wd:
        d += dt.timedelta(days=1)
    return d + dt.timedelta(days=7 * (n - 1))


def ny(d: dt.date, h: int, mi: int) -> dt.datetime:
    return dt.datetime(d.year, d.month, d.day, h, mi, tzinfo=NY).astimezone(BR)


# ============================================================ cadastro dos indicadores
# defasagem: meses entre o período de referência e o mês da divulgação (para calendários que não dizem o período)
IND = [
    # ---------------- Brasil
    dict(id="br_ipca", pais="BR", nome="IPCA (inflação oficial)", orgao="IBGE", unidade="%", casas=2, freq="mensal", defasagem=1,
         link="https://www.ibge.gov.br/explica/inflacao.php", cal=("ibge", "indice-nacional-de-precos-ao-consumidor-amplo"),
         # o número-índice do IPCA é encadeado a partir da variação com duas casas: não há terceira casa a extrair
         serie=lambda: sidra("t/1737/n1/all/v/63"), extra=("12 meses", lambda: sidra("t/1737/n1/all/v/2265")),
         o_que="Variação dos preços ao consumidor no mês, a medida oficial da inflação no Brasil e a referência da meta do Banco Central.",
         alta="Inflação mais alta que no mês anterior tende a manter os juros (Selic) altos por mais tempo, o que pesa sobre bolsa e títulos prefixados.",
         baixa="Inflação mais baixa que no mês anterior abre espaço para o Banco Central reduzir a Selic, o que costuma favorecer bolsa e títulos prefixados."),
    dict(id="br_ipca15", pais="BR", nome="IPCA-15 (prévia da inflação)", orgao="IBGE", unidade="%", casas=2, freq="mensal", defasagem=0,
         link="https://www.ibge.gov.br/estatisticas/economicas/precos-e-custos/9260-indice-nacional-de-precos-ao-consumidor-amplo-15.html",
         cal=("ibge", "indice-nacional-de-precos-ao-consumidor-amplo-15"), serie=lambda: sidra("t/3065/n1/all/v/355"),
         extra=("12 meses", lambda: sidra("t/3065/n1/all/v/1120")),
         o_que="Prévia do IPCA, com preços coletados do dia 15 do mês anterior ao dia 15 do mês de referência.",
         alta="Prévia mais alta que a anterior sinaliza inflação mais forte no mês, o que tende a adiar cortes da Selic.",
         baixa="Prévia mais baixa que a anterior sinaliza alívio na inflação, o que reforça a expectativa de queda da Selic."),
    dict(id="br_igpm", pais="BR", nome="IGP-M", orgao="FGV IBRE", unidade="%", casas=3, freq="mensal", defasagem=0,
         link="https://portalibre.fgv.br/igp", cal=("fgv", "IGP-M"), serie=lambda: igpm(1), extra=("12 meses", lambda: igpm(12)),
         o_que="Índice geral de preços da FGV, com peso grande dos preços no atacado. Corrige a maioria dos contratos de aluguel.",
         alta="IGP-M mais alto indica pressão de custos no atacado (matérias-primas, câmbio) que pode chegar ao consumidor e encarece aluguéis.",
         baixa="IGP-M mais baixo indica alívio nos preços no atacado, o que reduz a pressão futura sobre a inflação ao consumidor."),
    dict(id="br_pib", pais="BR", nome="PIB (trimestre contra o anterior)", orgao="IBGE", unidade="%", casas=2, freq="trimestral", defasagem=None,
         link="https://www.ibge.gov.br/explica/pib.php", cal=("ibge", "contas-nacionais-trimestrais"),
         serie=lambda: var_tri(sidra_tri("t/1621/n1/all/v/584/c11255/90707", 14)),
         o_que="Crescimento da economia no trimestre em relação ao trimestre anterior, com ajuste sazonal.",
         alta="Crescimento maior que no trimestre anterior indica economia mais aquecida: bom para lucros das empresas, mas pode pressionar a inflação.",
         baixa="Crescimento menor que no trimestre anterior indica economia desacelerando: pesa sobre lucros e aumenta a chance de corte de juros."),
    dict(id="br_ibcbr", pais="BR", nome="IBC-Br (prévia do PIB)", orgao="Banco Central", unidade="%", casas=3, freq="mensal", defasagem=2,
         link="https://www.bcb.gov.br/estatisticas/indicadoresconsolidados", cal=("bcb", "Índice de atividade econômica (IBC-Br)"),
         serie=lambda: var_pct(por_mes(sgs(24364, 16))),
         o_que="Índice de atividade econômica do Banco Central, uma prévia mensal do PIB. Variação contra o mês anterior, com ajuste sazonal.",
         alta="Atividade mais forte que no mês anterior: sinal de economia aquecida, bom para lucros, mas pode adiar cortes de juros.",
         baixa="Atividade mais fraca que no mês anterior: sinal de desaceleração, o que reforça a chance de corte da Selic."),
    dict(id="br_varejo", pais="BR", nome="Vendas no varejo (restrito)", orgao="IBGE", unidade="%", casas=2, freq="mensal", defasagem=2,
         link="https://www.ibge.gov.br/estatisticas/economicas/comercio/9227-pesquisa-mensal-de-comercio.html", cal=("ibge", "pesquisa-mensal-de-comercio"),
         serie=lambda: var_pct(sidra("t/8880/n1/all/v/7170/c11046/56734", 28)), extra=("contra 1 ano antes", lambda: var_pct(sidra("t/8880/n1/all/v/7169/c11046/56734", 28), 12)),
         o_que="Volume de vendas do comércio varejista contra o mês anterior, com ajuste sazonal. Não inclui veículos, material de construção e atacado de alimentos.",
         alta="Varejo mais forte indica consumo das famílias aquecido: bom para varejistas, mas pode pressionar a inflação.",
         baixa="Varejo mais fraco indica consumo perdendo força: pesa sobre varejistas e reforça a expectativa de queda da Selic."),
    dict(id="br_varejo_amp", pais="BR", nome="Vendas no varejo (ampliado)", orgao="IBGE", unidade="%", casas=2, freq="mensal", defasagem=2,
         link="https://www.ibge.gov.br/estatisticas/economicas/comercio/9227-pesquisa-mensal-de-comercio.html", cal=("ibge", "pesquisa-mensal-de-comercio"),
         serie=lambda: var_pct(sidra("t/8881/n1/all/v/7170/c11046/56736", 28)), extra=("contra 1 ano antes", lambda: var_pct(sidra("t/8881/n1/all/v/7169/c11046/56736", 28), 12)),
         o_que="Varejo incluindo veículos, material de construção e atacado de alimentos, contra o mês anterior, com ajuste sazonal.",
         alta="Ampliado mais forte indica consumo de bens duráveis (carros, construção) aquecido, ligado a crédito e confiança.",
         baixa="Ampliado mais fraco indica consumo de bens duráveis perdendo força, em geral ligado a juros altos e crédito mais caro."),
    dict(id="br_servicos", pais="BR", nome="Volume de serviços", orgao="IBGE", unidade="%", casas=2, freq="mensal", defasagem=2,
         link="https://www.ibge.gov.br/estatisticas/economicas/servicos/9229-pesquisa-mensal-de-servicos.html", cal=("ibge", "pesquisa-mensal-de-servicos"),
         serie=lambda: var_pct(sidra("t/5906/n1/all/v/7168/c11046/56726", 16)),
         o_que="Volume do setor de serviços (cerca de 70% do PIB) contra o mês anterior, com ajuste sazonal.",
         alta="Serviços mais fortes indicam demanda aquecida; como é o setor mais ligado à inflação de serviços, pode adiar cortes de juros.",
         baixa="Serviços mais fracos indicam demanda perdendo força, o que ajuda a desacelerar a inflação de serviços."),
    dict(id="br_industria", pais="BR", nome="Produção industrial", orgao="IBGE", unidade="%", casas=2, freq="mensal", defasagem=2,
         link="https://www.ibge.gov.br/estatisticas/economicas/industria/9294-pesquisa-industrial-mensal-producao-fisica-brasil.html",
         cal=("ibge", "pesquisa-industrial-mensal-producao-fisica-brasil"), serie=lambda: var_pct(sidra("t/8888/n1/all/v/12607/c544/129314", 16)),
         o_que="Produção física da indústria contra o mês anterior, com ajuste sazonal.",
         alta="Indústria mais forte indica economia aquecida e é bom sinal para empresas industriais.",
         baixa="Indústria mais fraca indica desaceleração, em geral ligada a juros altos e demanda menor."),
    dict(id="br_desemprego", pais="BR", nome="Taxa de desemprego (PNAD)", orgao="IBGE", unidade="%", casas=2, freq="mensal", defasagem=1,
         link="https://www.ibge.gov.br/explica/desemprego.php", cal=("ibge", "pesquisa-nacional-por-amostra-de-domicilios-continua-mensal"),
         serie=lambda: razao(sidra("t/6318/n1/all/v/1641/c629/32446"), sidra("t/6318/n1/all/v/1641/c629/32386")), periodo_movel=True,
         o_que="Desemprego no trimestre móvel encerrado no mês de referência (por exemplo, ago-set-out).",
         alta="Desemprego maior indica mercado de trabalho mais fraco: menos renda e consumo, mais chance de corte de juros.",
         baixa="Desemprego menor indica mercado de trabalho forte: mais renda e consumo, mas pode pressionar salários e inflação."),
    dict(id="br_caged", pais="BR", nome="Emprego formal (Novo Caged)", orgao="Ministério do Trabalho", unidade="mil vagas", casas=2, freq="mensal", defasagem=1,
         link="https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/estatisticas-trabalho/novo-caged", cal=("estimada_caged",),
         serie=lambda: [[p, round(v / 1000, 3)] for p, v in var_abs(por_mes(sgs(28763, 16)))],
         o_que="Saldo de empregos com carteira assinada no mês (contratações menos demissões).",
         alta="Saldo maior que no mês anterior indica mercado de trabalho mais forte: mais renda e consumo, com possível pressão sobre salários.",
         baixa="Saldo menor que no mês anterior indica contratações desacelerando: menos pressão sobre salários e inflação."),
    dict(id="br_balanca", pais="BR", nome="Balança comercial", orgao="MDIC (Secex)", unidade="US$ mi", casas=1, freq="mensal", defasagem=1,
         link="https://comexstat.mdic.gov.br/", cal=("secex",),
         serie=comexstat_saldo,
         o_que="Exportações menos importações de bens no mês, em milhões de dólares.",
         alta="Saldo maior indica mais dólares entrando pelo comércio, o que tende a apoiar o real.",
         baixa="Saldo menor indica menos dólares entrando pelo comércio, o que tende a pesar sobre o real."),
    dict(id="br_selic", pais="BR", nome="Selic (decisão do Copom)", orgao="Banco Central", unidade="% ao ano", casas=2, freq="reuniao", defasagem=None,
         link="https://www.bcb.gov.br/controleinflacao/historicotaxasjuros", cal=("copom",), serie=lambda: copom_decisoes(),
         o_que="Taxa básica de juros definida pelo Comitê de Política Monetária do Banco Central, a cada 45 dias.",
         alta="Alta da Selic encarece o crédito e aumenta o rendimento da renda fixa; costuma pesar sobre bolsa, imóveis e consumo.",
         baixa="Corte da Selic barateia o crédito e reduz o rendimento da renda fixa; costuma favorecer bolsa e empresas endividadas."),
    # ---------------- EUA
    dict(id="us_cpi", pais="US", nome="CPI (inflação ao consumidor)", orgao="BLS", unidade="%", casas=2, freq="mensal",
         link="https://www.bls.gov/cpi/", cal=("bls", "cpi"), serie=lambda: var_pct(bls_ou_fred("CUSR0000SA0", "CPIAUCSL"), 1),
         extra=("12 meses", lambda: var_pct(bls_ou_fred("CUUR0000SA0", "CPIAUCNS"), 12)),
         o_que="Variação dos preços ao consumidor nos EUA no mês, com ajuste sazonal.",
         alta="Inflação americana mais alta tende a manter os juros do Fed altos por mais tempo: dólar mais forte e pressão sobre bolsas, inclusive a brasileira.",
         baixa="Inflação americana mais baixa abre espaço para o Fed cortar juros: dólar mais fraco e alívio para bolsas e emergentes."),
    dict(id="us_cpi_nucleo", pais="US", nome="CPI núcleo (sem alimentos e energia)", orgao="BLS", unidade="%", casas=2, freq="mensal",
         link="https://www.bls.gov/cpi/", cal=("bls", "cpi"), serie=lambda: var_pct(bls_ou_fred("CUSR0000SA0L1E", "CPILFESL"), 1),
         o_que="Inflação ao consumidor sem alimentos e energia, que oscilam muito. É a medida que o mercado mais olha para prever o Fed.",
         alta="Núcleo mais alto indica inflação persistente, o que tende a adiar cortes de juros do Fed.",
         baixa="Núcleo mais baixo indica inflação cedendo de forma mais ampla, o que aproxima cortes de juros do Fed."),
    dict(id="us_ppi", pais="US", nome="PPI (inflação ao produtor)", orgao="BLS", unidade="%", casas=2, freq="mensal",
         link="https://www.bls.gov/ppi/", cal=("bls", "ppi"), serie=lambda: var_pct(bls_ou_fred("WPSFD4", "PPIFIS"), 1),
         o_que="Variação dos preços recebidos pelos produtores (demanda final), um sinal antecipado da inflação ao consumidor.",
         alta="Preços ao produtor mais altos podem ser repassados ao consumidor nos meses seguintes.",
         baixa="Preços ao produtor mais baixos indicam menos pressão de custos para a inflação ao consumidor."),
    dict(id="us_payroll", pais="US", nome="Payroll (vagas criadas)", orgao="BLS", unidade="mil vagas", casas=0, freq="mensal",
         link="https://www.bls.gov/ces/", cal=("bls", "empsit"), serie=lambda: var_abs(bls_ou_fred("CES0000000001", "PAYEMS")),
         o_que="Vagas de trabalho criadas fora do setor agrícola no mês, o principal dado de emprego dos EUA.",
         alta="Mais vagas que no mês anterior indicam economia americana forte, o que pode adiar cortes de juros do Fed.",
         baixa="Menos vagas que no mês anterior indicam desaceleração, o que aumenta a chance de cortes de juros do Fed."),
    dict(id="us_desemprego", pais="US", nome="Taxa de desemprego", orgao="BLS", unidade="%", casas=2, freq="mensal",
         link="https://www.bls.gov/cps/", cal=("bls", "empsit"),
         serie=lambda: razao(bls_ou_fred("LNS13000000", "UNEMPLOY"), bls_ou_fred("LNS11000000", "CLF16OV")),
         o_que="Percentual da força de trabalho americana sem emprego.",
         alta="Desemprego maior indica mercado de trabalho enfraquecendo, o que aumenta a chance de cortes de juros do Fed.",
         baixa="Desemprego menor indica mercado de trabalho apertado, o que pode pressionar salários e adiar cortes de juros."),
    dict(id="us_seguro", pais="US", nome="Pedidos de seguro-desemprego", orgao="Departamento do Trabalho", unidade="mil", casas=1, freq="semanal",
         link="https://www.dol.gov/ui/data.pdf", cal=("semanal_claims",), serie=lambda: [[d, round(v / 1000, 3)] for d, v in fred("ICSA", "2025-06-01")],
         o_que="Novos pedidos de seguro-desemprego na semana, um termômetro rápido do mercado de trabalho americano.",
         alta="Mais pedidos indicam demissões aumentando, sinal de desaceleração.",
         baixa="Menos pedidos indicam poucas demissões, sinal de mercado de trabalho firme."),
    dict(id="us_varejo", pais="US", nome="Vendas no varejo", orgao="Census Bureau", unidade="%", casas=2, freq="mensal",
         link="https://www.census.gov/retail/", cal=("census", "Advance Monthly Sales for Retail and Food Services"),
         serie=lambda: var_pct(por_mes(fred("RSAFS"))),
         o_que="Vendas do varejo e de alimentação nos EUA contra o mês anterior, com ajuste sazonal.",
         alta="Varejo mais forte indica consumo americano aquecido, motor de cerca de dois terços da economia dos EUA.",
         baixa="Varejo mais fraco indica consumo americano perdendo força."),
    dict(id="us_pib", pais="US", nome="PIB (anualizado)", orgao="BEA", unidade="%", casas=2, freq="trimestral",
         link="https://www.bea.gov/data/gdp/gross-domestic-product", cal=("bea", r"^GDP"),
         serie=lambda: var_tri(bea("A191RX", "Q")[-15:], anualizar=True),
         o_que="Crescimento da economia americana no trimestre, em taxa anualizada. O BEA publica três estimativas para cada trimestre.",
         alta="Crescimento maior indica economia americana aquecida: bom para lucros, mas pode manter juros altos.",
         baixa="Crescimento menor indica economia americana desacelerando, o que aumenta a chance de cortes de juros."),
    dict(id="us_pce", pais="US", nome="PCE núcleo (inflação que o Fed acompanha)", orgao="BEA", unidade="%", casas=2, freq="mensal",
         link="https://www.bea.gov/data/personal-consumption-expenditures-price-index-excluding-food-and-energy", cal=("bea", r"Personal Income and Outlays"),
         serie=lambda: var_pct(bea("DPCCRG", "M")[-16:]), extra=("12 meses", lambda: var_pct(bea("DPCCRG", "M")[-30:], 12)),
         o_que="Inflação dos gastos de consumo sem alimentos e energia. É a medida oficial da meta de 2% do Fed.",
         alta="PCE núcleo mais alto afasta a inflação da meta do Fed e tende a adiar cortes de juros.",
         baixa="PCE núcleo mais baixo aproxima a inflação da meta do Fed e abre espaço para cortes de juros."),
    dict(id="us_fed", pais="US", nome="Juros do Fed (decisão do FOMC)", orgao="Federal Reserve", unidade="% ao ano", casas=2, freq="reuniao",
         link="https://www.federalreserve.gov/monetarypolicy/openmarket.htm", cal=("fomc",), serie=lambda: fed_ou_fred(1),
         faixa=lambda: fed_ou_fred(0),
         o_que="Faixa da taxa básica de juros dos EUA, definida pelo Comitê de Mercado Aberto (FOMC) do Fed em oito reuniões por ano.",
         alta="Alta de juros nos EUA fortalece o dólar e tira dinheiro de bolsas e mercados emergentes.",
         baixa="Corte de juros nos EUA enfraquece o dólar e costuma favorecer bolsas e mercados emergentes, como o Brasil."),
    dict(id="us_ism_ind", pais="US", nome="ISM industrial (PMI)", orgao="ISM", unidade="pts", casas=1, freq="mensal",
         link="https://www.ismworld.org/supply-management-news-and-reports/reports/ism-pmi-reports/", cal=("ism", 1), serie=lambda: ism()["industria"],
         o_que="Índice de gerentes de compras da indústria americana. Acima de 50 indica expansão; abaixo de 50, contração.",
         alta="Índice maior indica indústria americana ganhando força.",
         baixa="Índice menor indica indústria americana perdendo força; abaixo de 50, em contração."),
    dict(id="us_ism_serv", pais="US", nome="ISM serviços (PMI)", orgao="ISM", unidade="pts", casas=1, freq="mensal",
         link="https://www.ismworld.org/supply-management-news-and-reports/reports/ism-pmi-reports/", cal=("ism", 3), serie=lambda: ism()["servicos"],
         o_que="Índice de gerentes de compras do setor de serviços americano. Acima de 50 indica expansão; abaixo de 50, contração.",
         alta="Índice maior indica serviços americanos ganhando força.",
         baixa="Índice menor indica serviços americanos perdendo força; abaixo de 50, em contração."),
    dict(id="us_michigan", pais="US", nome="Confiança do consumidor (Michigan)", orgao="Universidade de Michigan", unidade="pts", casas=1, freq="mensal",
         link="https://www.sca.isr.umich.edu/", cal=("michigan",), serie=lambda: michigan()[0],
         o_que="Índice de sentimento do consumidor americano da Universidade de Michigan. Sai uma leitura preliminar e uma final por mês.",
         alta="Confiança maior indica consumidor mais disposto a gastar.",
         baixa="Confiança menor indica consumidor mais cauteloso, o que pode reduzir o consumo nos meses seguintes."),
    dict(id="us_conf_cb", pais="US", nome="Confiança do consumidor (Conference Board)", orgao="Conference Board", unidade="pts", casas=1, freq="mensal",
         link="https://www.conference-board.org/topics/consumer-confidence", cal=("conference_board",), serie=conference_board,
         o_que="Índice de confiança do consumidor americano do Conference Board (base 1985 = 100).",
         alta="Confiança maior indica consumidor mais otimista com emprego e renda.",
         baixa="Confiança menor indica consumidor mais pessimista com emprego e renda."),
    # ---------------- China
    dict(id="cn_pib", pais="CN", nome="PIB (contra 1 ano antes)", orgao="NBS", unidade="%", casas=1, freq="trimestral",
         link="https://www.stats.gov.cn/english/PressRelease/", cal=("nbs", r"National Economic Performance", "tri"), serie=lambda: china_economia_mensal()["pib"],
         o_que="Crescimento da economia chinesa no trimestre contra o mesmo trimestre do ano anterior. O número costuma ficar perto da meta do governo.",
         alta="China crescendo mais ajuda a demanda por commodities (minério, petróleo, soja), importante para Vale, Petrobras e agronegócio.",
         baixa="China crescendo menos reduz a demanda por commodities, o que pesa sobre exportadoras brasileiras."),
    dict(id="cn_cpi", pais="CN", nome="CPI (inflação ao consumidor)", orgao="NBS", unidade="%", casas=1, freq="mensal", defasagem=1,
         link="https://www.stats.gov.cn/english/PressRelease/", cal=("nbs", r"Consumer Price Index"), serie=china_cpi,
         o_que="Variação dos preços ao consumidor na China contra o mesmo mês do ano anterior.",
         alta="Inflação maior na China indica demanda interna mais forte.",
         baixa="Inflação menor (ou deflação) indica demanda interna fraca na China e mais estímulo do governo."),
    dict(id="cn_ppi", pais="CN", nome="PPI (inflação ao produtor)", orgao="NBS", unidade="%", casas=1, freq="mensal", defasagem=1,
         link="https://www.stats.gov.cn/english/PressRelease/", cal=("nbs", r"Industrial Producer Price"), serie=china_ppi,
         o_que="Preços recebidos pela indústria chinesa contra o mesmo mês do ano anterior.",
         alta="Preços ao produtor maiores indicam indústria chinesa com mais demanda, bom para commodities.",
         baixa="Preços ao produtor menores indicam excesso de oferta na indústria chinesa e exportação de produtos mais baratos."),
    dict(id="cn_industria", pais="CN", nome="Produção industrial", orgao="NBS", unidade="%", casas=1, freq="mensal", defasagem=1,
         link="https://www.stats.gov.cn/english/PressRelease/", cal=("nbs", r"Industrial Production Operation"), serie=china_industria,
         o_que="Produção da indústria chinesa contra o mesmo mês do ano anterior.",
         alta="Indústria chinesa mais forte puxa a demanda por minério de ferro, aço e energia.",
         baixa="Indústria chinesa mais fraca reduz a demanda por minério de ferro, aço e energia."),
    dict(id="cn_varejo", pais="CN", nome="Vendas no varejo", orgao="NBS", unidade="%", casas=1, freq="mensal", defasagem=1,
         link="https://www.stats.gov.cn/english/PressRelease/", cal=("nbs", r"Total Retail Sales"), serie=china_varejo,
         o_que="Vendas do varejo na China contra o mesmo mês do ano anterior.",
         alta="Consumo chinês mais forte indica economia menos dependente de exportação e investimento.",
         baixa="Consumo chinês mais fraco aumenta a pressão por estímulos do governo."),
    dict(id="cn_investimento", pais="CN", nome="Investimento em ativos fixos (acumulado no ano)", orgao="NBS", unidade="%", casas=1, freq="mensal", defasagem=1,
         link="https://www.stats.gov.cn/english/PressRelease/", cal=("nbs", r"Investment in Fixed Assets"), serie=china_investimento,
         o_que="Investimento em obras, imóveis e máquinas na China no acumulado do ano, contra o mesmo período do ano anterior.",
         alta="Mais investimento puxa a demanda por aço e minério de ferro.",
         baixa="Menos investimento, em geral por causa do setor imobiliário, reduz a demanda por aço e minério de ferro."),
    dict(id="cn_desemprego", pais="CN", nome="Desemprego urbano", orgao="NBS", unidade="%", casas=1, freq="mensal", defasagem=1,
         link="https://www.stats.gov.cn/english/PressRelease/", cal=("nbs", r"National Economic Performance"), serie=lambda: china_economia_mensal()["desemprego"],
         o_que="Taxa de desemprego urbano pesquisada pelo NBS.",
         alta="Desemprego maior indica economia chinesa mais fraca.",
         baixa="Desemprego menor indica economia chinesa mais firme."),
    dict(id="cn_pmi_ind", pais="CN", nome="PMI oficial da indústria", orgao="NBS e CFLP", unidade="pts", casas=1, freq="mensal", defasagem=0,
         link="https://www.stats.gov.cn/english/PressRelease/", cal=("nbs", r"Purchasing Managers"), serie=lambda: china_pmi()[0],
         o_que="Índice de gerentes de compras da indústria chinesa. Acima de 50 indica expansão; abaixo de 50, contração.",
         alta="Índice maior indica indústria chinesa ganhando força, bom para commodities.",
         baixa="Índice menor indica indústria chinesa perdendo força; abaixo de 50, em contração."),
    dict(id="cn_pmi_serv", pais="CN", nome="PMI oficial de serviços e construção", orgao="NBS e CFLP", unidade="pts", casas=1, freq="mensal", defasagem=0,
         link="https://www.stats.gov.cn/english/PressRelease/", cal=("nbs", r"Purchasing Managers"), serie=lambda: china_pmi()[1],
         o_que="Índice de atividade fora da indústria (serviços e construção) na China. Acima de 50 indica expansão.",
         alta="Índice maior indica serviços e construção ganhando força na China.",
         baixa="Índice menor indica serviços e construção perdendo força na China."),
    dict(id="cn_lpr", pais="CN", nome="Juros de referência (LPR de 1 ano)", orgao="Banco Central da China", unidade="% ao ano", casas=2, freq="mensal", defasagem=0,
         link="https://www.pbc.gov.cn/en/3688229/3688335/3730276/3883798/index.html", cal=("lpr",), serie=lambda: china_lpr()["1a"],
         extra=("LPR de 5 anos", lambda: china_lpr()["5a"]),
         o_que="Taxa de referência para empréstimos na China, divulgada todo dia 20 (ou no dia útil seguinte). A de 5 anos baliza o crédito imobiliário.",
         alta="Alta dos juros na China encarece o crédito e desacelera a economia.",
         baixa="Corte dos juros na China é estímulo à economia, bom para a demanda por commodities."),
]


def var_abs(serie: list) -> list:
    m = dict((p, v) for p, v in serie)
    return [[p, round(v - m[soma_meses(p, -1)], 1)] for p, v in serie if soma_meses(p, -1) in m]


_MESES_EN = {m: i + 1 for i, m in enumerate(["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"])}


def fed_mudancas(lado: int = 1) -> list:
    """Tabela oficial de mudanças da meta dos Fed Funds (federalreserve.gov): [[data, limite]] (lado 1 = superior, 0 = inferior)."""
    h = get("https://www.federalreserve.gov/monetarypolicy/openmarket.htm").text
    out = []
    for bloco in re.split(r"<h4>", h)[1:]:
        ano = re.match(r"(\d{4})</h4>", bloco)
        if not ano:
            continue
        linhas = re.findall(r'scope="row">\s*([A-Z][a-z]+)\s+(\d{1,2})\s*</td>.*?<td[^>]*>[^<]*</td>\s*<td[^>]*>[^<]*</td>\s*<td[^>]*>\s*([\d.]+)\s*-\s*([\d.]+)', bloco, re.S)
        for mes_, dia, lo, hi in linhas:
            faixa = (lo, hi)
            if mes_ in _MESES_EN:
                out.append([f"{ano.group(1)}-{_MESES_EN[mes_]:02d}-{int(dia):02d}", float(faixa[lado])])
    out.sort(key=lambda r: r[0])
    if not out:
        raise RuntimeError("tabela do Fed sem linhas")
    return out[-14:]


def fed_ou_fred(lado: int) -> list:
    try:
        return fed_mudancas(lado)
    except Exception as e:
        AVISOS.append(f"Fed openmarket: {e}; usando FRED")
        return decisoes(fred("DFEDTARU" if lado else "DFEDTARL", "2024-01-01"))


def copom_decisoes() -> list:
    """Uma linha por reunião do Copom (inclusive as que mantiveram a taxa): [[data da reunião, meta Selic]]."""
    v = get("https://www.bcb.gov.br/api/servico/sitebcb/historicotaxasjuros").json()["conteudo"]
    out = sorted(([x["DataReuniaoCopom"][:10], float(x["MetaSelic"])] for x in v if x.get("MetaSelic") is not None), key=lambda r: r[0])
    return out[-14:]


def decisoes(serie_diaria: list) -> list:
    """Série diária de meta de juros -> lista de mudanças [[data, taxa]] (uma por decisão), mais a taxa vigente."""
    out = []
    for d, v in serie_diaria:
        if not out or out[-1][1] != v:
            out.append([d, v])
    return out


# ============================================================ datas de divulgação por indicador
def datas(ind: dict) -> list:
    """[(datetime em Brasília, periodo ou None, estimada)]"""
    c = ind["cal"]
    tipo = c[0]
    if tipo == "ibge":
        return [(d, None, False) for d in cal_ibge(c[1])]
    if tipo == "bcb":
        return [(d, None, False) for d in cal_bcb(c[1])]
    if tipo == "copom":
        return [(d, None, False) for d in cal_bcb("Reuniões do Copom", hora=(18, 30), segundo_dia=True)]
    if tipo == "fgv":
        return [(d, p, False) for d, p in cal_fgv(c[1])]
    if tipo == "bls":
        return [(d, p, False) for d, p in cal_bls(c[1])]
    if tipo == "bea":
        return [(d, p, False) for d, p in cal_bea(c[1])]
    if tipo == "census":
        return [(d, p, False) for d, p in cal_census(c[1])]
    if tipo == "fomc":
        return [(d, None, False) for d in cal_fomc()]
    if tipo == "nbs":
        return [(d, None, False) for d in cal_nbs(c[1])]
    if tipo == "ism":   # regra do ISM: indústria no 1º dia útil, serviços no 3º, às 10h de Nova York
        return [(ny(du[c[1] - 1], 10, 0), soma_meses(mes(du[0].year, du[0].month), -1), True)
                for du in regra_mensal(lambda a, m: dias_uteis_eua(a, m))]
    if tipo == "conference_board":   # última terça-feira do mês, 10h de Nova York
        return [(ny(d, 10, 0), mes(d.year, d.month), True) for d in regra_mensal(lambda a, m: ultimo_dia_semana(a, m, 1))]
    if tipo == "michigan":   # a universidade publica só a próxima data, na página inicial
        t = texto(get("https://www.sca.isr.umich.edu/").text)
        m = re.search(r"Next data release: \w+, (\w+) (\d{1,2}), (\d{4}) for (Preliminary|Final) (\w+) data at (\d{1,2})(?::(\d{2}))? ?(am|pm) ET", t)
        if not m:
            raise RuntimeError("Michigan: próxima data não encontrada")
        dia = dt.date(int(m.group(3)), MESES_EN[m.group(1)[:3].lower()], int(m.group(2)))
        h = int(m.group(6)) % 12 + (12 if m.group(8) == "pm" else 0)
        mm = MESES_EN[m.group(5)[:3].lower()]
        per = mes(dia.year - (1 if mm > dia.month else 0), mm)
        return [(ny(dia, h, int(m.group(7) or 0)), per, False, "final" if m.group(4) == "Final" else "preliminar")]
    if tipo == "semanal_claims":   # toda quinta-feira, 8h30 de Nova York
        hoje = AGORA.date()
        q = hoje - dt.timedelta(days=(hoje.weekday() - 3) % 7)
        return [(ny(q + dt.timedelta(days=7 * k), 8, 30), None, True) for k in range(-3, 5)]
    if tipo == "lpr":   # dia 20 (ou próximo dia útil), 9h de Pequim
        def d20(a, m):
            d = dt.date(a, m, 20)
            while d.weekday() >= 5:
                d += dt.timedelta(days=1)
            return d
        return [(dt.datetime(d.year, d.month, d.day, 9, 0, tzinfo=PEQUIM).astimezone(BR), mes(d.year, d.month), True)
                for d in regra_mensal(d20)]
    if tipo == "estimada_caged":   # Ministério do Trabalho divulga no fim do mês seguinte (data varia)
        return [(dt.datetime(d.year, d.month, d.day, 14, 30, tzinfo=BR), None, True) for d in regra_mensal(lambda a, m: ultimo_dia_semana(a, m, 3))]
    if tipo == "secex":   # cronograma oficial da Secex (arquivo); meses além dele: 4º dia útil, 15h (regra observada em 2026)
        d = json.loads(CAL_SECEX.read_text(encoding="utf-8"))
        out = [(dt.datetime.fromisoformat(x["data"]).replace(tzinfo=BR), x["periodo"], False) for x in d["mensal"]]
        ult = max(x[1] for x in out)

        def du4(a, m):
            dd, n = dt.date(a, m, 1), 0
            while True:
                if dd.weekday() < 5:
                    n += 1
                    if n == 4:
                        return dd
                dd += dt.timedelta(days=1)
        for dd in regra_mensal(du4):
            per = soma_meses(mes(dd.year, dd.month), -1)
            if per > ult:
                out.append((dt.datetime(dd.year, dd.month, dd.day, 15, 0, tzinfo=BR), per, True))
        return out
    return []


def periodo_da_divulgacao(ind: dict, d: dt.datetime, per: str | None) -> str | None:
    if per:
        return per
    if ind["freq"] == "mensal" and ind.get("defasagem") is not None:
        base = d.astimezone(PEQUIM if ind["pais"] == "CN" else BR)
        return soma_meses(mes(base.year, base.month), -ind["defasagem"])
    if ind["freq"] == "trimestral":
        base = d.astimezone(PEQUIM if ind["pais"] == "CN" else BR)
        q = (base.month - 1) // 3   # trimestre anterior ao da divulgação
        return tri(base.year - (q == 0), q if q else 4)
    return None


# ============================================================ montagem
def arred(serie: list, casas: int) -> list:
    """Arredonda como os órgãos publicam (meio para cima): 0,35 vira 0,4."""
    q = Decimal(1).scaleb(-casas)
    return [[p, float(Decimal(repr(v)).quantize(q, ROUND_HALF_UP))] for p, v in serie]


def montar(ind: dict, velho: dict | None, buscar: bool) -> dict:
    out = {k: ind[k] for k in ("id", "pais", "nome", "orgao", "unidade", "casas", "freq", "link", "o_que", "alta", "baixa")}
    out["periodo_movel"] = bool(ind.get("periodo_movel"))
    if velho and velho.get("casas") != ind["casas"]:
        buscar = True   # precisão mudou: busca de novo já nesta rodada
    mesma = (velho or {}).get("casas") == ind["casas"]   # mudou a precisão: descarta o guardado (só o dado novo, com as casas novas)
    serie = ((velho or {}).get("serie") or []) if mesma else []
    extra = (velho or {}).get("extra") if mesma else None
    faixa = (velho or {}).get("faixa")
    out["tentado_em"] = iso(AGORA) if buscar else (velho or {}).get("tentado_em")
    if buscar:
        try:
            s = ind["serie"]()
            if s:   # junta com a série guardada (fontes que mostram só os últimos meses vão acumulando); o dado novo prevalece
                m = {p_: v_ for p_, v_ in serie}
                m.update({p_: v_ for p_, v_ in s})
                serie = arred(sorted([[p_, v_] for p_, v_ in m.items()])[-14:], ind["casas"])
            if ind.get("extra"):
                nome, fn = ind["extra"]
                e = fn()
                if e:
                    extra = {"nome": nome, "serie": arred(e[-14:], ind["casas"])}
            if ind.get("faixa"):
                faixa = ind["faixa"]()[-14:]
            out["buscado_em"] = iso(AGORA)
        except Exception as e:
            AVISOS.append(f"{ind['id']}: {e}")
            out["erro"] = str(e)[:200]
            if not serie:   # fonte fora do ar: fica o dado guardado, mesmo com a precisão antiga
                serie = (velho or {}).get("serie") or []
                extra = extra or (velho or {}).get("extra")
                out["casas"] = (velho or {}).get("casas", ind["casas"])
            out["buscado_em"] = (velho or {}).get("buscado_em")
    else:
        out["buscado_em"] = (velho or {}).get("buscado_em")
        if (velho or {}).get("erro"):
            out["erro"] = velho["erro"]
    out["serie"] = serie
    if extra:
        out["extra"] = extra
    if faixa:
        out["faixa"] = faixa
    return out


def calendario(ind: dict, velho: dict | None, buscar_cal: bool) -> list:
    if not buscar_cal and velho and velho.get("divulgacoes"):
        return velho["divulgacoes"]
    try:
        ds = datas(ind)
    except Exception as e:
        AVISOS.append(f"calendário {ind['id']}: {e}")
        return (velho or {}).get("divulgacoes") or []
    ini, fim = AGORA - dt.timedelta(days=75), AGORA + dt.timedelta(days=100)
    out = {}
    for x in sorted(ds, key=lambda x: x[0]):
        d, per, est = x[:3]
        if ini <= d <= fim:
            r = {"data": iso(d), "periodo": periodo_da_divulgacao(ind, d, per), "estimada": est}
            if len(x) > 3 and x[3]:
                r["obs"] = x[3]
            out[(r["data"][:10], r["periodo"])] = r
    # divulgações que já passaram ficam guardadas (fontes que só mostram a próxima data, como a de Michigan)
    for r in (velho or {}).get("divulgacoes") or []:
        d = dt.datetime.fromisoformat(r["data"])
        chave = (r["data"][:10], r["periodo"])
        if ini <= d < AGORA and chave not in out and not any(k[1] == r["periodo"] and k[1] and r.get("obs") == v.get("obs") for k, v in out.items()):
            out[chave] = r
    return sorted(out.values(), key=lambda r: r["data"])


def pendente(ind_out: dict) -> bool:
    """Divulgação já passou (até 3 dias atrás) e o período ainda não está na série: buscar de novo."""
    pers = {p for p, _ in ind_out.get("serie") or []}
    for dv in ind_out.get("divulgacoes") or []:
        d = dt.datetime.fromisoformat(dv["data"])
        if AGORA - dt.timedelta(days=3) <= d <= AGORA + dt.timedelta(minutes=2):
            if ind_out["freq"] in ("reuniao", "semanal"):
                ult = max(pers) if pers else ""
                if ult < d.date().isoformat() and ind_out["freq"] == "semanal":
                    return True
                if ind_out["freq"] == "reuniao" and (ind_out.get("buscado_em") or "") < dv["data"]:
                    return True
            elif dv.get("periodo") and dv["periodo"] not in pers:
                return True
    return False


def focus_ipca_mensal() -> dict:
    """Mediana do Focus para o IPCA dos próximos meses (expectativa oficial do mercado para o dado do mês)."""
    url = ("https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativaMercadoMensais"
           "?$top=60&$format=json&$orderby=Data%20desc&$filter=Indicador%20eq%20'IPCA'%20and%20baseCalculo%20eq%200&$select=Data,DataReferencia,Mediana")
    v = get(url).json()["value"]
    if not v:
        return {}
    d0 = v[0]["Data"]
    return {"data": d0, "meses": {f"{x['DataReferencia'][3:]}-{x['DataReferencia'][:2]}": x["Mediana"] for x in v if x["Data"] == d0}}


def rodar(caminho: Path, tudo: bool):
    velho = {}
    if caminho.exists():
        try:
            velho = json.loads(caminho.read_text(encoding="utf-8"))
        except Exception:
            velho = {}
    vmap = {i["id"]: i for i in velho.get("indicadores", [])}
    ult_tudo = velho.get("busca_completa_em")
    tudo = tudo or not ult_tudo or AGORA - dt.datetime.fromisoformat(ult_tudo) > dt.timedelta(hours=6)
    saida = []
    buscados = 0
    for ind in IND:
        t0 = time.time()
        v = vmap.get(ind["id"])
        cal = calendario(ind, v, tudo)
        base = dict(v or {}, divulgacoes=cal, freq=ind["freq"])
        falhou = bool(v and v.get("erro") and AGORA - dt.datetime.fromisoformat(v.get("tentado_em") or "2000-01-01T00:00-03:00") > dt.timedelta(hours=1))
        buscar = tudo or not v or falhou or pendente(base)
        o = montar(ind, v, buscar)
        buscados += buscar
        o["divulgacoes"] = cal
        saida.append(o)
        if "-v" in sys.argv:
            print(f"  {ind['pais']} {ind['id']}: {time.time() - t0:.1f}s, {len(o['serie'])} pontos, {len(cal)} datas", flush=True)
    res = {"atualizado_em": iso(AGORA), "busca_completa_em": iso(AGORA) if tudo else ult_tudo, "indicadores": saida,
           "fonte": "Órgãos oficiais de cada país (IBGE, Banco Central, FGV, BLS, BEA, Census, Fed, NBS e Banco Central da China) e os publicadores dos índices privados (ISM, Universidade de Michigan, Conference Board)."}
    try:
        f = focus_ipca_mensal() if tudo or not velho.get("focus_ipca_mensal") else velho["focus_ipca_mensal"]
        antigos = (velho.get("focus_ipca_mensal") or {}).get("meses") or {}
        if f and antigos:   # o Focus tira o mês que já saiu: fica guardada a última mediana antes da divulgação
            corte = soma_meses(mes(AGORA.year, AGORA.month), -14)
            f["meses"] = dict(sorted(({k: v for k, v in antigos.items() if k >= corte} | f["meses"]).items()))
        res["focus_ipca_mensal"] = f
    except Exception as e:
        AVISOS.append(f"Focus mensal: {e}")
        if velho.get("focus_ipca_mensal"):
            res["focus_ipca_mensal"] = velho["focus_ipca_mensal"]
    res["avisos"] = AVISOS[:40]
    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_text(json.dumps(res, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"agenda: {len(saida)} indicadores, {buscados} buscados{' (busca completa)' if tudo else ''}; avisos: {len(AVISOS)}")
    for a in AVISOS:
        print("  ", a)


# ============================================================ expectativas (Focus)
def expectativas(caminho: Path):
    """Histórico diário das medianas do Focus por ano de referência (ano atual e os dois seguintes), últimos 2 anos."""
    ini = (AGORA - dt.timedelta(days=730)).date().isoformat()
    anos = [AGORA.year + k for k in range(3)]
    out = {"atualizado_em": iso(AGORA), "fonte": "Boletim Focus do Banco Central (mediana das projeções do mercado)", "indicadores": {}}
    for ind, nome in (("IPCA", "IPCA"), ("Selic", "Selic"), ("PIB Total", "PIB"), ("Câmbio", "Câmbio")):
        filtro = (f"Indicador eq '{ind}' and baseCalculo eq 0 and Data ge '{ini}' and ("
                  + " or ".join(f"DataReferencia eq '{a}'" for a in anos) + ")")
        url = ("https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais?$format=json&$top=10000"
               "&$select=Data,DataReferencia,Mediana&$orderby=Data%20asc&$filter=" + requests.utils.quote(filtro))
        try:
            v = get(url, timeout=120).json()["value"]
        except Exception as e:
            print(f"  Focus {ind}: {e}")
            continue
        series = {}
        for x in v:
            series.setdefault(x["DataReferencia"], []).append([x["Data"], round(x["Mediana"], 4)])
        out["indicadores"][nome] = series
    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("expectativas:", {k: {a: len(s) for a, s in v.items()} for k, v in out["indicadores"].items()})


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if "--expectativas" in sys.argv:
        expectativas(Path(args[0]) if args else RAIZ / "data" / "agenda" / "expectativas.json")
    else:
        rodar(Path(args[0]) if args else RAIZ / "data" / "agenda" / "agenda.json", "--tudo" in sys.argv)
