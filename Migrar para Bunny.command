#!/bin/zsh
# Duplo clique: abre o Terminal já na pasta do site e migra os vídeos do Drive para o Bunny Stream.
cd "$(dirname "$0")" || exit 1
clear
echo "== Migração Drive -> Bunny Stream =="
echo "Pasta: $(pwd)"
echo
python3 scripts/bunny-migrar.py --dry-run || { echo; echo "Erro."; exit 1; }
echo
echo "Pegue no painel do Bunny: Stream > sua biblioteca > API"
read "BUNNY_LIBRARY_ID?Library ID (só o número): "
read -s "BUNNY_API_KEY?API Key (não aparece ao digitar): "
echo
[ -z "$BUNNY_LIBRARY_ID" ] || [ -z "$BUNNY_API_KEY" ] && { echo "Faltou o ID ou a chave."; exit 1; }
export BUNNY_LIBRARY_ID BUNNY_API_KEY
echo
python3 scripts/bunny-migrar.py
if [ $? -eq 2 ]; then unset BUNNY_API_KEY; echo; echo "Nada foi ligado no site. Corrija e rode de novo."; exit 1; fi
echo
# Liga o player do Bunny no site (o Library ID é público, aparece na URL do player)
python3 - "$BUNNY_LIBRARY_ID" <<'PY'
import re, sys
p = "js/cases.js"
s = open(p, encoding="utf-8").read()
s2 = re.sub(r'var BUNNY_LIBRARY = "[^"]*";', 'var BUNNY_LIBRARY = "%s";' % sys.argv[1].strip(), s, count=1)
open(p, "w", encoding="utf-8").write(s2)
print("js/cases.js: BUNNY_LIBRARY =", sys.argv[1].strip())
PY
unset BUNNY_API_KEY
echo
echo "Feito. Recarregue o site local para testar e depois faça commit + push."
