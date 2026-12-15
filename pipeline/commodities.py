"""Aba Commodities: cotação, variações e série de 1 ano de petróleo, metais e agro.

Fontes:
  Yahoo Finance (contratos futuros mais próximos): Brent e WTI (Nymex/ICE), ouro e prata (Comex), platina e paládio (Nymex), cobre (Comex),
    aço laminado a quente (Comex, tonelada curta) e minério de ferro (SGX, via Comex TIO).
  LME (London Metal Exchange), preço oficial à vista "cash settlement", publicado pela Westmetall: alumínio,
    níquel e zinco (o Yahoo não tem a LME). O alumínio é conferido com o contrato da Comex.
  B3, Boletim Diário (tabela EconomicIndicators): boi gordo (indicador de fechamento, R$/@) e milho (R$/60 kg).
    O boletim só guarda os últimos 21 dias: a série é acumulada dia a dia em data/mercado/commodities_b3.json.
Grava data/mercado/commodities.json. Preço ao vivo dos itens do Yahoo: pipeline/mercado.py (faixa).
Uso: python pipeline/commodities.py
"""
import datetime as dt
import json
import re
import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sources as S  # noqa: E402

RAIZ = Path(__file__).resolve().parents[1]
SAIDA = RAIZ / "data" / "mercado" / "commodities.json"
ACUM_B3 = RAIZ / "data" / "mercado" / "commodities_b3.json"
ACUM_AGRO = RAIZ / "data" / "mercado" / "commodities_agro.json"
ACUM_SHFE = RAIZ / "data" / "mercado" / "commodities_shfe.json"
NA = "https://www.noticiasagricolas.com.br/cotacoes/"
HOJE = dt.date.today()

ITENS = [
    # id, nome, grupo, fonte, código, unidade, praça, explicação curta
    ("brent", "Petróleo Brent", "Energia", "yahoo", "BZ=F", "US$ por barril", "Londres (ICE)", "Referência internacional do petróleo; base do preço da Petrobras."),
    ("wti", "Petróleo WTI", "Energia", "yahoo", "CL=F", "US$ por barril", "Nova York (Nymex)", "Referência do petróleo nos Estados Unidos."),
    ("ouro", "Ouro", "Metais preciosos", "yahoo", "GC=F", "US$ por onça troy", "Nova York (Comex)", "Reserva de valor; sobe em momentos de incerteza."),
    ("prata", "Prata", "Metais preciosos", "yahoo", "SI=F", "US$ por onça troy", "Nova York (Comex)", "Metal precioso e industrial (painéis solares, eletrônicos)."),
    ("platina", "Platina", "Metais preciosos", "yahoo", "PL=F", "US$ por onça troy", "Nova York (Nymex)", "Metal precioso usado em catalisadores de veículos, joias e na indústria."),
    ("paladio", "Paládio", "Metais preciosos", "yahoo", "PA=F", "US$ por onça troy", "Nova York (Nymex)", "Metal precioso usado sobretudo em catalisadores de carros a gasolina; Rússia e África do Sul são os maiores produtores."),
    ("cobre", "Cobre", "Metais industriais", "yahoo", "HG=F", "US$ por libra-peso", "Nova York (Comex)", "Termômetro da atividade industrial e da eletrificação."),
    ("aluminio", "Alumínio", "Metais industriais", "lme", "LME_Al_cash", "US$ por tonelada", "Londres (LME)", "Usado em embalagens, construção e veículos."),
    ("niquel", "Níquel", "Metais industriais", "lme", "LME_Ni_cash", "US$ por tonelada", "Londres (LME)", "Usado em aço inox e baterias."),
    ("zinco", "Zinco", "Metais industriais", "lme", "LME_Zn_cash", "US$ por tonelada", "Londres (LME)", "Usado para galvanizar aço."),
    ("aco", "Aço (EUA)", "Metais industriais", "yahoo", "HRC=F", "US$ por tonelada curta", "Nova York (Comex)", "Bobina laminada a quente no mercado americano."),
    ("minerio", "Minério de ferro", "Metais industriais", "yahoo", "TIO=F", "US$ por tonelada", "Singapura (via Comex)", "Matéria-prima do aço; base do resultado da Vale."),
    ("celulose", "Celulose", "Florestal", "shfe", "sp", "US$ por tonelada", "Xangai (SHFE), convertida do yuan", "Celulose de fibra longa branqueada negociada na bolsa de Xangai; a China é o maior comprador e o preço é referência para Suzano e Klabin, que vendem sobretudo fibra curta (eucalipto)."),
    ("pvc", "PVC", "Químicos", "china", "114.vm|V0", "US$ por tonelada", "Dalian (DCE), convertido do yuan", "Resina de PVC (policloreto de vinila), usada em tubos, conexões, fios e perfis da construção civil. A China é o maior produtor e consumidor, e o contrato de Dalian é a referência de preço do produto na Ásia; serve de termômetro para a Unipar e a Braskem. O cloro, matéria-prima do PVC, não tem cotação pública em bolsa."),
    ("soda", "Soda cáustica", "Químicos", "china", "115.SHM|SH0", "US$ por tonelada", "Zhengzhou (ZCE), convertida do yuan", "Soda cáustica líquida (32%), produzida junto com o cloro na eletrólise do sal. Usada na celulose, no alumínio e em químicos; referência para a Unipar. Contrato de Zhengzhou, convertido em dólar."),
    ("boi", "Boi gordo", "Agro", "cepea", "boi-gordo/boi-gordo-indicador-esalq-bmf|RTBGI", "R$ por arroba", "São Paulo (indicador CEPEA/B3)", "Preço da arroba do boi pronto para abate em São Paulo."),
    ("milho", "Milho", "Agro", "cepea", "milho/indicador-cepea-esalq-milho|RTCNI", "R$ por saca de 60 kg", "Campinas, SP (indicador CEPEA/B3)", "Preço do milho em Campinas (SP)."),
    ("soja", "Soja", "Agro", "cepea", "soja/soja-indicador-cepea-esalq-porto-paranagua|", "R$ por saca de 60 kg", "Porto de Paranaguá, PR (indicador CEPEA)", "Preço da soja para exportação no porto de Paranaguá; referência do agro brasileiro."),
]


