import { EventEmitter } from "node:events";
import { collectActiveRouteMetrics } from "./active-metrics.mjs";
import { evaluateAlerts, healthFromAlerts } from "./alerts.mjs";
import { createFixtureSnapshot } from "./fixture.mjs";
import { applyMetrics, discoverModels } from "./models.mjs";
import { collectNvidia } from "./nvidia.mjs";
import { collectProcfs, cpuPercent } from "./procfs.mjs";

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function networkSnapshot(previous, current, elapsedSeconds) {
  const previousByName = new Map((previous || []).map((entry) => [entry.name, entry]));
  let receive = 0;
  let transmit = 0;
  for (const entry of current) {
    const before = previousByName.get(entry.name);
    if (!before || elapsedSeconds <= 0) continue;
    receive += Math.max(0, entry.receiveBytes - before.receiveBytes) / elapsedSeconds;
    transmit += Math.max(0, entry.transmitBytes - before.transmitBytes) / elapsedSeconds;
  }
  return {
    receiveBytesPerSecond: receive,
    transmitBytesPerSecond: transmit,
    interfaces: current.length,
  };
}

function sanitizeModels(models) {
  return models.map(({ command: _command, cpuJiffies: _cpuJiffies, ...model }) => model);
}

function topProcesses(processes, maximum = 8) {
  return [...processes]
    .sort((a, b) => b.rssBytes - a.rssBytes)
    .slice(0, maximum)
    .map((process) => ({ pid: process.pid, name: process.comm, rssBytes: process.rssBytes }));
}

function makeEvent(level, title, detail) {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    timestamp: new Date().toISOString(),
    level,
    title,
    detail,
  };
}

export function claimRateLimitedWarning(warnings, key, now = Date.now(), intervalMs = 5 * 60 * 1000) {
  const previous = warnings.get(key);
  if (previous !== undefined && now - previous < intervalMs) return false;
  warnings.set(key, now);
  return true;
}

function deriveEvents(previous, current) {
  if (!previous) return [makeEvent("healthy", "Observatory online", "Passive collectors started")];
  const events = [];
  const previousActive = new Map(previous.models.filter((model) => model.status === "active").map((model) => [model.id, model]));
  const currentActive = new Map(current.models.filter((model) => model.status === "active").map((model) => [model.id, model]));
  for (const [id, model] of currentActive) {
    if (!previousActive.has(id)) events.push(makeEvent("healthy", "Model active", `${model.model} · ${model.engine}`));
  }
  for (const [id, model] of previousActive) {
    if (!currentActive.has(id)) events.push(makeEvent("info", "Model released", `${model.model} is no longer resident`));
  }
  if (previous.summary.health !== current.summary.health) {
    events.push(makeEvent(current.summary.health, "Health state changed", `${previous.summary.health} → ${current.summary.health}`));
  }
  const previousRoutes = new Map(previous.routes.map((route) => [route.id, route.status]));
  for (const route of current.routes) {
    const before = previousRoutes.get(route.id);
    if (before && before !== route.status) events.push(makeEvent("info", "Route state changed", `${route.label}: ${before} → ${route.status}`));
  }
  return events;
}

export class ObservatoryCollector extends EventEmitter {
  constructor(config, historyStore) {
    super();
    this.config = config;
    this.historyStore = historyStore;
    this.latest = null;
    this.events = [];
    this.timer = null;
    this.collecting = false;
    this.tick = 0;
    this.previousCpu = null;
    this.previousNetwork = null;
    this.previousCollectedAt = null;
    this.lastHistoryAt = 0;
    this.metricWarningAt = new Map();
  }

