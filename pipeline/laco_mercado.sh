#!/usr/bin/env bash
# Laço do robô de cotações (.github/workflows/mercado.yml).
# Os preços têm prioridade: rodam a cada 3 minutos no pregão da B3 e a cada 5 fora dele. As tarefas demoradas
# (notícias, agenda, expectativas) rodam em segundo plano e nunca seguram os preços. Todo comando tem tempo máximo:
# em 15/12/2026 a busca de notícias, que leva mais de 15 minutos, segurou o laço até o GitHub cortar a execução,
# e os preços ficaram parados por horas.
# Cada arquivo é gerado em trab/ e só então movido para saida/, para nunca publicar um arquivo pela metade.
# Variáveis: LIMITE_MIN (duração do laço), SEM_PUBLICAR=1 (teste local), PY (python a usar).
set -u
PY="${PY:-python}"
inicio=$(date +%s)
limite=$(( inicio + ${LIMITE_MIN:-335} * 60 ))
mkdir -p saida trab

publicar() {
  [ "${SEM_PUBLICAR:-}" = 1 ] && return 0
  ( cd saida || exit 1
    rm -rf .git
    git init -q -b mercado
    git config user.name "atualizacao-automatica"
    git config user.email "actions@users.noreply.github.com"
    git add .
    git commit -q -m "Dados ao vivo de $(date '+%d/%m/%Y %H:%M')"
    timeout 60 git push -q -f "https://x-access-token:${TOKEN}@github.com/${GITHUB_REPOSITORY}.git" mercado )
}
no_pregao() { local d h; d=$(date +%u); h=$(date +%H%M); [ "$d" -le 5 ] && [ "$h" -ge 0850 ] && [ "$h" -le 1930 ]; }
rodando() { [ -n "${1:-}" ] && kill -0 "$1" 2>/dev/null; }

# tarefa de segundo plano com tempo máximo; ao receber o encerramento, derruba também o python que ela abriu
# (senão ele fica órfão e segura o fim da execução)
fundo() {
  timeout "$@" & local filho=$!
  trap 'kill "$filho" 2>/dev/null' TERM
  wait "$filho"
}

noticias() {
  fundo 2400 "$PY" pipeline/ao_vivo.py noticias trab/noticias.json && mv trab/noticias.json saida/noticias.json \
    || echo "falha nas notícias"
}
# a agenda usa o próprio arquivo anterior como ponto de partida, por isso a cópia
agenda() {
  [ -f saida/agenda.json ] && cp saida/agenda.json trab/agenda.json
  fundo 280 "$PY" pipeline/agenda_economica.py trab/agenda.json && mv trab/agenda.json saida/agenda.json \
    || echo "falha na agenda econômica"
}
# empresa, FII ou ETF incluído no site no meio da execução: relê as listas do main, para o preço entrar em minutos
# e não só na próxima execução (até 5h40 depois). Arquivo incompleto é descartado.
listas() {
  local a
  for a in universe fiis etfs; do
    curl -sf -m 40 "https://raw.githubusercontent.com/${GITHUB_REPOSITORY}/refs/heads/main/data/$a.json" -o "trab/lista_$a.json" \
      && "$PY" -c 'import json,sys; sys.exit(0 if json.load(open(sys.argv[1], encoding="utf-8")) else 1)' "trab/lista_$a.json" 2>/dev/null \
      && mv "trab/lista_$a.json" "data/$a.json" || echo "lista $a não atualizada; mantém a atual"
  done
}
expectativas() {
  [ -f saida/expectativas.json ] && cp saida/expectativas.json trab/expectativas.json
  fundo 280 "$PY" pipeline/agenda_economica.py trab/expectativas.json --expectativas \
    && mv trab/expectativas.json saida/expectativas.json || echo "falha nas expectativas do Focus"
}

if [ -n "${GITHUB_REPOSITORY:-}" ]; then
  for a in noticias precos agenda expectativas; do
    curl -sf -m 30 "https://raw.githubusercontent.com/${GITHUB_REPOSITORY}/refs/heads/mercado/$a.json" -o "trab/$a.ini" \
      && mv "trab/$a.ini" "saida/$a.json" || true
  done
fi

ultima_noticia=0; ultima_agenda=0; ultima_exp=0; rodada=0
pid_not=""; pid_age=""; pid_exp=""; pid_lis=""; ultima_lista=$(date +%s)
while [ "$(date +%s)" -lt "$limite" ]; do
  agora=$(date +%s); rodada=$((rodada + 1))
  timeout 90 "$PY" pipeline/mercado.py trab/mercado.json && mv trab/mercado.json saida/mercado.json \
    || echo "falha nas cotações da faixa"
  if no_pregao || [ "$rodada" -eq 1 ] || [ ! -f saida/precos.json ]; then
    timeout 150 "$PY" pipeline/ao_vivo.py precos trab/precos.json saida/precos.json && mv trab/precos.json saida/precos.json \
      || echo "falha no preço de tela"
  fi
  if [ $(( agora - ultima_noticia )) -ge 3300 ] && ! rodando "$pid_not"; then
    noticias & pid_not=$!; ultima_noticia=$agora
  fi
  if [ $(( agora - ultima_agenda )) -ge 280 ] && ! rodando "$pid_age"; then
    agenda & pid_age=$!; ultima_agenda=$agora
  fi
  if [ $(( agora - ultima_exp )) -ge 10800 ] && ! rodando "$pid_exp"; then
    expectativas & pid_exp=$!; ultima_exp=$agora
  fi
  if [ -n "${GITHUB_REPOSITORY:-}" ] && [ $(( agora - ultima_lista )) -ge 600 ] && ! rodando "$pid_lis"; then
    listas & pid_lis=$!; ultima_lista=$agora
  fi
  publicar && echo "rodada $rodada publicada às $(date +%H:%M:%S)" || echo "falha ao publicar"
  if no_pregao; then cadencia=180; else cadencia=300; fi
  resto=$(( cadencia - ($(date +%s) - agora) ))
  if [ "$resto" -gt 20 ]; then sleep "$resto"; else sleep 20; fi
done
# o que ainda estiver em segundo plano é encerrado; a próxima execução refaz logo no início
for p in $pid_not $pid_age $pid_exp $pid_lis; do kill "$p" 2>/dev/null && wait "$p" 2>/dev/null || true; done
echo "laço encerrado às $(date +%H:%M:%S)"
exit 0
