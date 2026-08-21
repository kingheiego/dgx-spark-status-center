# Community and Operator profiles

## Community

`config.example.json` has no configured routes and no model HTTP probes. It automatically shows model engines that are already visible in `/proc`. This is the public, low-assumption edition.

```sh
cp config.example.json config.json
npm start
```

## Operator

`profiles/operator.example.json` demonstrates four generic named routes and active-only request metrics. Copy it to `config.json` and adapt ports and model patterns to the machine.

```sh
cp profiles/operator.example.json config.json
npm start
```

Prometheus metrics support SGLang and vLLM running/queued request gauges. `llama-slots` reports currently processing llama.cpp slots. Some llama.cpp configurations do not expose `/slots`; the dashboard will report the unavailable metric without changing the runtime.

Optional credentials are referenced by environment-variable name only:

```json
"metrics": {
  "url": "http://127.0.0.1:8002/metrics",
  "format": "prometheus",
  "apiKeyEnv": "LOCAL_METRICS_TOKEN"
}
```

The URL must resolve to loopback, redirects are rejected, and the secret value is never included in browser payloads or history.
