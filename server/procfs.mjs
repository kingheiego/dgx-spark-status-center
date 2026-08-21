import fs from "node:fs";
import path from "node:path";

const KIB = 1024;

function readText(filePath) {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return "";
  }
}

function numberOrNull(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

export function parseMemInfo(text) {
  const fields = {};
  for (const line of text.split("\n")) {
    const match = line.match(/^([A-Za-z_()]+):\s+(\d+)/);
    if (match) fields[match[1]] = Number(match[2]) * KIB;
  }
  const totalBytes = fields.MemTotal || 0;
  const availableBytes = fields.MemAvailable ?? fields.MemFree ?? 0;
  const cacheBytes = Math.max(
    0,
    (fields.Buffers || 0) + (fields.Cached || 0) + (fields.SReclaimable || 0) - (fields.Shmem || 0),
  );
  return {
    totalBytes,
    availableBytes,
    usedBytes: Math.max(0, totalBytes - availableBytes),
    freeBytes: fields.MemFree || 0,
    cacheBytes,
    swapTotalBytes: fields.SwapTotal || 0,
    swapFreeBytes: fields.SwapFree || 0,
    swapUsedBytes: Math.max(0, (fields.SwapTotal || 0) - (fields.SwapFree || 0)),
    anonymousBytes: fields.AnonPages || 0,
    mappedBytes: fields.Mapped || 0,
    sharedBytes: fields.Shmem || 0,
  };
}

export function parsePressure(text) {
  const result = { some: null, full: null };
  for (const line of text.trim().split("\n")) {
    const [kind, ...parts] = line.trim().split(/\s+/);
    if (!(kind in result)) continue;
    const values = {};
    for (const part of parts) {
      const [key, value] = part.split("=");
      if (key) values[key] = numberOrNull(value);
    }
    result[kind] = values;
  }
  return result;
}

export function parseCpuStat(text) {
  const line = text.split("\n").find((entry) => entry.startsWith("cpu ")) || "";
  const values = line.trim().split(/\s+/).slice(1).map(Number);
  if (values.length < 4 || values.some((value) => !Number.isFinite(value))) {
    return { total: 0, idle: 0 };
  }
  const idle = (values[3] || 0) + (values[4] || 0);
  return { total: values.reduce((sum, value) => sum + value, 0), idle };
}

export function cpuPercent(previous, current) {
  if (!previous || current.total <= previous.total) return null;
  const totalDelta = current.total - previous.total;
  const idleDelta = Math.max(0, current.idle - previous.idle);
  return Math.max(0, Math.min(100, ((totalDelta - idleDelta) / totalDelta) * 100));
}

export function parseProcessStat(text) {
  const closing = text.lastIndexOf(")");
  const opening = text.indexOf("(");
  if (opening < 0 || closing <= opening) return null;
  const pid = Number(text.slice(0, opening).trim());
  const comm = text.slice(opening + 1, closing);
  const rest = text.slice(closing + 1).trim().split(/\s+/);
  if (!Number.isInteger(pid) || rest.length < 20) return null;
  return {
    pid,
    comm,
    state: rest[0],
    ppid: Number(rest[1]),
    cpuJiffies: Number(rest[11] || 0) + Number(rest[12] || 0),
    startJiffies: Number(rest[19] || 0),
  };
}

function parseStatus(text) {
  const values = {};
  for (const line of text.split("\n")) {
    const match = line.match(/^([A-Za-z]+):\s+([0-9]+)/);
    if (match) values[match[1]] = Number(match[2]);
  }
  return {
    rssBytes: (values.VmRSS || 0) * KIB,
    uid: values.Uid ?? null,
  };
}

function readCmdline(filePath, fallback) {
  try {
    const value = fs.readFileSync(filePath).toString("utf8").replaceAll("\0", " ").trim();
    return value || fallback;
  } catch {
    return fallback;
  }
}

export function listProcesses(procRoot = "/proc", limit = 4096) {
  let entries = [];
  try {
    entries = fs.readdirSync(procRoot, { withFileTypes: true });
  } catch {
    return [];
  }
  const processes = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^\d+$/.test(entry.name)) continue;
    const processRoot = path.join(procRoot, entry.name);
    const stat = parseProcessStat(readText(path.join(processRoot, "stat")));
    if (!stat) continue;
    const status = parseStatus(readText(path.join(processRoot, "status")));
    processes.push({
      ...stat,
      ...status,
      command: readCmdline(path.join(processRoot, "cmdline"), stat.comm),
    });
    if (processes.length >= limit) break;
  }
  return processes;
}

export function readListeningPorts(procRoot = "/proc") {
  const ports = new Set();
  for (const filename of ["tcp", "tcp6"]) {
    const text = readText(path.join(procRoot, "net", filename));
    for (const line of text.split("\n").slice(1)) {
      const columns = line.trim().split(/\s+/);
      if (columns.length < 4 || columns[3] !== "0A") continue;
      const portHex = columns[1]?.split(":").pop();
      const port = Number.parseInt(portHex, 16);
      if (Number.isInteger(port)) ports.add(port);
    }
  }
  return [...ports].sort((a, b) => a - b);
}

export function readThermals(sysRoot = "/sys") {
  const thermalRoot = path.join(sysRoot, "class", "thermal");
  let entries = [];
  try {
    entries = fs.readdirSync(thermalRoot, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("thermal_zone"))
    .map((entry) => {
      const zoneRoot = path.join(thermalRoot, entry.name);
      const raw = Number(readText(path.join(zoneRoot, "temp")).trim());
      return {
        id: entry.name,
        label: readText(path.join(zoneRoot, "type")).trim() || entry.name,
        temperatureC: Number.isFinite(raw) ? raw / 1000 : null,
      };
    })
    .filter((entry) => entry.temperatureC !== null)
    .sort((a, b) => b.temperatureC - a.temperatureC);
}

export function readNetworkTotals(procRoot = "/proc") {
  const text = readText(path.join(procRoot, "net", "dev"));
  const interfaces = [];
  for (const line of text.split("\n").slice(2)) {
    const [namePart, countersPart] = line.split(":");
    if (!namePart || !countersPart) continue;
    const name = namePart.trim();
    const counters = countersPart.trim().split(/\s+/).map(Number);
    if (counters.length < 16 || name === "lo") continue;
    interfaces.push({
      name,
      receiveBytes: counters[0] || 0,
      transmitBytes: counters[8] || 0,
    });
  }
  return interfaces;
}

export function collectProcfs(procRoot = "/proc", sysRoot = "/sys") {
  const uptimeSeconds = Number(readText(path.join(procRoot, "uptime")).split(/\s+/)[0]) || 0;
  const load = readText(path.join(procRoot, "loadavg")).trim().split(/\s+/).slice(0, 3).map(Number);
  return {
    hostname: readText(path.join(procRoot, "sys", "kernel", "hostname")).trim() || "unknown",
    memory: parseMemInfo(readText(path.join(procRoot, "meminfo"))),
    pressure: parsePressure(readText(path.join(procRoot, "pressure", "memory"))),
    cpuStat: parseCpuStat(readText(path.join(procRoot, "stat"))),
    uptimeSeconds,
    loadAverage: load.length === 3 && load.every(Number.isFinite) ? load : [0, 0, 0],
    processes: listProcesses(procRoot),
    listeningPorts: readListeningPorts(procRoot),
    thermals: readThermals(sysRoot),
    network: readNetworkTotals(procRoot),
  };
}