  async collect() {
    if (this.collecting) return this.latest;
    this.collecting = true;
    try {
      if (this.config.fixture) {
        const fixture = createFixtureSnapshot(this.config, this.tick++);
        this.events = [...fixture.events, ...this.events].slice(0, 60);
        fixture.events = this.events;
        this.latest = fixture;
        this.emit("snapshot", fixture);
        return fixture;
      }

      const collectedAt = Date.now();
      const [procfs, nvidia] = await Promise.all([
        Promise.resolve(collectProcfs(this.config.procRoot, this.config.sysRoot)),
        collectNvidia(this.config.collector.commandTimeoutMs),
      ]);
      const elapsedSeconds = this.previousCollectedAt
        ? Math.max(0.001, (collectedAt - this.previousCollectedAt) / 1000)
        : 0;
      const cpu = cpuPercent(this.previousCpu, procfs.cpuStat);
      const discovery = discoverModels(procfs.processes, nvidia.processes, this.config.routes, procfs.listeningPorts);

      if (this.config.collector.activeMetrics) {
        for (const routeState of discovery.routes.filter((route) => route.status === "active")) {
          const routeConfig = this.config.routes.find((route) => route.id === routeState.id);
          if (!routeConfig?.metrics?.url) continue;
          try {
            const metrics = await collectActiveRouteMetrics(routeConfig, Math.min(1500, this.config.collector.commandTimeoutMs));
            if (metrics) applyMetrics(discovery, routeState.id, metrics);
          } catch (error) {
            if (claimRateLimitedWarning(this.metricWarningAt, routeState.id)) {
              this.events.unshift(makeEvent("warning", "Active metrics unavailable", `${routeState.label}: ${String(error.message || error)}`));
            }
          }
        }
      }

      const routes = discovery.routes;
      const models = sanitizeModels(discovery.models);
      const runningValues = routes.map((route) => route.runningRequests).filter(Number.isFinite);
      const queuedValues = routes.map((route) => route.queuedRequests).filter(Number.isFinite);
      const snapshot = {
        timestamp: new Date(collectedAt).toISOString(),
        source: "live",
        host: {
          hostname: procfs.hostname,
          displayName: this.config.host.displayName,
          uptimeSeconds: procfs.uptimeSeconds,
          unifiedMemory: this.config.host.unifiedMemory,
        },
        system: {
          cpuPercent: cpu,
          loadAverage: procfs.loadAverage,
          memory: procfs.memory,
          pressure: procfs.pressure,
          network: networkSnapshot(this.previousNetwork, procfs.network, elapsedSeconds),
          topProcesses: topProcesses(procfs.processes),
        },
        gpu: {
          available: nvidia.available,
          name: nvidia.gpu?.name || "NVIDIA GPU",
          temperatureC: nvidia.gpu?.temperatureC ?? null,
          powerW: nvidia.gpu?.powerW ?? null,
          utilizationPercent: nvidia.gpu?.utilizationPercent ?? null,
          memoryUtilizationPercent: nvidia.gpu?.memoryUtilizationPercent ?? null,
          smClockMhz: nvidia.gpu?.smClockMhz ?? null,
          processAllocationsMiB: sum(nvidia.processes.map((entry) => entry.usedMemoryMiB)),
          processes: nvidia.processes,
          error: nvidia.error,
        },
        thermals: procfs.thermals,
        models,
        routes,
        alerts: [],
        events: this.events,
        summary: {
          health: "healthy",
          activeModels: models.filter((model) => model.status === "active").length,
          configuredRoutes: routes.length,
          gatewayRoutes: routes.filter((route) => route.status === "gateway").length,
          totalModelCapacity: sum(models.map((model) => model.capacity || 0)),
          runningRequests: runningValues.length ? sum(runningValues) : null,
          queuedRequests: queuedValues.length ? sum(queuedValues) : null,
        },
        safety: {
          passiveFirst: true,
          activeMetricsEnabled: this.config.collector.activeMetrics,
          inactiveRoutesProbed: false,
        },
      };
      snapshot.alerts = evaluateAlerts(snapshot, this.config.thresholds);
      snapshot.summary.health = healthFromAlerts(snapshot.alerts);
      const newEvents = deriveEvents(this.latest, snapshot);
      this.events = [...newEvents, ...this.events].slice(0, 60);
      snapshot.events = this.events;
      this.latest = snapshot;
      this.previousCpu = procfs.cpuStat;
      this.previousNetwork = procfs.network;
      this.previousCollectedAt = collectedAt;

      const historyEveryMs = this.config.collector.historyIntervalSeconds * 1000;
      if (collectedAt - this.lastHistoryAt >= historyEveryMs) {
        this.historyStore.append(snapshot);
        this.lastHistoryAt = collectedAt;
      }
      this.emit("snapshot", snapshot);
      return snapshot;
    } finally {
      this.collecting = false;
    }
  }

  async start() {
    await this.collect();
    this.timer = setInterval(() => {
      this.collect().catch((error) => {
        this.events.unshift(makeEvent("critical", "Collector error", String(error.message || error)));
        this.events = this.events.slice(0, 60);
      });
    }, this.config.collector.intervalMs);
    this.timer.unref();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
