"""Testes das fórmulas. Rodar: .venv\\Scripts\\python -m pytest pipeline -q"""
import math
import pytest
import indicators as I

ap = pytest.approx


def test_div_e_soma():
    assert I.div(10, 2) == 5
    assert I.div(10, 0) is None
    assert I.div(None, 2) is None
    assert I.pos_div(10, -2) is None
    assert I.soma(1, None, 2) == 3
    assert I.soma(None, None) is None


def test_cagr():
    assert I.cagr(100, 200, 5) == ap(2 ** 0.2 - 1)
    assert I.cagr(-1, 200, 5) is None
    assert I.cagr(100, 0, 5) is None


def test_percentil():
    assert I.percentil(3, [1, 2, 3, 4, 5]) == ap(50)
    assert I.percentil(5, [1, 2, 3, 4, 5]) == ap(90)
    assert I.percentil(None, [1]) is None


def test_ltm():
    # exercício 2025 = 100, 9M26 = 90, 9M25 = 70 -> LTM 120
    assert I.ltm(100, 90, 70) == 120
    assert I.ltm(100, None, 70) is None


def test_porte():
    f = {"large": 50e9, "mid": 10e9, "small": 2e9}
    assert I.porte(60e9, f) == "Large cap"
    assert I.porte(20e9, f) == "Mid cap"
    assert I.porte(3e9, f) == "Small cap"
    assert I.porte(1e9, f) == "Micro cap"


def test_consistencias():
    assert I.consistencia_crescimento([1, 2, 1, 3, 4]) == 3
    assert I.anos_seguidos_positivos([0, 1, 1, 1]) == 3
    assert I.anos_com_corte([1, 1, 0.5, 0.6]) == 1
    assert I.queda_seguida([5, 4, 3, 2]) is True
    assert I.queda_seguida([5, 4, 5, 2]) is False


def test_peg():
    assert I.peg(10, 0.10) == ap(1.0)
    assert I.peg(10, -0.1) is None


def test_tir_lucro_caixa():
    assert I.tir_por_lucro(10, 100, 0.04) == ap(0.14)
    assert I.tir_por_lucro(-10, 100, 0.04) is None
    assert I.tir_por_caixa(5, 100, 0.04) == ap(0.09)


def test_dcf_reverso_recupera_taxa():
    # gera um EV com taxa conhecida e confere que a bisseção recupera a taxa
    r_true = 0.13
    ev = I.vp_dcf(r_true, 1000, 0.08, 0.10, 0.04, 5)
    r = I.tir_dcf_reverso(ev, 1000, 0.08, 0.10, 0.04, 5, teto=0.15)
    assert r == ap(r_true, abs=1e-5)


def test_dcf_reverso_limites():
    assert I.tir_dcf_reverso(1000, 1000, 0.05, -0.1, 0.04) is None
    # crescimento acima do teto é limitado ao teto
    ev = I.vp_dcf(0.12, 1000, 0.15, 0.1, 0.04, 5)
    assert I.tir_dcf_reverso(ev, 1000, 0.40, 0.1, 0.04, teto=0.15) == ap(0.12, abs=1e-5)


def test_crescimento_implicito_gordon():
    # EV = FCL*(1+g)/(r-g) com FCL=10, r=12%, g=5% -> EV = 150
    ev = 10 * 1.05 / (0.12 - 0.05)
    assert I.crescimento_implicito(ev, 10, 0.12) == ap(0.05)
    assert I.crescimento_implicito(100, -5, 0.12) is None


def test_tir_banco_e_crescimento_banco():
    # ROE 20%, payout 50%, P/VP 2 -> 0.2*0.5 + 0.5*0.2/2 = 0.15
    assert I.tir_banco(0.20, 0.5, 2.0) == ap(0.15)
    # P/VP = (ROE - g)/(r - g); ROE 20%, r 15%, g 5% -> P/VP 1.5
    assert I.crescimento_implicito_banco(0.20, 1.5, 0.15) == ap(0.05)
    assert I.crescimento_implicito_banco(0.20, 1.0, 0.15) is None


def test_taxa_referencia():
    assert I.taxa_referencia(0.07, 0.035, 0.05) == ap(1.07 * 1.035 - 1 + 0.05)
    assert I.taxa_referencia(None, 0.035, 0.05, nominal_direto=0.042) == ap(0.092)


def test_mercado():
    p = [100 * (1.01 ** i) for i in range(100)]
    assert I.volatilidade_anual(p) == ap(0, abs=1e-9)
    assert I.max_drawdown([100, 120, 60, 130]) == ap(-0.5)
    idx = [100 + i + (i % 3) for i in range(200)]
    assert I.beta(idx, idx) == ap(1.0)


