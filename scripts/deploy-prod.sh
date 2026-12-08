#!/usr/bin/env bash
# Lab 10: publikacja Production z lokalnego katalogu (bez integracji GitHub - uzgodnione).
#   bash scripts/deploy-prod.sh
# Publikuje DOKŁADNIE zatwierdzony commit main: odmawia przy niezapisanych zmianach,
# bo Vercel CLI wysyła pliki z dysku, a nie z gita. SHA trafia do metadanych wdrożenia.
# Migracje NIE są tu wykonywane (osobny krok: scripts/db-deploy.sh, wcześniej).
set -euo pipefail
cd "$(dirname "$0")/.."

[ "$(git rev-parse --abbrev-ref HEAD)" = "main" ] || { echo "Publikujemy tylko z main." >&2; exit 1; }
if [ -n "$(git status --porcelain --untracked-files=normal)" ]; then
  echo "Drzewo robocze nie jest czyste - wdrożenie nie odpowiadałoby żadnemu commitowi:" >&2
  git status --short >&2; exit 1
fi
[ -f .vercelignore ] || { echo "Brak .vercelignore (ochrona .env). Przerywam." >&2; exit 1; }

sha="$(git rev-parse HEAD)"
echo "Commit do publikacji: $sha"
git log -1 --format='  %h %s (%an, %ad)' --date=iso
printf "Czy testy (lint, test, test:integration, build) przeszły i migracje są zastosowane? Wpisz 'tak': "
read -r answer
[ "$answer" = "tak" ] || { echo "Anulowano."; exit 1; }

npx --yes vercel@68.9.0 deploy --prod --meta "commitSha=$sha"
echo "Opublikowano commit $sha. Wpisz go do README (tabela 'Wdrożona wersja') po odbiorze."