def lme(campo: str) -> pd.Series:
    """Série diária do preço oficial da LME (Westmetall), deste ano e do anterior."""
    pontos = {}
    for ano in (HOJE.year - 1, HOJE.year):
        url = f"https://www.westmetall.com/en/markdaten.php?action=table&field={campo}&year={ano}"
        h = S.get(url, headers={"User-Agent": "Mozilla/5.0"}).text
        for linha in re.findall(r"<tr[^>]*>(.*?)</tr>", h, re.S):
            tds = [re.sub(r"<[^>]+>", "", c).strip() for c in re.findall(r"<td[^>]*>(.*?)</td>", linha, re.S)]
            if len(tds) < 2:
                continue
            try:
                d = dt.datetime.strptime(tds[0].replace(".", ""), "%d %B %Y").date()
                v = float(tds[1].replace(",", ""))
            except ValueError:
                continue
            pontos[pd.Timestamp(d)] = v
    return pd.Series(pontos, dtype=float).sort_index()


def shfe(produto: str) -> pd.Series:
    """Fechamento diário (yuan/t) do vencimento com mais contratos em aberto na SHFE. Cache em data/mercado/commodities_shfe.json;
    na primeira vez busca dia útil a dia útil desde pouco mais de 1 ano atrás. Dias sem pregão ficam anotados."""
    import time
    from concurrent.futures import ThreadPoolExecutor
    acum = json.loads(ACUM_SHFE.read_text(encoding="utf-8")) if ACUM_SHFE.exists() else {}
    serie = acum.setdefault(produto, {})
    sem = set(acum.setdefault("_sem_pregao", []))
    alvo = dt.date(HOJE.year - 1, HOJE.month, 1) - dt.timedelta(days=40)
    faltam, d = [], alvo
    while d <= HOJE:
        if d.weekday() < 5 and d.isoformat() not in serie and (d.isoformat() not in sem or (HOJE - d).days < 4):
            faltam.append(d)
        d += dt.timedelta(days=1)

    def busca(dia):
        url = f"https://www.shfe.com.cn/data/tradedata/future/dailydata/kx{dia:%Y%m%d}.dat"
        for _ in range(3):
            try:
                time.sleep(0.2)
                return dia, S.get(url, tentativas=1, timeout=30, headers={"User-Agent": "Mozilla/5.0"}).json()
            except Exception as e:
                if "HTTP 404" in str(e):
                    return dia, {}
                time.sleep(2)
        return dia, None
    with ThreadPoolExecutor(4) as ex:
        for dia, j in ex.map(busca, faltam):
            if j is None:
                continue
            cs = [x for x in j.get("o_curinstrument", []) if x.get("PRODUCTID") == produto + "_f"
                  and str(x.get("DELIVERYMONTH", "")).isdigit() and (x.get("CLOSEPRICE") or x.get("SETTLEMENTPRICE"))]
            if not cs:
                sem.add(dia.isoformat())
                continue
            x = max(cs, key=lambda c: c.get("OPENINTEREST") or 0)
            serie[dia.isoformat()] = {"v": float(x.get("CLOSEPRICE") or x.get("SETTLEMENTPRICE")), "c": x["DELIVERYMONTH"]}
            sem.discard(dia.isoformat())
    acum[produto] = dict(sorted(serie.items()))
    acum["_sem_pregao"] = sorted(sem)
    ACUM_SHFE.parent.mkdir(parents=True, exist_ok=True)
    ACUM_SHFE.write_text(json.dumps(acum), encoding="utf-8")
    print(f"SHFE {produto}: {len(faltam)} datas buscadas, série com {len(serie)} dias")
    return pd.Series({pd.Timestamp(k): v["v"] for k, v in acum[produto].items()}, dtype=float).sort_index()


