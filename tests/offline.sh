#!/usr/bin/env bash
# Runs the app with no network except loopback, then exercises it in Chrome. Usage: bash tests/offline.sh
set -euo pipefail
cd "$(dirname "$0")/.."
unshare -rn bash -c '
  ip link set lo up
  echo "interfaces in the namespace:"; ip -brief addr 2>/dev/null || true
  if python3 -c "import socket; socket.create_connection((\"1.1.1.1\", 443), 3)" 2>/dev/null; then echo "outbound network is NOT blocked"; exit 1; fi
  echo "outbound network: blocked (no route)"
  if python3 -c "import socket; socket.getaddrinfo(\"github.com\", 443)" 2>/dev/null; then echo "DNS is NOT blocked"; exit 1; fi
  echo "DNS: blocked"
  D=$(mktemp -d); export SONGBOOK_DATA=$D
  python3 server.py > "$D/server.log" 2>&1 &
  S=$!; trap "kill $S 2>/dev/null || true" EXIT
  for _ in $(seq 50); do curl -fsS http://127.0.0.1:8780/api/health >/dev/null 2>&1 && break; sleep 0.1; done
  node tests/offline.mjs
'