def _base():
    f = dict(receita=1000, custo=-600, lucro_bruto=400, ebit=200, da=50, desp_fin=-40, rec_fin=10,
             lair=170, ir=-50, lucro_liq=120, fco=180, capex=-80, div_pagos=-60,
             ativo=2000, ativo_circ=800, caixa=150, receber=200, estoques=150,
             passivo_circ=400, passivo_nc=600, fornecedores=100, divida_cp=100, divida_lp=400,
             pl=1000, minoritarios=0)
    m = dict(preco=10, valor_mercado=1200, acoes=120, dpa_12m=0.5, acoes_por_papel=1)
    return f, m


def test_calcular_geral():
    f, m = _base()
    r = I.calcular(f, m, "GERAL")
    assert r["divida_bruta"] == 500
    assert r["divida_liquida"] == 350
    assert r["ebitda"] == 250
    assert r["ev"] == 1550
    assert r["pl"] == ap(10)
    assert r["pvp"] == ap(1.2)
    assert r["ev_ebitda"] == ap(6.2)
    assert r["divliq_ebitda"] == ap(1.4)
    assert r["liquidez_corrente"] == ap(2)
    assert r["liquidez_seca"] == ap(650 / 400)
    assert r["cobertura_juros"] == ap(5)
    assert r["margem_bruta"] == ap(0.4)
    assert r["margem_liquida"] == ap(0.12)
    assert r["roe"] == ap(0.12)
    assert r["fcl"] == 100
    assert r["fcf_yield"] == ap(100 / 1200)
    assert r["conversao_caixa"] == ap(100 / 120)
    assert r["lpa"] == ap(1)
    assert r["vpa"] == ap(1000 / 120)
    assert r["dy"] == ap(0.05)
    assert r["payout"] == ap(0.5)
    assert r["dividendos_sobre_fcl"] == ap(0.6)
    # ROIC: alíquota efetiva 50/170, capital = 1000 + 0 + 350
    assert r["roic"] == ap(200 * (1 - 50 / 170) / 1350)
    assert r["pmr"] == ap(200 / 1000 * 365)
    assert r["ciclo_financeiro"] == ap((0.2 + 0.25 - 100 / 600) * 365)


def test_calcular_unit():
    f, m = _base()
    m["acoes_por_papel"] = 3
    r = I.calcular(f, m, "GERAL")
    assert r["lpa"] == ap(3)
    assert r["payout"] == ap(0.5 / 3)


def test_calcular_banco_sem_ev():
    f = dict(rec_interm=500, juros_rec=400, juros_desp=-250, pdd=-50, desp_adm=-90, desp_pessoal=0,
             lucro_liq=60, ativo=5000, pl=400)
    m = dict(preco=10, valor_mercado=800, acoes=80, dpa_12m=0.4)
    r = I.calcular(f, m, "BANCO")
    assert r["ev"] is None and r["ev_ebitda"] is None and r["divida_liquida"] is None
    assert r["pvp"] == ap(2)
    assert r["roe"] == ap(0.15)
    assert r["nim"] == ap(150 / 5000)
    assert r["indice_eficiencia"] == ap(90 / 250)
    assert r["custo_credito_sobre_margem"] == ap(50 / 150)


def test_meta_tem_campos():
    m = I.meta_json()
    for k in ("pl", "tir_dcf", "cresc_implicito", "roic", "bdr_agio"):
        assert m[k]["formula"]
    for fator in I.FATORES.values():
        for k in fator:
            assert k in m, k


def test_piotroski():
    ant = dict(roa=0.05, fco=90, lucro_liq=80, receita=1000, giro_ativo=0.5, divida_bruta=600, liquidez_corrente=1.2,
               acoes=100, margem_bruta=0.30)
    atu = dict(roa=0.06, fco=150, lucro_liq=120, receita=1200, giro_ativo=0.6, divida_bruta=500, liquidez_corrente=1.4,
               acoes=100, margem_bruta=0.32)
    pts, t = I.piotroski(atu, ant)
    assert pts == 9 and all(t.values())
    pior = dict(atu, roa=-0.01, fco=-5, lucro_liq=-20, acoes=130)
    pts2, t2 = I.piotroski(pior, ant)
    assert t2["roa_positivo"] is False and t2["sem_emissao"] is False and pts2 == 5
    pts3, _ = I.piotroski({"roa": 0.1}, {"roa": 0.05})
    assert pts3 is None


