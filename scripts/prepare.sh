#!/usr/bin/env bash
# Handles a Scimago CSV dropped into the top folder of the repository.
set -euo pipefail
cd "$(dirname "$0")/.."
shopt -s nullglob
# Files from earlier versions that are no longer used.
git rm -q --ignore-unmatch -- scripts/build-chrome.js scripts/chrome-store.md src/compat.js src/icons/16.png src/icons/32.png src/icons/48.png src/icons/128.png
git diff --cached --quiet || git commit -q -m "Remove files no longer used"
for f in *.csv; do
  if ! head -c 400 "$f" | grep -qi sourceid; then echo "::error::$f is not the Scimago file. Only the Scimago list may be added here."; exit 1; fi
  node scripts/build-data.js "$f"
  git rm -q --cached -- "$f"
  mv -- "$f" "$(mktemp -d)/"
  git add -f src/data/scimago.json
  V=$(node -p "require('./src/manifest.json').version")
  if gh release view "v$V" >/dev/null 2>&1; then
    node -e 'const fs=require("fs"),f="src/manifest.json",t=fs.readFileSync(f,"utf8");fs.writeFileSync(f,t.replace(/("version": "\d+\.\d+\.)(\d+)"/,(m,a,b)=>a+(Number(b)+1)+"\""))'
    git add src/manifest.json
  fi
  git commit -q -m "Update the Scimago list"
done
[ -f src/data/scimago.json ] || { echo "::error::The Scimago list is missing. Upload the Scimago CSV to the top folder of the repository."; exit 1; }
