import fs from "node:fs";
import path from "node:path";

function dateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function safeHistoryPoint(snapshot) {
  return {
    timestamp: snapshot.timestamp,
    health: snapshot.summary.health,
    memoryUsedBytes: snapshot.system.memory.usedBytes,
    memoryAvailableBytes: snapshot.system.memory.availableBytes,
    swapUsedBytes: snapshot.system.memory.swapUsedBytes,
    memoryPressure: snapshot.system.pressure.some?.avg10 ?? null,
    cpuPercent: snapshot.system.cpuPercent,
    gpuUtilizationPercent: snapshot.gpu.utilizationPercent,
    gpuTemperatureC: snapshot.gpu.temperatureC,
    gpuPowerW: snapshot.gpu.powerW,
    activeModels: snapshot.models.filter((model) => model.status === "active").map((model) => ({
      model: model.model,
      engine: model.engine,
      gpuMemoryMiB: model.gpuMemoryMiB,
    })),
    runningRequests: snapshot.summary.runningRequests,
    queuedRequests: snapshot.summary.queuedRequests,
    alertCount: snapshot.alerts.length,
  };
}

function parseLine(line) {
  try {
    const value = JSON.parse(line);
    return value && typeof value.timestamp === "string" ? value : null;
  } catch {
    return null;
  }
}

function downsample(points, maximum = 900) {
  if (points.length <= maximum) return points;
  const step = points.length / maximum;
  const result = [];
  for (let index = 0; index < maximum; index += 1) {
    result.push(points[Math.floor(index * step)]);
  }
  return result;
}

export class HistoryStore {
  constructor(dataRoot, retentionDays = 30) {
    this.historyRoot = path.join(dataRoot, "history");
    this.retentionDays = retentionDays;
    fs.mkdirSync(this.historyRoot, { recursive: true });
  }

  append(snapshot) {
    const filename = path.join(this.historyRoot, `${dateKey(new Date(snapshot.timestamp))}.jsonl`);
    fs.appendFileSync(filename, `${JSON.stringify(safeHistoryPoint(snapshot))}\n`, { encoding: "utf8", mode: 0o600 });
  }

  cleanup(now = new Date()) {
    const cutoff = new Date(now.getTime() - this.retentionDays * 24 * 60 * 60 * 1000);
    for (const filename of fs.readdirSync(this.historyRoot)) {
      const match = filename.match(/^(\d{4}-\d{2}-\d{2})\.jsonl$/);
      if (!match) continue;
      const fileDate = new Date(`${match[1]}T00:00:00Z`);
      if (fileDate < cutoff) fs.unlinkSync(path.join(this.historyRoot, filename));
    }
  }

  readSince(sinceMs, maximum = 900) {
    const points = [];
    const filenames = fs.readdirSync(this.historyRoot).filter((name) => name.endsWith(".jsonl")).sort();
    for (const filename of filenames) {
      const lines = fs.readFileSync(path.join(this.historyRoot, filename), "utf8").split("\n");
      for (const line of lines) {
        if (!line) continue;
        const point = parseLine(line);
        if (point && Date.parse(point.timestamp) >= sinceMs) points.push(point);
      }
    }
    return downsample(points, maximum);
  }
}