def eastmoney(secid: str) -> pd.Series:
    """Fechamento diário (yuan/t) do contrato principal contínuo na Eastmoney. Descarta a barra do pregão noturno
    já rotulada com o próximo dia útil (data futura)."""
    j = S.get(f"https://push2his.eastmoney.com/api/qt/stock/kline/get?secid={secid}&fields1=f1,f2,f3&fields2=f51,f53&klt=101&fqt=0&end=20500101&lmt=800",
              headers={"User-Agent": "Mozilla/5.0"}).json()
    pts = {}
    for k in (j.get("data") or {}).get("klines") or []:
        d, c = k.split(",")[:2]
        if dt.date.fromisoformat(d) <= HOJE:
            pts[pd.Timestamp(d)] = float(c)
    return pd.Series(pts, dtype=float).sort_index()


def sina_diario(simbolo: str) -> pd.Series:
    """Fechamento diário do contrato contínuo na Sina Finance (conferência)."""
    t = S.get(f"https://stock2.finance.sina.com.cn/futures/api/jsonp.php/var%20_x=/InnerFuturesNewService.getDailyKLine?symbol={simbolo}",
              headers={"Referer": "https://finance.sina.com.cn", "User-Agent": "Mozilla/5.0"}).text
    dados = json.loads(t[t.index("(") + 1:t.rindex(")")])
    return pd.Series({pd.Timestamp(x["d"]): float(x["c"]) for x in dados}, dtype=float).sort_index()


def sina_ultimo(simbolo: str):
    """Último preço do contrato contínuo na Sina Finance (para conferência)."""
    r = S.get(f"https://hq.sinajs.cn/list=nf_{simbolo}", headers={"Referer": "https://finance.sina.com.cn", "User-Agent": "Mozilla/5.0"})
    campos = r.text.split('"')[1].split(",")
    return float(campos[8]) if len(campos) > 8 and campos[8] else None


