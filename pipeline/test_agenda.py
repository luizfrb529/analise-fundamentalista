"""Testes da agenda econômica (contas que não dependem de rede). Rodar: .venv\\Scripts\\python -m pytest pipeline -q"""
import agenda_economica as A


def test_var_pct_usa_o_mes_exato():
    # out/2025 não existe na fonte (paralisação do governo dos EUA): out/2026 contra 12 meses antes fica de fora
    serie = [["2025-09", 100.0], ["2025-11", 101.0], ["2026-09", 104.0], ["2026-10", 104.5], ["2026-11", 105.05]]
    r = dict(A.var_pct(serie, 12))
    assert set(r) == {"2026-09", "2026-11"}
    assert abs(r["2026-09"] - 4.0) < 1e-9
    m = dict(A.var_pct(serie, 1))
    assert "2025-11" not in m          # out/2025 faltando: sem variação mensal de nov/2025
    assert abs(m["2026-10"] - 0.481) < 1e-9


def test_var_abs_pula_mes_faltando():
    assert A.var_abs([["2026-01", 10.0], ["2026-03", 15.0], ["2026-04", 12.0]]) == [["2026-04", -3.0]]


def test_arredonda_como_o_orgao():
    assert A.arred([["a", 0.35], ["b", 0.649], ["c", 3.738], ["d", -0.25]], 1) == [["a", 0.4], ["b", 0.6], ["c", 3.7], ["d", -0.3]]


def test_coluna_de_periodo_do_sidra():
    cab = {"V": "Valor", "D3C": "Seções e atividades industriais (CNAE 2.0) (Código)", "D4C": "Mês (Código)"}
    assert A._col_periodo(cab) == "D4C"
    assert A._col_periodo({"D2C": "Variável (Código)", "D3C": "Trimestre (Código)"}) == "D3C"


def test_soma_meses_e_trimestre():
    assert A.soma_meses("2026-01", -1) == "2025-12"
    assert A.soma_meses("2026-11", 2) == "2027-01"
    assert A.tri(2026, 3) == "2026-T3"


def test_var_tri_e_anualizada():
    s = [["2025-T4", 100.0], ["2026-T1", 101.0], ["2026-T3", 103.0]]
    assert A.var_tri(s) == [["2026-T1", 1.0]]   # 2026-T2 faltando: T3 fica de fora
    assert abs(A.var_tri(s, anualizar=True)[0][1] - 4.0604) < 1e-9
    assert A.tri_soma("2026-T1", -1) == "2025-T4"


def test_razao_desemprego():
    assert A.razao([["2026-10", 5.0], ["2026-11", 4.0]], [["2026-10", 100.0]]) == [["2026-10", 5.0]]
