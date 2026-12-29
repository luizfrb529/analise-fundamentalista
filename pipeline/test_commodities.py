"""Testes da aba Commodities: item que falha não some, e o robô acusa item ausente ou parado."""
import datetime as dt
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import commodities as C  # noqa: E402

HOJE = dt.date(2026, 12, 29)


def _itens(data="2026-12-28"):
    return [{"id": i[0], "nome": i[1], "data": data} for i in C.ITENS]


def test_item_que_falha_mantem_a_ultima_cotacao():
    novos = [x for x in _itens() if x["id"] not in ("boi", "milho", "soja")]
    r = C.manter_anteriores(novos, _itens("2026-12-23"))
    assert [x["id"] for x in r] == [i[0] for i in C.ITENS]
    assert {x["id"]: x["data"] for x in r}["boi"] == "2026-12-23"
    assert {x["id"]: x["data"] for x in r}["ouro"] == "2026-12-28"


def test_conferencia_acusa_ausente_e_parado():
    assert C.problemas(_itens(), HOJE) == []
    itens = [x for x in _itens() if x["id"] != "soja"]
    itens[0]["data"] = "2026-12-14"
    assert [p.split(":")[0] for p in C.problemas(itens, HOJE)] == ["Petróleo Brent", "Soja"]


def test_ajuste_da_soja_pega_os_dois_vencimentos_mais_proximos():
    v = {"YKN7 - Ajuste": 4, "YKF7 - Ajuste": 1, "YKH7 - Ajuste": 2, "YKF7 - Spot": 9, "YKF8 - Ajuste": 5}
    assert C.ajustes_soja(v, dt.date(2026, 12, 28)) == [1.0, 2.0]
