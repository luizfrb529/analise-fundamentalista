"""Exposição por metal dos ETFs de mineradoras (setor Anticrise).

Cada posição da carteira (N-PORT) é classificada pelo metal que mais gera receita
para a empresa. Para as mineradoras com perfil no site, vale o campo metais.principal
do perfil (data/perfis/<T>.json); para as outras, a tabela FOCO abaixo; sem
classificação, vale o metal do índice do ETF (campo metal_padrao em data/etfs.json).
"""
import json
import re
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent

# palavra-chave do nome (minúsculas, sem pontuação) -> ticker com perfil no site
PERFIL = {
    "newmont": "NEM", "barrick": "B", "freeport": "FCX", "southern copper": "SCCO", "bhp": "BHP", "rio tinto": "RIO",
    "teck": "TECK", "hudbay": "HBM", "ero copper": "ERO", "pan american silver": "PAAS", "coeur": "CDE",
    "hecla": "HL", "first majestic": "AG", "endeavour silver": "EXK", "avino": "ASM", "agnico": "AEM",
    "anglogold": "AU", "gold fields": "GFI", "kinross": "KGC", "alamos": "AGI",
}
ROY = "Royalties e streaming"
CAIXA = "Caixa e aplicações"
# empresas sem perfil no site: foco declarado pela própria empresa
FOCO = {
    "wheaton precious": ROY, "franconevada": ROY, "royal gold": ROY, "triple flag": ROY, "or royalties": ROY, "altius": ROY,
    "sprott physical copper": "Cobre",
    "glencore": "Cobre", "antofagasta": "Cobre", "first quantum": "Cobre", "kghm": "Cobre", "lundin mining": "Cobre",
    "capstone copper": "Cobre", "sandfire": "Cobre", "ivanhoe mines": "Cobre", "jiangxi copper": "Cobre", "aurubis": "Cobre",
    "zijin mining": "Cobre", "amman mineral": "Cobre", "trilogy metals": "Cobre", "western copper": "Cobre", "osisko metals": "Cobre",
    "boliden": "Zinco", "korea zinc": "Zinco",
    "zijin gold": "Ouro", "wanguo gold": "Ouro", "northern star": "Ouro", "equinox gold": "Ouro", "evolution mining": "Ouro",
    "endeavour mining": "Ouro", "iamgold": "Ouro", "lundin gold": "Ouro", "b2gold": "Ouro", "eldorado gold": "Ouro",
    "oceanagold": "Ouro", "harmony gold": "Ouro", "ssr mining": "Ouro", "seabridge": "Ouro", "skeena": "Ouro",
    "mcewen": "Ouro", "i80 gold": "Ouro", "perpetua": "Ouro", "troilus": "Ouro", "kingsgate": "Ouro",
    "fresnillo": "Prata", "penoles": "Prata", "silvercorp": "Prata", "aya gold": "Prata", "vizsla": "Prata",
    "abrasilver": "Prata", "americas gold": "Prata", "gogold": "Prata", "new pacific": "Prata", "highlander silver": "Prata",
}
CAIXA_CHAVES = ("securities", "bank of new york", "united states of america", "mount vernon", "state street", "ishares", "treasury",
                "cash", "repurchase")

_cache = {}


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9 ]", "", (s or "").lower().replace("-", "").replace("&", " "))


def _principal(t: str) -> str | None:
    if t not in _cache:
        try:
            j = json.loads((RAIZ / "data" / "perfis" / f"{t}.json").read_text(encoding="utf-8"))
            _cache[t] = (j.get("metais") or {}).get("principal")
        except Exception:
            _cache[t] = None
    return _cache[t]


def classifica(nome: str, padrao: str) -> str:
    n = _norm(nome)
    for k, t in PERFIL.items():
        if _norm(k) in n:
            return _principal(t) or padrao
    for k, cat in FOCO.items():
        if _norm(k) in n:
            return cat
    if any(_norm(k) in n for k in CAIXA_CHAVES):
        return CAIXA
    return padrao


def _bonito(nome: str) -> str:
    n = _norm(nome)
    for k, v in {"united states of america": "Tesouro dos EUA", "penoles": "Industrias Peñoles", "freeport": "Freeport-McMoRan",
                 "ishares msci india": "iShares MSCI India ETF", "buenaventura": "Buenaventura"}.items():
        if k in n:
            return v
    pal = [w.capitalize() if w.isupper() and len(w) > 3 else w for w in nome.split()]
    return " ".join(pal)


def exposicao(carteira: dict, padrao: str, ticker: str) -> dict | None:
    pos = (carteira or {}).get("completa") or (carteira or {}).get("top")
    if not pos:
        return None
    tot = sum(x["peso"] for x in pos) or 1
    soma, quem = {}, {}
    for x in pos:
        cat = classifica(x["nome"], padrao)
        soma[cat] = soma.get(cat, 0) + x["peso"] / tot
        quem.setdefault(cat, []).append((x["peso"], x["nome"]))
    ordem = sorted(soma, key=lambda c: (c == CAIXA, -soma[c]))
    itens = []
    for c in ordem:
        if soma[c] < 0.001:
            continue
        maiores = [_bonito(nm) for _, nm in sorted(quem[c], reverse=True)[:3]]
        itens.append({"nome": c, "peso": round(soma[c], 4), "obs": "Maiores: " + ", ".join(maiores)})
    principal = max((c for c in soma if c not in (CAIXA, ROY)), key=lambda c: soma[c])
    fora = [i for i in itens if i["nome"] not in (principal, CAIXA)]
    texto = (f"O índice do ETF é de mineradoras de {padrao.lower()}. Somando o peso de cada empresa pelo metal que mais gera receita para ela, "
             f"{principal.lower()} responde por {soma[principal] * 100:.0f}% da carteira.")
    if fora:
        texto += " Fora do foco principal: " + "; ".join(f"{i['nome'].lower() if i['nome'] != ROY else 'royalties e streaming'} {i['peso'] * 100:.0f}%" for i in fora[:4]) + "."
    if soma.get(ROY):
        texto += " Empresas de royalties e streaming não operam minas: compram parte da produção de outras mineradoras, principalmente de ouro e prata."
    return {"principal": principal, "base": "Peso na carteira, pelo metal principal de cada empresa", "periodo": carteira.get("ref"),
            "itens": itens, "texto": texto,
            "fonte": "Carteira do formulário N-PORT (SEC); classificação do site pela receita de cada empresa (perfis do site e relatórios das empresas)"}
