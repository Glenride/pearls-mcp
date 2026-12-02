#!/usr/bin/env bash
# §22H — Clean-package test (plan §22H).
# From a fresh unpack of the zip: dependencies install, build succeeds,
# server starts, tools initialize, tests execute, docs are present,
# no unnecessary files, no dev credentials, no secrets, zip integrity.
#
# Usage: bash tests/test-package.sh <path-to-pearls-plugin-v1.1.zip>
set -u
ZIP="${1:-}"
if [ -z "$ZIP" ] || [ ! -f "$ZIP" ]; then
  echo "usage: bash tests/test-package.sh <path-to-pearls-plugin-v1.zip>"
  exit 2
fi

PASS=0; FAIL=0
check() { # check <label> <command...>
  local label="$1"; shift
  if "$@" >/dev/null 2>&1; then echo "  PASS $label"; PASS=$((PASS+1));
  else echo "  FAIL $label"; FAIL=$((FAIL+1)); fi
}

WORK="$(mktemp -d /tmp/pearls-package-test.XXXXXX)"
echo "== §22H clean-package test =="
echo "zip: $ZIP"
echo "work dir: $WORK"

echo "-- zip integrity --"
check "H1 zip integrity (unzip -t)" unzip -t -q "$ZIP"

echo "-- unpack --"
unzip -q "$ZIP" -d "$WORK"
PKG="$WORK/pearls-plugin"
[ -d "$PKG" ] || { echo "  FAIL H0 package dir missing after unpack"; exit 1; }

echo "-- docs present --"
for f in README.md PRIVACY.md SUBMISSION.md ATTESTATION.md plugin.json mcp.json .app.json PLAN.md; do
  check "H2 doc present: $f" test -f "$PKG/$f"
done
check "H2b skill present" test -f "$PKG/skills/pearls/SKILL.md"
check "H2c package.json present" test -f "$PKG/package.json"

echo "-- no unnecessary files / no secrets --"
check "H3 no node_modules shipped" test ! -d "$PKG/node_modules"
check "H4 no .env shipped" test ! -f "$PKG/.env"
check "H5 no secrets in files (grep)" bash -c "! grep -r -i -E 'sk-[a-zA-Z0-9]{20,}|api[_-]?key\s*[:=]\s*[\"'\"''][^\"'\"'']{8,}|password\s*[:=]\s*[\"'\"''][^\"'\"'']{4,}|-----BEGIN.*PRIVATE KEY' '$PKG' --include='*.ts' --include='*.tsx' --include='*.json' --include='*.md' --include='*.yaml' --exclude-dir=node_modules"

echo "-- install + build --"
cd "$PKG"
check "H6 dependencies install" npm install --no-audit --no-fund
check "H7 build succeeds" npm run build
check "H7b dist output exists" test -f "$PKG/dist/server.js"
check "H7c web bundle exists" test -f "$PKG/web/dist/component.js"

echo "-- server starts + tools initialize --"
PORT=8799 node dist/server.js > "$WORK/server.log" 2>&1 &
SRV=$!
sleep 2
check "H8 server responds on /health" bash -c "curl -sf http://localhost:8799/health | grep -q '\"ok\":true'"
INIT=$(curl -s -X POST http://localhost:8799/mcp -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"package-test","version":"1.0.0"}}}' | grep '^data: ' | head -1 | sed 's/^data: //')
echo "$INIT" | grep -q '"name":"pearls"' && echo "  PASS H9 tools initialize (server pearls)" && PASS=$((PASS+1)) || { echo "  FAIL H9 tools initialize"; FAIL=$((FAIL+1)); }
kill "$SRV" 2>/dev/null; wait "$SRV" 2>/dev/null

echo "-- tests execute --"
check "H10 test suite passes" npm test

echo "-- cleanup --"
cd /
rm -rf "$WORK"
echo ""
echo "§22H clean-package test: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