def test_wacc_e_criterios():
    assert I.wacc(0.15, 0.12, 100, 0, 0.34) == ap(0.15)
    assert I.wacc(0.15, 0.10, 60, 40, 0.34) == ap(0.6 * 0.15 + 0.4 * 0.10 * 0.66)
    boa = dict(roic=0.25, roe=0.22, ebitda=100, divliq_ebitda=0.5, margem_ebitda=0.3, cagr_receita_5a=0.10, cagr_lucro_5a=0.12,
               consist_lucro=7, fcl=50, margem_fcl_5a=0.1, ev_ebitda=6, pl=10, peg=0.8, cobertura_juros=9, valor_mercado=1000, divida_bruta=100)
    r = I.criterios(boa, {"margem_ebitda": 0.2, "ev_ebitda": 8, "pl": 12}, 0.15, 0.12, 0.34, 0.04, False)
    assert r["nota"] == ap(10) and r["avaliados"] == 10
    ruim = dict(boa, roe=0.10, divliq_ebitda=3.5, peg=1.6)
    r2 = I.criterios(ruim, {"margem_ebitda": 0.2, "ev_ebitda": 8, "pl": 12}, 0.15, 0.12, 0.34, 0.04, False)
    assert r2["testes"]["roe"] is False and r2["testes"]["divida"] is False and r2["testes"]["pl"] is False
    assert r2["nota"] == ap(10 * (46 - 5 - 5 - 4) / 46)
    banco = I.criterios(dict(roe=0.2, pl=8, peg=0.5, cagr_lucro_5a=0.1, consist_lucro=5, cagr_receita_5a=0.08), {}, 0.15, None, 0.34, 0.04, True)
    assert banco["avaliados"] == 4 and banco["testes"]["roic"] is None


def test_controlador_estatal():
    assert I.controlador_estatal([{"nome": "União Federal", "pct": 0.29}]) == "União Federal"
    assert I.controlador_estatal([{"nome": "Governo do Estado do Rio Grande do Sul"}])
    assert I.controlador_estatal([{"nome": "Vila Velha S.A. - Administração e Participações"}]) is None
    assert I.controlador_estatal([{"nome": "LTD Administração e Participações S.A."}]) is None


def test_trimestres_por_diferenca():
    acc = {"2025-03-31": ("2025-01-01", {"receita": 100, "lucro_liq": 10, "ebit": 15, "da": -5}),
           "2025-06-30": ("2025-01-01", {"receita": 220, "lucro_liq": 25, "ebit": 33, "da": -10}),
           "2025-09-30": ("2025-01-01", {"receita": 350, "lucro_liq": 40, "ebit": 52, "da": -15}),
           "2025-12-31": ("2025-01-01", {"receita": 500, "lucro_liq": 60, "ebit": 75, "da": -20}),
           "2026-03-31": ("2026-01-01", {"receita": 130, "lucro_liq": 14, "ebit": 20, "da": -6})}
    q = I.trimestres_por_diferenca(acc)
    assert q["receita"] == {"2025-03-31": 100, "2025-06-30": 120, "2025-09-30": 130, "2025-12-31": 150, "2026-03-31": 130}
    s = I.serie_trimestral(q)
    assert s[-1]["rotulo"] == "1T26" and s[-1]["ebitda"] == ap(26) and s[0]["margem_liquida"] == ap(0.1)
    assert s[3]["rotulo"] == "4T25" and s[3]["lucro_liq"] == 20


def test_proxima_divulgacao():
    ent = [("2025-09-30", "ITR", "2025-10-22", "l1"), ("2025-12-31", "DFP", "2026-02-25", "l2"), ("2026-03-31", "ITR", "2026-04-29", "l3"),
           ("2026-06-30", "ITR", "2026-07-22", "l4"), ("2026-09-30", "ITR", "2026-10-21", "l5"), ("2024-12-31", "DFP", "2025-02-26", "l0")]
    r = I.proxima_divulgacao(ent, "2026-11-17")
    assert r["ultima"]["rotulo"] == "3T26" and r["ultima"]["entrega"] == "2026-10-21"
    p = r["proxima"]
    assert p["doc"] == "DFP" and p["fim"] == "2026-12-31" and p["rotulo"] == "4T26"
    assert p["data"] == "2027-02-25" and p["prazo_legal"] == "2027-03-31" and not p["passou"]
    r2 = I.proxima_divulgacao([("2026-06-30", "ITR", "2026-08-10", "x")], "2026-11-17")
    assert r2["proxima"]["doc"] == "ITR" and r2["proxima"]["data"] == "2026-11-14" and r2["proxima"]["passou"]


