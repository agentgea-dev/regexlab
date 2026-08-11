#!/usr/bin/env bash
# e2e.sh — runtime verification against a running server (default :3000).
# Usage: BASE=http://localhost:3000 ./e2e.sh
# Start the server first: npm run build && npm start
# Tests the real /api/suggest route: health, invalid body, and (only if a key is
# configured) the AI natural-language -> pattern path where the ENGINE decides
# matches (the model never reports matches itself).
set -u
BASE="${BASE:-http://localhost:3000}"
PASS=0; FAIL=0
check() { if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "PASS  $1"; else FAIL=$((FAIL+1)); echo "FAIL  $1 (expected $2, got $3)"; fi; }

echo "=== e2e against $BASE ==="

# 1. Health
OK=$(curl -s "$BASE/api/suggest" | python3 -c 'import json,sys;print(json.load(sys.stdin)["ok"])')
check "health ok=true" "True" "$OK"

LLM=$(curl -s "$BASE/api/suggest" | python3 -c 'import json,sys;print(json.load(sys.stdin)["llmAvailable"])')
echo "INFO  llmAvailable=$LLM"

# 2. Invalid body -> 400
CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/suggest" -H 'content-type: application/json' -d '{}')
check "invalid body 400" "400" "$CODE"

# 3. NL -> pattern path
REQ='{"description":"match all dates in DD/MM/YYYY format","text":"kirim 03/08/2026 lalu 31/12/1999 bukan 1/2/26"}'
if [ "$LLM" = "True" ]; then
  RES=$(curl -s -X POST "$BASE/api/suggest" -H 'content-type: application/json' -d "$REQ")
  echo "INFO  suggest response: $RES"
  VALID=$(echo "$RES" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("valid"))')
  ENGINE=$(echo "$RES" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("engine"))')
  check "suggest engine=ai" "ai" "$ENGINE"
  # matchCount comes from the RegExp engine, never the model
  MC=$(echo "$RES" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("matchCount"))')
  echo "INFO  engine-decided matchCount=$MC (valid=$VALID)"
else
  # No key: endpoint must honestly report disabled (503), matching still works client-side.
  CODE2=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/suggest" -H 'content-type: application/json' -d "$REQ")
  check "AI disabled -> 503" "503" "$CODE2"
fi

echo "=== $PASS passed, $FAIL failed ==="
[ "$FAIL" -eq 0 ]
