import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { evaluateAlerts, healthFromAlerts } from "../server/alerts.mjs";
import { claimRateLimitedWarning } from "../server/collector.mjs";
import { HistoryStore } from "../server/history.mjs";

const GIB = 1024 ** 3;

function snapshot(overrides = {}) {
  return {
    timestamp: new Date().toISOString(),
    system: {
      cpuPercent: 10,
      memory: { availableBytes: 32 * GIB, usedBytes: 80 * GIB, swapUsedBytes: 0 },
      pressure: { some: { avg10: 0 }, full: { avg10: 0 } },
    },
    gpu: { available: true, temperatureC: 70, utilizationPercent: 20, error: null },
    models: [],
    routes: [],
    alerts: [],
    summary: { health: "healthy", runningRequests: null, queuedRequests: null },
    ...overrides,
  };
}

const thresholds = {
  temperatureWarningC: 85,
  temperatureCriticalC: 92,
  availableMemoryWarningGiB: 16,
  availableMemoryCriticalGiB: 8,
  swapWarningGiB: 2,
  memoryPressureWarning: 0.2,
};

test("alerts classify thermal and unified memory pressure", () => {
  const value = snapshot({
    system: {
      cpuPercent: 50,
      memory: { availableBytes: 6 * GIB, usedBytes: 115 * GIB, swapUsedBytes: 3 * GIB },
      pressure: { some: { avg10: 0.8 }, full: { avg10: 0.1 } },
    },
    gpu: { available: true, temperatureC: 93, utilizationPercent: 99, error: null },
  });
  const alerts = evaluateAlerts(value, thresholds);
  assert.ok(alerts.some((entry) => entry.id === "gpu-temperature" && entry.level === "critical"));
  assert.ok(alerts.some((entry) => entry.id === "memory-available" && entry.level === "critical"));
  assert.equal(healthFromAlerts(alerts), "critical");
});

test("history stores aggregate metrics without commands or credentials", () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "gb10-observatory-history-"));
  const store = new HistoryStore(temporary, 30);
  const value = snapshot({
    models: [{ model: "qwen", engine: "sglang", status: "active", gpuMemoryMiB: 1000, command: "--api-key secret" }],
    alerts: [{ id: "a" }],
    summary: { health: "warning", runningRequests: 1, queuedRequests: 2 },
    gpu: { available: true, temperatureC: 80, utilizationPercent: 50, powerW: 40 },
  });
  store.append(value);
  const [point] = store.readSince(Date.now() - 1000);
  assert.equal(point.activeModels[0].model, "qwen");
  assert.equal(point.runningRequests, 1);
  assert.equal(JSON.stringify(point).includes("secret"), false);
  assert.equal(Object.hasOwn(point.activeModels[0], "command"), false);
});

test("repeated route metric warnings use a strict per-route cooldown", () => {
  const warnings = new Map();
  assert.equal(claimRateLimitedWarning(warnings, "example", 1_000, 300_000), true);
  assert.equal(claimRateLimitedWarning(warnings, "example", 2_000, 300_000), false);
  assert.equal(claimRateLimitedWarning(warnings, "qwen", 2_000, 300_000), true);
  assert.equal(claimRateLimitedWarning(warnings, "example", 301_000, 300_000), true);
});
