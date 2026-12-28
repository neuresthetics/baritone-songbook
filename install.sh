#!/usr/bin/env bash
# Installs the Baritone Songbook on 127.0.0.1:8780 as a user service. Leaves Tailscale and all other ports alone.
set -euo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)"
UNIT=baritone-songbook.service
if [ -n "${1:-}" ]; then DEST="$1"; elif [ -w /mnt/data ]; then DEST=/mnt/data/baritone_songbook; else DEST="$HOME/baritone_songbook"; fi
UNITFILE="$HOME/.config/systemd/user/$UNIT"
# Stop our own copy first, so anything still on the port belongs to something else.
WAS_ON=""
if [ -e "$UNITFILE" ]; then
  if systemctl --user is-active --quiet "$UNIT"; then WAS_ON=1; fi
  systemctl --user stop "$UNIT"
fi
trap 'rc=$?; if [ "$rc" != 0 ] && [ -n "$WAS_ON" ]; then systemctl --user start "$UNIT" || true; fi' EXIT
if python3 -c 'import socket,sys; s=socket.socket(); s.settimeout(2); sys.exit(s.connect_ex(("127.0.0.1",8780)))'; then
  echo "Something else is already listening on port 8780, so nothing was changed. It is:"; ss -ltnp 'sport = :8780' || true; exit 1
fi
if [ -e "$DEST" ] && [ ! -e "$DEST/.baritone-songbook" ]; then echo "$DEST already exists and is not this app, so nothing was changed."; exit 1; fi
mkdir -p "$DEST" "$(dirname "$UNITFILE")"
touch "$DEST/.baritone-songbook"
if [ "$SRC" != "$DEST" ]; then rm -rf "$DEST/web" "$DEST/src"; cp -r "$SRC"/{server.py,songimport.py,web,src,package.json,package-lock.json,install.sh} "$DEST/"; fi
cat > "$UNITFILE" <<EOF
[Unit]
Description=Baritone Songbook (127.0.0.1:8780)

[Service]
ExecStart=/usr/bin/env python3 "$DEST/server.py"
Restart=on-failure
RestartSec=3

[Install]
WantedBy=default.target
EOF
systemctl --user daemon-reload
systemctl --user enable "$UNIT"
systemctl --user restart "$UNIT"
for _ in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fsS -m 2 http://127.0.0.1:8780/api/health 2>/dev/null | grep -q baritone-songbook; then
    echo "Running on http://127.0.0.1:8780 from $DEST"
    [ "$(loginctl show-user "$USER" -p Linger --value 2>/dev/null)" = yes ] || echo "Note: it starts when you log in. To start it at boot: sudo loginctl enable-linger $USER"
    exit 0
  fi
  sleep 0.5
done
echo "It did not start. Log:"; journalctl --user -u "$UNIT" -n 20 --no-pager; exit 1
