#!/usr/bin/env sh
set -eu

install_root="${GB10_INSTALL_ROOT:-$HOME/.local/share/gb10-observatory}"
state_root="${GB10_STATE_ROOT:-$HOME/.local/state/gb10-observatory}"
pid_file="$state_root/observatory.pid"

test -f "$pid_file" || exit 0
observatory_pid=$(sed -n '1p' "$pid_file")
case "$observatory_pid" in
  *[!0-9]*|'') exit 1 ;;
esac

if kill -0 "$observatory_pid" 2>/dev/null; then
  command_line=$(tr '\000' ' ' <"/proc/$observatory_pid/cmdline" 2>/dev/null || true)
  process_cwd=$(readlink "/proc/$observatory_pid/cwd" 2>/dev/null || true)
  if test "$process_cwd" = "$install_root" && printf '%s' "$command_line" | grep -F 'server/index.mjs' >/dev/null; then
    kill "$observatory_pid"
    attempt=0
    while kill -0 "$observatory_pid" 2>/dev/null && test "$attempt" -lt 20; do
      attempt=$((attempt + 1))
      sleep 0.1
    done
    if kill -0 "$observatory_pid" 2>/dev/null; then
      process_cwd=$(readlink "/proc/$observatory_pid/cwd" 2>/dev/null || true)
      command_line=$(tr '\000' ' ' <"/proc/$observatory_pid/cmdline" 2>/dev/null || true)
      if test "$process_cwd" = "$install_root" && printf '%s' "$command_line" | grep -F 'server/index.mjs' >/dev/null; then
        kill -KILL "$observatory_pid"
      else
        printf '%s\n' "Refusing to force-stop an unrelated PID" >&2
        exit 1
      fi
    fi
  else
    printf '%s\n' "Refusing to stop an unrelated PID" >&2
    exit 1
  fi
fi

rm -f "$pid_file"
