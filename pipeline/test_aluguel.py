import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import aluguel as A  # noqa: E402


def test_ajuste_desdobramento():
    pts = [["d1", 100, 10.0], ["d2", 100, 10.0], ["d3", 1000, 1.0]]
    out = A._ajustar_eventos(pts)
    assert out[0][1] == 1000 and abs(out[0][2] - 1.0) < 1e-9 and out[2][1] == 1000


def test_sem_evento_quando_preco_parado():
    pts = [["d1", 100, 10.0], ["d2", 300, 10.0]]
    assert A._ajustar_eventos(pts)[0][1] == 100


def test_radar():
    assert A.classificar_squeeze({"pct_ff": 0.03, "dias_zerar": 5}) == (None, None)
    g, n = A.classificar_squeeze({"pct_ff": 0.25, "dias_zerar": 10, "taxa": 0.2, "ret20": 0.2, "d7_qtd": 0.01, "acima_mm20": True})
    assert g == "forte" and n == 10
    g, _ = A.classificar_squeeze({"pct_ff": 0.2, "dias_zerar": 5, "ret20": 0.15, "d7_qtd": -0.1, "acima_mm20": True})
    assert g == "curso"