def test_posicao_vendida():
    r = I.posicao_vendida(5e6, 100e6, 200e6, 0.5, 25e6)
    assert r["pct_free_float"] == ap(0.05) and r["pct_classe"] == ap(0.025) and r["dias_para_cobrir"] == ap(4)
    r2 = I.posicao_vendida(5e6, 100e6, None, 0.5, 0)
    assert r2["pct_free_float"] is None and r2["dias_para_cobrir"] is None


def test_noticia_financeira():
    f = I.noticia_financeira
    assert not f("Gongada Drag celebra aniversário no Teatro Sabesp Frei Caneca", "Blog do Arcanjo", "Sabesp", "SBSP3")
    assert not f("País de Gales x Portugal pela Liga das Nações; acompanhe ao vivo", "GZH", "Vivo", "VIVT3")
    assert f("Banco do Brasil (BBAS3) nega empréstimos a fazendas fantasmas", "Money Times", "Banco do Brasil", "BBAS3")
    assert f("Sabesp tem lucro de R$ 1,2 bilhão no 3T26", "Valor Econômico", "Sabesp", "SBSP3")
    assert f("WEG anuncia dividendos e JCP", "InfoMoney", "WEG", "WEGE3")
    assert not f("Vivo patrocina festival de música em São Paulo", "G1", "Vivo", "VIVT3")


def test_noticia_financeira_ambigua():
    f = I.noticia_financeira
    assert not f("Vivo abre estágio no Nordeste; bolsa da trilha chega a R$ 2.075", "GazetaWeb", "Vivo", "VIVT3")
    assert not f("Balanço Geral Bahia - AO VIVO - 17/11/2026", "R7", "Vivo", "VIVT3")
    assert not f("Ibovespa Hoje Ao Vivo: Bolsa diminui ritmo de alta", "InfoMoney", "Vivo", "VIVT3")
    assert f("Telefônica Vivo (VIVT3): negócios previsíveis", "Money Times", "Vivo", "VIVT3")
    assert not f("American Century Reveals 5.5% Ownership Stake in Nu Skin", "Kalkine Media", "Nu Holdings", "NU")
    assert f("Is Nu Holdings Stock a Buy After Falling 24%?", "Yahoo Finance", "Nu Holdings", "NU")



def test_noticias_repetidas():
    ign = ["TIM", "TIMS3"]
    tim = [
        {"titulo": "Por que você deveria comprar ações da TIM (TIMS3) agora, segundo o Itaú BBA", "data": "2026-11-17"},
        {"titulo": "Itaú BBA eleva TIM (TIMS3) para compra com preço-alvo de R$ 25 e vê retorno de 26% até 2027", "data": "2026-11-17"},
        {"titulo": "Itaú BBA eleva TIM (TIMS3) para compra e cita três fatores que tornam a ação difícil de ignorar", "data": "2026-11-17"},
        {"titulo": "TIM: Itaú BBA eleva recomendação para compra e vê potencial de dividendos de até 35%", "data": "2026-11-17"},
        {"titulo": "TIM tem lucro de R$ 1 bilhão no 3T26, alta de 20%", "data": "2026-11-05"},
    ]
    r = I.sem_repeticao(tim, ign)
    assert len(r) == 2
    assert I.sem_repeticao([{"titulo": "Petrobras anuncia dividendos de R$ 10 bi", "data": "2026-11-10"},
                            {"titulo": "Petrobras aprova venda de refinaria na Bahia", "data": "2026-11-10"}], ["Petrobras"]).__len__() == 2


def test_noticia_acao_social():
    assert not I.noticia_financeira("Sanepar oferece serviços gratuitos e ações de educação ambiental em São José dos Pinhais", "SOT", "Sanepar", "SAPR11")


def test_comunicado_ri():
    f = I.comunicado_ri
    assert f("Fato relevante", "Programa de Recompra de Ações") == "Fato relevante"
    assert f("Resultado / dados financeiros", "Release de Resultados 3T26") == "Resultado"
    assert f("Resultado / dados financeiros", "Demonstrações Financeiras Intermediárias 3T26") == "Resultado"
    assert f("Comunicado ao mercado", "Apresentação de Resultados 3T26") == "Apresentação de resultados"
    assert f("Comunicado ao mercado", "Apresentação da Videoconferência dos Resultados do 3T26") == "Apresentação de resultados"
    assert f("Resultado / dados financeiros", "Versão em Inglês") is None
    assert f("Resultado / dados financeiros", "Demonstrações Financeiras em IFRS - Inglês") is None
    assert f("Comunicado ao mercado", "Aquisição/Alienação de Participação Acionária") is None
    assert f("Aviso aos acionistas", "Dividendos/Juros sobre Capital Próprio") is None
    assert f("Comunicado ao mercado", "Inauguração de Loja") is None
    assert f("Fato relevante", "Programa de Recompra de Ações - versão em inglês") is None
    assert f("Fato relevante", "Cancellation of Treasury Shares") is None
    assert f("Resultado / dados financeiros", "Earnings Release 3Q26") is None
    assert f("Resultado / dados financeiros", "Earnings Release 3T26") == "Resultado"


