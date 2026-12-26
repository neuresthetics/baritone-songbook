#!/usr/bin/env bash
# Tries install.sh in throwaway folders with a stand-in systemctl. Usage: tests/install.sh <package.tar.gz>
T=$(mktemp -d); export T; mkdir -p $T/bin $T/home $T/x
cat > $T/bin/systemctl <<'E'
#!/bin/bash
echo "$*" >> $T/log
up(){ [ -f $T/pid ] && kill -0 $(cat $T/pid) 2>/dev/null; }
down(){ if up; then kill $(cat $T/pid); while up; do sleep 0.1; done; fi; rm -f $T/pid; }
start(){ C=$(sed -n 's/^ExecStart=//p' $HOME/.config/systemd/user/baritone-songbook.service); eval "nohup $C >/dev/null 2>&1 &"; echo $! > $T/pid; }
case "$*" in *is-active*) up;; *stop*) down;; *restart*) down; start;; *" start "*) start;; esac
E
chmod +x $T/bin/systemctl; tar xzf "$1" -C $T/x
run(){ HOME=$T/home PATH=$T/bin:$PATH bash $T/x/baritone_songbook/install.sh "$T/dest"; echo "exit $?"; }
echo "# first install"; run
curl -s -XPUT -H 'X-Songbook: 1' -d '{"id":"a","title":"kept","artist":"","body":"","tuning":"DGBE","style":{}}' 127.0.0.1:8780/api/songs/a; echo
echo old > $T/dest/web/app.js; : > $T/log
echo "# update over a running copy"; run; cat $T/log
curl -s 127.0.0.1:8780/api/songs | grep -c kept; curl -s 127.0.0.1:8780/app.js | cmp - $T/x/baritone_songbook/web/app.js && echo "app updated"
echo "# another program on the port"; HOME=$T/home $T/bin/systemctl --user stop x; python3 -m http.server 8780 --bind 127.0.0.1 >/dev/null 2>&1 & H=$!; sleep 1; run; kill $H
