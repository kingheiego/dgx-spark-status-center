# Security

DGX Spark Status Center is deliberately read-only at its HTTP boundary. It has no controls for model loading, cancellation, containers, power, package updates, or host services.

## Exposure model

- Bind to `127.0.0.1` and use an authenticated private overlay such as Tailscale Serve for remote access.
- A Tailnet URL is private network access, not public application authentication. Tailnet access policies remain part of the security boundary.
- Do not expose port `8787` directly to the public internet. The application does not implement user accounts or application-level authentication.
- Do not mount the Docker socket. It is unnecessary and would grant control over the host.
- The optional active-metrics collector accepts loopback URLs only, uses `GET`, follows no redirects, and runs only after a matching live model process is discovered.

## Stored data

History contains aggregate resource values and model display names. It excludes commands, authorization headers, API keys, and credentials. History files are created with mode `0600` and expire according to `historyRetentionDays`.

## Reporting

Please open a private GitHub security advisory on the eventual repository. Do not include credentials, private endpoints, or raw process command lines in a public issue.