def b3_indicadores(dias: int = 21) -> dict:
    """Acumula os indicadores de commodities do Boletim Diário da B3 (últimos `dias` pregões disponíveis)."""
    import requests
    acum = json.loads(ACUM_B3.read_text(encoding="utf-8")) if ACUM_B3.exists() else {}
    d = HOJE
    for _ in range(dias + 12):
        d -= dt.timedelta(days=1)
        if d.weekday() >= 5 or any(d.isoformat() in (acum.get(k) or {}) for k in ("RTBGI",)):
            continue
        corpo = {"Name": "EconomicIndicators", "Date": d.isoformat(), "FinalDate": d.isoformat(), "ClientId": "", "Filters": {}}
        try:
            j = requests.post(f"{S.B3_BDI}/table/export", json=corpo, timeout=90, headers={"Accept": "application/json"}).json()
        except Exception as e:
            print(f"B3 indicadores {d}: {e}")
            continue
        cols = [c["name"] for c in j.get("columns", [])]
        if "IndcSymb" not in cols:
            continue
        i_s, i_v = cols.index("IndcSymb"), cols.index("IndxVal")
        for row in j.get("values", []):
            if row[i_s] in ("RTBGI", "RTCNI") and row[i_v]:
                acum.setdefault(row[i_s], {})[d.isoformat()] = float(row[i_v])
    ACUM_B3.parent.mkdir(parents=True, exist_ok=True)
    ACUM_B3.write_text(json.dumps({k: dict(sorted(v.items())) for k, v in acum.items()}), encoding="utf-8")
    return acum


def _num(t: str) -> float:
    return float(t.replace(".", "").replace(",", "."))


def na_pagina(slug: str, data: dt.date | None = None) -> dict:
    """Indicador CEPEA publicado pelo Notícias Agrícolas: a página de uma data traz cerca de 10 dias até ela."""
    url = NA + slug + (f"/{data.isoformat()}" if data else "")
    h = S.get(url, headers={"User-Agent": "Mozilla/5.0"}).text
    pontos = {}
    for tab in re.findall(r"<table.*?</table>", h, re.S):
        txt = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", tab))
        m = re.search(r"^ ?Data .*?(\d{2}/\d{2}/\d{4}) ([\d.]+,\d+) ", txt)
        if m:
            pontos[dt.datetime.strptime(m.group(1), "%d/%m/%Y").date().isoformat()] = _num(m.group(2))
    return pontos


def agro(slug: str) -> dict:
    """Série diária do indicador CEPEA (cache em data/mercado/commodities_agro.json). A página de uma data traz
    só aquele dia: na primeira vez busca dia útil a dia útil desde pouco mais de 1 ano atrás; depois, a página
    principal (últimos ~10 dias) e só as datas que faltarem. Dias sem cotação (feriados) ficam anotados."""
    import time
    from concurrent.futures import ThreadPoolExecutor
    acum = json.loads(ACUM_AGRO.read_text(encoding="utf-8")) if ACUM_AGRO.exists() else {}
    serie = acum.setdefault(slug, {})
    sem = set(acum.setdefault("_sem_cotacao", {}).setdefault(slug, []))
    serie.update(na_pagina(slug))
    alvo = dt.date(HOJE.year - 1, HOJE.month, 1) - dt.timedelta(days=40)   # 12 meses + início do ano com folga
    faltam, d = [], alvo
    while d < HOJE:
        if d.weekday() < 5 and d.isoformat() not in serie and d.isoformat() not in sem and (HOJE - d).days > 3:
            faltam.append(d)
        d += dt.timedelta(days=1)

    def busca(dia):
        for _ in range(3):
            try:
                time.sleep(0.2)
                return dia, na_pagina(slug, dia)
            except Exception:
                time.sleep(2)
        return dia, None
    with ThreadPoolExecutor(4) as ex:
        for dia, r in ex.map(busca, faltam):
            if r is None:
                continue
            if dia.isoformat() in r:
                serie[dia.isoformat()] = r[dia.isoformat()]
            else:
                sem.add(dia.isoformat())
    acum[slug] = dict(sorted(serie.items()))
    acum["_sem_cotacao"][slug] = sorted(sem)
    ACUM_AGRO.parent.mkdir(parents=True, exist_ok=True)
    ACUM_AGRO.write_text(json.dumps(acum), encoding="utf-8")
    print(f"{slug}: {len(faltam)} datas buscadas, série com {len(serie)} dias")
    return acum[slug]


