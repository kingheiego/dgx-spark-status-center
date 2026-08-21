#!/usr/bin/env sh
set -eu

install_root="${GB10_INSTALL_ROOT:-$HOME/.local/share/gb10-observatory}"
runtime_root="${GB10_RUNTIME_ROOT:-$HOME/.local/lib/gb10-observatory-node}"
state_root="${GB10_STATE_ROOT:-$HOME/.local/state/gb10-observatory}"
bind_address="${GB10_BIND_ADDRESS:-127.0.0.1}"
pid_file="$state_root/observatory.pid"
log_file="$state_root/observatory.log"

mkdir -p "$state_root/data"

if test -f "$pid_file"; then
  running_pid=$(sed -n '1p' "$pid_file")
  if test -n "$running_pid" && kill -0 "$running_pid" 2>/dev/null; then
    exit 0
  fi
fi

cd "$install_root"
GB10_BIND="$bind_address" \
GB10_PORT=8787 \
GB10_CONFIG="$install_root/config.json" \
GB10_DATA_ROOT="$state_root/data" \
nohup "$runtime_root/node" server/index.mjs >>"$log_file" 2>&1 9>&- &
observatory_pid=$!
printf '%s\n' "$observatory_pid" >"$pid_file"

attempt=0
while test "$attempt" -lt 20; do
  if curl --fail --silent --max-time 1 "http://$bind_address:8787/healthz" >/dev/null 2>&1; then
    exit 0
  fi
  if ! kill -0 "$observatory_pid" 2>/dev/null; then
    tail -40 "$log_file" >&2 || true
    exit 1
  fi
  attempt=$((attempt + 1))
  sleep 0.25
done

printf '%s\n' "DGX Spark Status Center did not become healthy" >&2
exit 1
