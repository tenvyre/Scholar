# source me:  start_env ; ... ; stop_env     (everything must live inside ONE shell call)
start_env() {
  export DISPLAY=:77 MB_CONFIG_DIR=/tmp/mbt/config MB_TEST_SOCKET=/tmp/mbt/sock
  mkdir -p /tmp/mbt; pkill -f "[X]vfb :77" 2>/dev/null; sleep 0.3
  Xvfb :77 -screen 0 1366x768x24 -nolisten tcp >/tmp/mbt/xvfb.log 2>&1 &
  sleep 1
  [ "$1" = "keep-config" ] || rm -rf "$MB_CONFIG_DIR"
  rm -f "$MB_TEST_SOCKET"
  cat > /tmp/mbt/session.sh <<'EOS'
xfwm4 --compositor=off >/tmp/mbt/xfwm.log 2>&1 &
sleep 1.2
exec env MB_DEBUG=1 python3 /home/claude/math-exercise-book-v5/app/mathbook/main.py
EOS
  dbus-run-session -- bash /tmp/mbt/session.sh >/tmp/mbt/app.log 2>&1 &
  for i in $(seq 1 60); do [ -S "$MB_TEST_SOCKET" ] && break; sleep 0.3; done
  sleep 2.5
}
stop_env() { pkill -f "[m]athbook/main.py" 2>/dev/null; pkill -x xfwm4 2>/dev/null; pkill -f "[X]vfb :77" 2>/dev/null; sleep 0.5; }
