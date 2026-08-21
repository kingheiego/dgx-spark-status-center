# DGX Spark deployment

Native systemd mode is the simplest and most accurate option because it can read the host `/proc`, `/sys`, and `nvidia-smi` directly. Docker is supported for users who prefer isolation.

When root access and Docker socket access are unavailable, `deploy/rootless/` provides a user-owned launcher. It uses a bundled Node binary, writes only below the user's home directory, and can be started from an existing user crontab without changing system packages.

For a private Tailnet-only fallback when `tailscale serve` requires root, bind directly to the node's Tailscale IPv4 address:

```sh
GB10_BIND_ADDRESS="$(tailscale ip -4)" deploy/rootless/start.sh
```

Other tailnet devices can then open `http://<tailscale-ip>:8787/`. Traffic remains inside the encrypted tailnet, but this fallback is HTTP at the application layer and relies on tailnet ACLs. Prefer Tailscale Serve HTTPS when an administrator can configure it.

For unattended recovery without root, call the launcher from a minute-level user crontab. The launcher is idempotent and exits immediately while the process is healthy; if boot ordering delays the Tailnet address or the process exits, the next minute retries it.

## Native service

Prerequisites: Node.js 20.12 or newer and a working `nvidia-smi`.

```sh
sudo install -d /opt/gb10-observatory /etc/gb10-observatory
sudo cp -R server public package.json /opt/gb10-observatory/
sudo cp config.example.json /etc/gb10-observatory/config.json
sudo cp deploy/systemd/gb10-observatory.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now gb10-observatory
curl http://127.0.0.1:8787/healthz
```

Use `profiles/operator.example.json` instead of `config.example.json` for named routes and active-only queue metrics.

## Docker Compose

The Compose profile mounts `/proc` and `/sys` read-only, uses host PID/network namespaces for accurate process correlation, and never mounts the Docker socket.

```sh
docker compose up -d --build
curl http://127.0.0.1:8787/healthz
```

The NVIDIA Container Toolkit must make `nvidia-smi` available in the container. If the dashboard reports `nvidia-smi not found`, use native mode or repair the toolkit rather than granting broader container privileges.

## Private access from Mac, Windows, and phone

Keep the app bound to loopback and publish it only inside the authenticated tailnet:

```sh
sudo tailscale serve --bg http://127.0.0.1:8787
tailscale serve status
```

Open the HTTPS URL printed by `tailscale serve status` on any device signed into the same tailnet. Do not use Tailscale Funnel or a public reverse proxy unless application authentication is added first.

## RustDesk background dashboard

Install the project under `/opt/gb10-observatory`, make `scripts/open-kiosk.sh` executable, and copy `deploy/autostart/gb10-observatory.desktop` into the desktop user's `~/.config/autostart/`. It opens `?kiosk=1` after graphical login. This is optional and not required for remote web access.
