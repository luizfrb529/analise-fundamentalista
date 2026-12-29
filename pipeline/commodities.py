"""Aba Commodities: cotação, variações e série de 1 ano de petróleo, metais e agro.

Fontes:
  Yahoo Finance (contratos futuros mais próximos): Brent e WTI (Nymex/ICE), ouro e prata (Comex), platina e paládio (Nymex), cobre (Comex),
    aço laminado a quente (Comex, tonelada curta) e minério de ferro (SGX, via Comex TIO).
  LME (London Metal Exchange), preço oficial à vista "cash settlement", publicado pela Westmetall: alumínio,
    níquel e zinco (o Yahoo não tem a LME). O alumínio é conferido com o contrato da Comex.
  B3, Boletim Diário (tabela EconomicIndicators): boi gordo (R$/@) e milho (R$/60 kg), os indicadores CEPEA/B3.
    O boletim só guarda os últimos 21 dias: a série é acumulada dia a dia em data/mercado/commodities_b3.json.
    Os dias anteriores vêm de data/mercado/commodities_agro.json, histórico congelado em 14/12/2026: o Notícias
    Agrícolas e o CEPEA passaram a bloquear robôs (HTTP 403), e bloqueio não se contorna.
  Soja: contrato de Chicago (Yahoo) convertido em R$/60 kg, conferido com o ajuste que a B3 publica para o futuro SJC.
Item que falhar numa rodada NÃO some: fica a última cotação publicada, com a data dela. `--conferir` termina com erro
quando falta item ou a cotação parou no tempo (último passo do robô diário, para o GitHub avisar).
Grava data/mercado/commodities.json. Preço ao vivo dos itens do Yahoo: pipeline/mercado.py (faixa).
Uso: python pipeline/commodities.py [--conferir]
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
HOJE = dt.date.today()
MAX_DIAS_PARADO = 10   # dias corridos sem cotação nova até o robô acusar (cobre feriados emendados)
BUSHEL_SOJA_KG = 27.2155422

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
    ("boi", "Boi gordo", "Agro", "b3", "boi-gordo/boi-gordo-indicador-esalq-bmf|RTBGI", "R$ por arroba", "São Paulo (indicador CEPEA/B3)", "Preço da arroba do boi pronto para abate em São Paulo."),
    ("milho", "Milho", "Agro", "b3", "milho/indicador-cepea-esalq-milho|RTCNI", "R$ por saca de 60 kg", "Campinas, SP (indicador CEPEA/B3)", "Preço do milho em Campinas (SP)."),
    ("soja", "Soja", "Agro", "cbot", "ZS=F", "R$ por saca de 60 kg", "Chicago (CBOT), convertida do dólar", "Preço internacional da soja na bolsa de Chicago, convertido para reais por saca. É a referência para a soja brasileira; o preço nos portos do Brasil varia em torno dele, conforme o prêmio de exportação."),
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


def ajustes_soja(valores: dict, dia: dt.date) -> list:
    """Ajuste (centavos de US$/bushel) dos dois vencimentos mais próximos da soja de Chicago no boletim da B3 ("YKF7 - Ajuste")."""
    meses = {"F": 1, "H": 3, "K": 5, "N": 7, "Q": 8, "U": 9, "X": 11}
    venc = []
    for simb, v in valores.items():
        m = re.fullmatch(r"YK([FHKNQUX])(\d) - Ajuste", str(simb))
        if m:
            ano = dia.year + (int(m.group(2)) - dia.year) % 10
            if (ano, meses[m.group(1)]) >= (dia.year, dia.month):
                venc.append((ano, meses[m.group(1)], float(v)))
    return [v for *_, v in sorted(venc)[:2]]


def b3_indicadores(dias: int = 21) -> dict:
    """Acumula os indicadores de commodities do Boletim Diário da B3 (últimos `dias` pregões disponíveis)."""
    import requests
    acum = json.loads(ACUM_B3.read_text(encoding="utf-8")) if ACUM_B3.exists() else {}
    d = HOJE
    for _ in range(dias + 12):
        d -= dt.timedelta(days=1)
        tem_soja = d.isoformat() in (acum.get("SOJA_CBOT") or {}) or (HOJE - d).days > 7
        if d.weekday() >= 5 or (d.isoformat() in (acum.get("RTBGI") or {}) and tem_soja):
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
        soja = ajustes_soja({row[i_s]: row[i_v] for row in j.get("values", []) if row[i_v]}, d)
        if soja:
            acum.setdefault("SOJA_CBOT", {})[d.isoformat()] = soja
    ACUM_B3.parent.mkdir(parents=True, exist_ok=True)
    ACUM_B3.write_text(json.dumps({k: dict(sorted(v.items())) for k, v in acum.items()}), encoding="utf-8")
    return acum


def serie_b3(slug: str, cod_b3: str, b3: dict) -> pd.Series:
    """Indicador CEPEA/B3: histórico congelado até 14/12/2026 e, por cima, o Boletim Diário da B3."""
    antigo = json.loads(ACUM_AGRO.read_text(encoding="utf-8")).get(slug, {}) if ACUM_AGRO.exists() else {}
    return pd.Series({pd.Timestamp(k): v for k, v in {**antigo, **(b3.get(cod_b3) or {})}.items()}, dtype=float).sort_index()


def manter_anteriores(novos: list, anteriores: list) -> list:
    """Completa a rodada com a última cotação publicada dos itens que falharam, na ordem de ITENS: nada some da página."""
    n, a = {x["id"]: x for x in novos}, {x["id"]: x for x in anteriores}
    saida = []
    for id_, *_ in ITENS:
        x = n.get(id_)
        if x is None and id_ in a:
            x = a[id_]
            print(f"ATENÇÃO {x['nome']}: sem dado novo, mantida a cotação de {x['data']}")
        if x is not None:
            saida.append(x)
    return saida


def problemas(itens: list, hoje: dt.date) -> list:
    """Itens que faltam ou cuja cotação está parada há mais de MAX_DIAS_PARADO dias."""
    por_id, r = {x["id"]: x for x in itens}, []
    for id_, nome, *_ in ITENS:
        x = por_id.get(id_)
        if x is None:
            r.append(f"{nome}: fora da página")
        elif (hoje - dt.date.fromisoformat(x["data"])).days > MAX_DIAS_PARADO:
            r.append(f"{nome}: cotação parada em {x['data']}")
    return r


def conferir():
    itens = json.loads(SAIDA.read_text(encoding="utf-8")).get("itens", []) if SAIDA.exists() else []
    r = problemas(itens, HOJE)
    for m in r:
        print(f"::error title=Commodities::{m}")
    if r:
        sys.exit(1)
    print(f"commodities: {len(itens)} itens conferidos, todos presentes e em dia")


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
            elif fonte == "cbot":
                z = S.precos_yf([cod, "BRL=X"], anos=2)
                c, fx = z[cod]["Close"].dropna(), z["BRL=X"]["Close"].dropna()
                for x in (c, fx):
                    x.index = pd.to_datetime(x.index).tz_localize(None).normalize()
                s = (c / 100 * 60 / BUSHEL_SOJA_KG * fx.reindex(c.index, method="ffill")).dropna()
                nome_fonte = "Contrato futuro de soja mais próximo em Chicago, convertido pelo dólar (Yahoo Finance)"
                b3s = b3.get("SOJA_CBOT") or {}
                comuns = [k for k in b3s if pd.Timestamp(k) in c.index]
                if comuns:
                    dif = max(min(abs(c[pd.Timestamp(k)] / v - 1) for v in b3s[k]) for k in comuns)
                    conf = f"preço em Chicago comparado ao ajuste publicado pela B3 em {len(comuns)} pregões (diferença máxima {dif:.2%})".replace(".", ",")
                    if dif > 0.01:
                        print(f"ATENÇÃO {nome}: Yahoo e B3 diferem até {dif:.1%}")
            else:
                slug, cod_b3 = cod.split("|")
                s = serie_b3(slug, cod_b3, b3)
                nome_fonte = "Indicador CEPEA/B3, Boletim Diário da B3"
        except Exception as e:
            print(f"{nome}: {e}")
            continue
        if s.empty:
            print(f"{nome}: sem dados")
            continue
        um_ano = s[s.index >= s.index[-1] - pd.Timedelta(days=366)]
        extra = {"conferencia": conf} if fonte in ("cbot", "shfe", "china") and conf else {}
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
    anteriores = json.loads(SAIDA.read_text(encoding="utf-8")).get("itens", []) if SAIDA.exists() else []
    out = manter_anteriores(out, anteriores)
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps({"atualizado_em": dt.datetime.now().isoformat(timespec="seconds"), "itens": out},
                                ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"commodities: {len(out)} itens gravados")


if __name__ == "__main__":
    conferir() if "--conferir" in sys.argv else main()