def test_noticias_repetidas_mesmo_dia():
    l = [{"titulo": x, "data": "2026-11-17"} for x in (
        "Por que você deveria comprar ações da TIM (TIMS3) agora, segundo o Itaú BBA",
        "TIM: BBA eleva ação a compra de olho em proventos gordos e proteção contra incertezas",
        "Dividendos tornam a TIM atraente demais para ser ignorada pelo Itaú BBA",
        "Itaú BBA vê TIM como compra com foco em proventos",
        "TIM (TIMS3) mantém recomendação neutra na XP, que eleva preço-alvo para R$ 22,40")]
    r = I.sem_repeticao(l, ["TIM", "TIMS3"])
    assert [x["titulo"][:9] for x in r] == ["Por que v", "TIM (TIMS"]
    assert not I.noticia_financeira("Atualização: Ibovespa em alta, Petrobras sobe, TIM elevada por banco e outros destaques", "Investing", "TIM", "TIMS3")


def test_trimestres_diferentes_nao_repetem():
    assert not I.mesma_noticia("Brava Energia (BRAV3) | Resultado 2T26: Ecopetrol assume controle", "Brava Energia (BRAV3) | Resultado 3T26: Ecopetrol assume controle", ["Brava"], True)


# ------------------------------------------------------------------ receita e P/L semanal
def test_pl_semanal_usa_lucro_ja_divulgado():
    import receita_pl as R
    tri = [{"fim": f, "lucro_liq": 10.0} for f in ("2024-03-31", "2024-06-30", "2024-09-30", "2024-12-31", "2025-03-31")]
    hist = {"anual": {"2024": {"fim": "2024-12-31", "valor_mercado": 1000.0, "preco_fim": 10.0}},
            "precos": {"semanal": [["2025-02-14", 10.0], ["2025-04-04", 10.0], ["2025-05-16", 12.0]]}}
    pl = R.pl_semanal(hist, tri)
    # 2025-02-14: o 4T24 (fim do exercício) só conta 90 dias depois; faltam 4 trimestres, sem P/L
    # 2025-04-04: 1T24 a 4T24 = 40; P/L = 10 x 100 ações / 40
    assert pl[0] == ["2025-04-04", 25.0]
    # 2025-05-16: o 1T25 já saiu (45 dias); 4 trimestres = 40; preço 12
    assert pl[1] == ["2025-05-16", 30.0]


def test_pl_semanal_prejuizo_sem_pl():
    import receita_pl as R
    tri = [{"fim": f, "lucro_liq": -5.0} for f in ("2024-03-31", "2024-06-30", "2024-09-30", "2024-12-31")]
    hist = {"anual": {"2024": {"fim": "2024-12-31", "valor_mercado": 100.0, "preco_fim": 1.0}},
            "precos": {"semanal": [["2025-04-04", 1.0]]}}
    assert R.pl_semanal(hist, tri) == []


def test_receita_projetada_divide_o_que_falta_do_ano():
    import receita_pl as R
    tri = [{"fim": "2026-03-31", "receita": 100.0}, {"fim": "2026-06-30", "receita": 100.0}, {"fim": "2026-09-30", "receita": 100.0}]
    est = {"linhas": {"0q": {"media": 110.0}, "+1q": {"media": 105.0}, "0y": {"media": 410.0}, "+1y": {"media": 465.0}}}
    p = {x["fim"]: (x["receita"], x["tipo"]) for x in R.receita_projetada(tri, est, 12)}
    assert p["2026-12-31"] == (110.0, "trimestre")
    assert p["2027-03-31"] == (105.0, "trimestre")
    assert p["2027-06-30"] == (120.0, "anual") and p["2027-12-31"] == (120.0, "anual")   # (465 - 105) / 3


def test_receita_projetada_descarta_estimativa_fora_de_escala():
    import receita_pl as R
    tri = [{"fim": "2026-09-30", "receita": 100.0}]
    assert R.receita_projetada(tri, {"linhas": {"0q": {"media": 900.0}}}, 12) == []
