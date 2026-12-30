#!/usr/bin/env bash
# Signs the extension with Mozilla and publishes it as a GitHub release.
# Run by .github/workflows/release.yml. The repository address is filled in here, so nothing needs editing by hand.
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./src/manifest.json').version")
ID=$(node -p "require('./src/manifest.json').browser_specific_settings.gecko.id")
BASE="https://github.com/$GITHUB_REPOSITORY/releases"

if [ -z "${AMO_JWT_ISSUER:-}" ] || [ -z "${AMO_JWT_SECRET:-}" ]; then
  echo "::warning::Not released. Add the AMO_JWT_ISSUER and AMO_JWT_SECRET secrets, then run this workflow again."
  exit 0
fi
# Only the signing command below gets the keys. Nothing else that runs here can read them.
ISSUER=$AMO_JWT_ISSUER SECRET=$AMO_JWT_SECRET
unset AMO_JWT_ISSUER AMO_JWT_SECRET
WEB_EXT="env -u GH_TOKEN npx --yes web-ext@10.10.0"

if gh release view "v$VERSION" >/dev/null 2>&1; then
  echo "::notice::Version $VERSION is already released. Raise the version in src/manifest.json to release again."
  exit 0
fi

rm -rf build && mkdir -p build/signed && cp -r src build/src
URL="$BASE/latest/download/updates.json" node -e '
  const fs = require("fs"), f = "build/src/manifest.json", m = JSON.parse(fs.readFileSync(f));
  m.browser_specific_settings.gecko.update_url = process.env.URL;
  fs.writeFileSync(f, JSON.stringify(m, null, 2));'

$WEB_EXT lint --self-hosted --source-dir build/src
WEB_EXT_API_KEY="$ISSUER" WEB_EXT_API_SECRET="$SECRET" \
  $WEB_EXT sign --channel unlisted --source-dir build/src --artifacts-dir build/signed --approval-timeout 1200000
mv build/signed/*.xpi build/journal-quartile-rank.xpi

# The same extension for Chrome, Edge and Brave.
node scripts/build-chrome.js build/chrome
(cd build/chrome && zip -qr ../journal-quartile-rank-chrome.zip .)

HASH=$(sha256sum build/journal-quartile-rank.xpi | cut -d" " -f1)
ID="$ID" VERSION="$VERSION" HASH="$HASH" LINK="$BASE/download/v$VERSION/journal-quartile-rank.xpi" node -e '
  const e = process.env, min = require("./src/manifest.json").browser_specific_settings.gecko.strict_min_version;
  const u = { version: e.VERSION, update_link: e.LINK, update_hash: "sha256:" + e.HASH, browser_specific_settings: { gecko: { strict_min_version: min } } };
  require("fs").writeFileSync("build/updates.json", JSON.stringify({ addons: { [e.ID]: { updates: [u] } } }, null, 2));'

# Firefox offers to install the file straight from the link only when it is served as an extension.
grep -q x-xpinstall /etc/mime.types 2>/dev/null || echo "application/x-xpinstall xpi" | sudo tee -a /etc/mime.types >/dev/null
gh release create "v$VERSION" build/journal-quartile-rank.xpi build/journal-quartile-rank-chrome.zip build/updates.json --target "$GITHUB_SHA" --title "Version $VERSION" --notes "Firefox: click journal-quartile-rank.xpi to install. Existing installs update by themselves. Chrome, Edge and Brave: use journal-quartile-rank-chrome.zip, see the README."
