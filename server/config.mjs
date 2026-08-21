import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function clamp(value, minimum, maximum, fallback) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.min(maximum, Math.max(minimum, numeric)) : fallback;
}

function normalizeRoute(route, index) {
  if (!route || typeof route !== "object") {
    throw new TypeError(`routes[${index}] must be an object`);
  }
  const id = String(route.id || "").trim();
  if (!/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(id)) {
    throw new TypeError(`routes[${index}].id is invalid`);
  }
  const backendPorts = [...new Set((route.backendPorts || []).map(Number))]
    .filter((port) => Number.isInteger(port) && port > 0 && port < 65536);
  const modelPatterns = (route.modelPatterns || [])
    .map((pattern) => String(pattern).trim())
    .filter(Boolean)
    .slice(0, 16);
  return {
    id,
    label: String(route.label || id).slice(0, 120),
    engine: String(route.engine || "unknown").slice(0, 32),
    backendPorts,
    modelPatterns,
    accent: String(route.accent || "cyan").slice(0, 24),
    metrics: route.metrics && typeof route.metrics === "object" ? {
      url: String(route.metrics.url || "").trim(),
      format: String(route.metrics.format || "prometheus").trim(),
      apiKeyEnv: String(route.metrics.apiKeyEnv || "").trim(),
    } : null,
  };
}

export function loadConfig(environment = process.env) {
  const configuredPath = environment.GB10_CONFIG
    ? path.resolve(environment.GB10_CONFIG)
    : path.join(ROOT, "config.json");
  const fallbackPath = path.join(ROOT, "config.example.json");
  const selectedPath = fs.existsSync(configuredPath) ? configuredPath : fallbackPath;
  const parsed = JSON.parse(fs.readFileSync(selectedPath, "utf8"));
  const collector = parsed.collector || {};
  const thresholds = parsed.thresholds || {};

  return {
    root: ROOT,
    configPath: selectedPath,
    port: clamp(environment.GB10_PORT, 1024, 65535, 8787),
    bindHost: String(environment.GB10_BIND || "127.0.0.1"),
    fixture: environment.GB10_FIXTURE === "1",
    procRoot: path.resolve(environment.GB10_PROC_ROOT || "/proc"),
    sysRoot: path.resolve(environment.GB10_SYS_ROOT || "/sys"),
    dataRoot: path.resolve(environment.GB10_DATA_ROOT || path.join(ROOT, "data")),
    host: {
      displayName: String(parsed.host?.displayName || "DGX Spark").slice(0, 120),
      unifiedMemory: parsed.host?.unifiedMemory !== false,
      expectedMemoryGiB: clamp(parsed.host?.expectedMemoryGiB, 1, 4096, 128),
    },
    collector: {
      intervalMs: clamp(collector.intervalMs, 1000, 60000, 2000),
      commandTimeoutMs: clamp(collector.commandTimeoutMs, 250, 15000, 2500),
      historyIntervalSeconds: clamp(collector.historyIntervalSeconds, 5, 3600, 10),
      historyRetentionDays: clamp(collector.historyRetentionDays, 1, 365, 30),
      activeMetrics: collector.activeMetrics === true,
    },
    thresholds: {
      temperatureWarningC: clamp(thresholds.temperatureWarningC, 40, 120, 85),
      temperatureCriticalC: clamp(thresholds.temperatureCriticalC, 40, 120, 92),
      availableMemoryWarningGiB: clamp(thresholds.availableMemoryWarningGiB, 1, 512, 16),
      availableMemoryCriticalGiB: clamp(thresholds.availableMemoryCriticalGiB, 1, 512, 8),
      swapWarningGiB: clamp(thresholds.swapWarningGiB, 0, 512, 2),
      memoryPressureWarning: clamp(thresholds.memoryPressureWarning, 0, 100, 0.2),
    },
    routes: (parsed.routes || []).map(normalizeRoute),
  };
}

export function publicConfig(config) {
  return {
    host: config.host,
    collector: {
      intervalMs: config.collector.intervalMs,
      historyIntervalSeconds: config.collector.historyIntervalSeconds,
      historyRetentionDays: config.collector.historyRetentionDays,
      activeMetrics: config.collector.activeMetrics,
    },
    thresholds: config.thresholds,
    routes: config.routes.map(({ metrics, ...route }) => ({
      ...route,
      metricsConfigured: Boolean(metrics?.url),
    })),
    safety: {
      readOnly: true,
      passiveFirst: true,
      inactiveRoutesAreNeverProbed: true,
    },
  };
}
