import relatorios_infra as R


def test_mes_do_texto():
    assert R.mes_do_texto("Relatório Gerencial - Novembro/2026") == "2026-11"
    assert R.mes_do_texto("Carta do Gestor KDIF11 Nov/26") == "2026-11"
    assert R.mes_do_texto("Carta do Gestor - Março 2026") == "2026-03"
    assert R.mes_do_texto("Relatório de março de 2026") == "2026-03"
    assert R.mes_do_texto("Carta aos Cotistas") is None


def test_referencia_titulo_errado_na_b3():
    assert R.referencia("Carta do Gestor - Janeiro 2026", "IFRA11Fevereiro 2026 Objetivo", "2026-03-11") == "2026-02"


def test_referencia_entrega_atrasada_fica_com_o_titulo():
    assert R.referencia("Relatório Mensal - Abril/2026", "Abril/2026 PREE11", "2026-06-26") == "2026-04"


def test_filtro_so_relatorio_mensal():
    docs = [{"subject": s, "urlReport": "X 1-pdf", "deliveryDate": "2026-12-03T00:00:00Z"} for s in
            ("Relatório Gerencial - Novembro/2026", "Relatorio Mensal - Julho/2026", "Carta do Gestor KDIF11 Nov/26", "Carta aos Cotistas", "Fato Relevante")]
    c = R.candidatos_b3("KDIF11", docs)
    assert len(c) == 3 and c[0]["link"].endswith("X%201-pdf") and c[2]["tipo"] == "Carta do gestor"


def test_carta_avulsa_e_data_digitada_errada():
    docs = [{"subject": "Carta do Gestor - 24/07/2024", "urlReport": "JURO_2024-07-24T17-42-54-300-pdf", "deliveryDate": "2024-07-24"},
            {"subject": "Relatório Gerencial - Janeiro/2025", "urlReport": "JURO_2025-02-05T10-31-56-347-pdf", "deliveryDate": "2024-02-05"}]
    c = R.candidatos_b3("JURO11", docs)
    assert [x["entrega"] for x in c] == ["2025-02-05"]
    assert R.referencia(c[0]["titulo"], "", c[0]["entrega"]) == "2025-01"