def variacoes(s: pd.Series) -> dict:
    s = s.dropna()
    if s.empty:
        return {}
    ult, d = float(s.iloc[-1]), s.index[-1]

    def em(dias=None, data=None):
        alvo = data if data is not None else d - pd.Timedelta(days=dias)
        x = s[s.index <= alvo]
        return float(ult / x.iloc[-1] - 1) if len(x) and x.iloc[-1] else None
    return {"preco": ult, "data": d.strftime("%Y-%m-%d"),
            "var_dia": float(ult / s.iloc[-2] - 1) if len(s) > 1 and s.iloc[-2] else None,
            "var_sem": em(7), "var_mes": em(30), "var_12m": em(365), "var_ano": em(data=pd.Timestamp(d.year - 1, 12, 31))}


def main():
    yahoo = [c for _, _, _, f, c, *_ in ITENS if f == "yahoo"]
    px = S.precos_yf(yahoo, anos=2)
    b3 = b3_indicadores()
    out = []
    for id_, nome, grupo, fonte, cod, unidade, praca, expl in ITENS:
        conf = None
        try:
            if fonte == "yahoo":
                df = px.get(cod)
                s = df["Close"].dropna() if df is not None else pd.Series(dtype=float)
                s.index = pd.to_datetime(s.index).tz_localize(None) if getattr(s.index, "tz", None) else pd.to_datetime(s.index)
                nome_fonte = "Yahoo Finance (contrato futuro mais próximo)"
            elif fonte == "shfe":
                cny = shfe(cod)
                fx = S.precos_yf(["CNY=X"], anos=2).get("CNY=X")
                fxs = fx["Close"].dropna()
                fxs.index = pd.to_datetime(fxs.index).tz_localize(None) if getattr(fxs.index, "tz", None) else pd.to_datetime(fxs.index)
                fxs.index = fxs.index.normalize()
                s = (cny / fxs.reindex(cny.index, method="ffill")).dropna()
                nome_fonte = "SHFE (Bolsa de Futuros de Xangai), vencimento mais negociado, convertido pelo câmbio do yuan (Yahoo)"
                try:
                    sv = sina_ultimo(cod.upper() + "0")
                    if sv:
                        dif = float(cny.iloc[-1]) / sv - 1
                        mil = lambda v: f"{v:,.0f}".replace(",", ".")
                        conf = f"último fechamento da SHFE de {mil(cny.iloc[-1])} yuan/t; Sina Finance mostra {mil(sv)} (" + f"{dif:+.1%}".replace(".", ",") + ")"
                        if abs(dif) > 0.03:
                            print(f"ATENÇÃO {nome}: SHFE e Sina diferem {dif:+.1%}")
                except Exception as e:
                    print(f"conferência {nome}: {e}")
            elif fonte == "china":
                secid, sina = cod.split("|")
                cny = eastmoney(secid)
                fx = S.precos_yf(["CNY=X"], anos=4).get("CNY=X")
                fxs = fx["Close"].dropna()
                fxs.index = pd.to_datetime(fxs.index).tz_localize(None) if getattr(fxs.index, "tz", None) else pd.to_datetime(fxs.index)
                fxs.index = fxs.index.normalize()
                s = (cny / fxs.reindex(cny.index, method="ffill")).dropna()
                nome_fonte = "Bolsa chinesa (contrato principal contínuo, Eastmoney), convertido pelo câmbio do yuan (Yahoo)"
                try:
                    sv = sina_diario(sina)
                    comuns = [d for d in cny.index[-20:] if d in sv.index]
                    if comuns:
                        dif = max(abs(cny[d] / sv[d] - 1) for d in comuns)
                        conf = f"igual à Sina Finance em {len(comuns)} pregões (diferença máxima {dif:.1%}; troca de vencimento principal pode causar pequena diferença)".replace(".", ",")
                        if dif > 0.03:
                            print(f"ATENÇÃO {nome}: Eastmoney e Sina diferem até {dif:.1%}")
                except Exception as e:
                    print(f"conferência {nome}: {e}")
            elif fonte == "lme":
                s = lme(cod)
                nome_fonte = "LME, preço oficial à vista (Westmetall)"
            else:
                slug, cod_b3 = cod.split("|")
                s = pd.Series({pd.Timestamp(k): v for k, v in agro(slug).items()}, dtype=float).sort_index()
                nome_fonte = "Indicador CEPEA/Esalq publicado diariamente pelo Notícias Agrícolas"
                conf = None
                if cod_b3:   # conferência com o Boletim Diário da B3 nos dias em comum
                    b3s = b3.get(cod_b3) or {}
                    comuns = [k for k in b3s if pd.Timestamp(k) in s.index]
                    if comuns:
                        dif = max(abs(s[pd.Timestamp(k)] / b3s[k] - 1) for k in comuns)
                        conf = f"igual ao Boletim Diário da B3 em {len(comuns)} pregões (diferença máxima {dif:.2%})".replace(".", ",")
                        if dif > 0.01:
                            print(f"ATENÇÃO {nome}: CEPEA e B3 diferem até {dif:.1%}")
        except Exception as e:
            print(f"{nome}: {e}")
            continue
        if s.empty:
            print(f"{nome}: sem dados")
            continue
        um_ano = s[s.index >= s.index[-1] - pd.Timedelta(days=366)]
        extra = {"conferencia": conf} if fonte in ("cepea", "shfe", "china") and conf else {}
        out.append({**extra, "id": id_, "nome": nome, "grupo": grupo, "unidade": unidade, "praca": praca, "explicacao": expl,
                    "fonte": nome_fonte, "codigo": cod, "ao_vivo": id_ if fonte == "yahoo" else None,
                    "historico_desde": s.index[0].strftime("%Y-%m-%d"),
                    **variacoes(s), "serie": [[d.strftime("%Y-%m-%d"), round(float(v), 4)] for d, v in um_ano.items()]})
    # conferência: alumínio da LME contra o contrato da Comex (mesma unidade, US$/t)
    try:
        al = next(x for x in out if x["id"] == "aluminio")
        comex = S.precos_yf(["ALI=F"], anos=1).get("ALI=F")
        if comex is not None and not comex.empty:
            dif = al["preco"] / float(comex["Close"].dropna().iloc[-1]) - 1
            al["conferencia"] = f"Comex (ALI=F) difere {dif:+.1%}"
            if abs(dif) > 0.1:
                print(f"ATENÇÃO alumínio: LME e Comex diferem {dif:+.1%}")
    except StopIteration:
        pass
    # conferência: soja CEPEA (Paranaguá, R$) contra a soja de Chicago convertida em reais, na variação de 12 meses
    try:
        sj = next(x for x in out if x["id"] == "soja")
        z = S.precos_yf(["ZS=F", "BRL=X"], anos=2)
        cb = (z["ZS=F"]["Close"] * z["BRL=X"]["Close"]).dropna()
        cb.index = pd.to_datetime(cb.index).tz_localize(None) if getattr(cb.index, "tz", None) else pd.to_datetime(cb.index)
        v12 = variacoes(cb).get("var_12m")
        if v12 is not None and sj.get("var_12m") is not None:
            sj["conferencia"] = f"soja de Chicago (CBOT) em reais variou {v12:+.1%} em 12 meses, contra {sj["var_12m"]:+.1%} do CEPEA".replace(".", ",")
            if abs(v12 - sj["var_12m"]) > 0.15:
                print(f"ATENÇÃO soja: CEPEA e Chicago em reais divergem em 12 meses ({sj['var_12m']:+.1%} x {v12:+.1%})")
    except Exception as e:
        print(f"conferência da soja: {e}")
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps({"atualizado_em": dt.datetime.now().isoformat(timespec="seconds"), "itens": out},
                                ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"commodities: {len(out)} itens gravados")


if __name__ == "__main__":
    main()
