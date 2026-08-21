function metricValue(text, names) {
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = text.match(new RegExp(`^${escaped}(?:\\{[^}]*\\})?\\s+([-+0-9.eE]+)$`, "m"));
    if (match) {
      const numeric = Number(match[1]);
      if (Number.isFinite(numeric)) return numeric;
    }
  }
  return null;
}

export function parsePrometheusMetrics(text) {
  return {
    runningRequests: metricValue(text, [
      "sglang:num_running_reqs",
      "vllm:num_requests_running",
      "vllm:num_requests_running_per_engine",
    ]),
    queuedRequests: metricValue(text, [
      "sglang:num_queue_reqs",
      "vllm:num_requests_waiting",
      "vllm:num_requests_waiting_per_engine",
    ]),
    throughputTokensPerSecond: metricValue(text, [
      "sglang:gen_throughput",
      "vllm:generation_token_throughput",
    ]),
    cacheUsagePercent: metricValue(text, [
      "vllm:gpu_cache_usage_perc",
      "sglang:cache_hit_rate",
    ]),
  };
}

export function parseLlamaSlots(value) {
  const slots = Array.isArray(value) ? value : value?.slots;
  if (!Array.isArray(slots)) throw new TypeError("llama slots payload is not an array");
  const running = slots.filter((slot) => slot?.is_processing === true || slot?.state === "processing").length;
  return {
    runningRequests: running,
    queuedRequests: null,
    throughputTokensPerSecond: null,
    cacheUsagePercent: null,
  };
}

function safeLoopbackUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (!["http:", "https:"].includes(parsed.protocol)) throw new TypeError("metrics URL must use HTTP(S)");
  if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(parsed.hostname)) {
    throw new TypeError("metrics URL must target loopback");
  }
  return parsed;
}

export async function collectActiveRouteMetrics(route, timeoutMs = 1500, environment = process.env) {
  if (!route.metrics?.url) return null;
  const url = safeLoopbackUrl(route.metrics.url);
  const headers = { Accept: route.metrics.format === "llama-slots" ? "application/json" : "text/plain" };
  if (route.metrics.apiKeyEnv) {
    const secret = environment[route.metrics.apiKeyEnv];
    if (!secret) throw new Error(`missing metrics credential env ${route.metrics.apiKeyEnv}`);
    headers.Authorization = `Bearer ${secret}`;
  }
  const response = await fetch(url, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(timeoutMs),
    redirect: "error",
  });
  if (!response.ok) throw new Error(`metrics endpoint returned HTTP ${response.status}`);
  if (route.metrics.format === "llama-slots") return parseLlamaSlots(await response.json());
  return parsePrometheusMetrics(await response.text());
}
