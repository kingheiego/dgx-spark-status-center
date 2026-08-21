#!/usr/bin/env sh
set -eu

url="${GB10_OBSERVATORY_URL:-http://127.0.0.1:8787/?kiosk=1}"

for browser in chromium-browser chromium google-chrome-stable google-chrome; do
  if command -v "$browser" >/dev/null 2>&1; then
    exec "$browser" --kiosk --no-first-run --disable-session-crashed-bubble "$url"
  fi
done

if command -v xdg-open >/dev/null 2>&1; then
  exec xdg-open "$url"
fi

printf '%s\n' "No supported browser found. Open $url manually." >&2
exit 1
