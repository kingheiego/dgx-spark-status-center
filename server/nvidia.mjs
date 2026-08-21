import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

function parseNumeric(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed || /^\[?N\/A\]?$/i.test(trimmed) || /^not supported$/i.test(trimmed)) return null;
  const numeric = Number.parseFloat(trimmed.replace(/[^0-9+-.]/g, ""));
  return Number.isFinite(numeric) ? numeric : null;
}

export function parseGpuCsv(text) {
  const line = text.trim().split("\n").find(Boolean);
  if (!line) return null;
  const [name, temperature, power, utilization, memoryUtilization, smClock] = line.split(",").map((value) => value.trim());
  return {
    name: name || "NVIDIA GPU",
    temperatureC: parseNumeric(temperature),
    powerW: parseNumeric(power),
    utilizationPercent: parseNumeric(utilization),
    memoryUtilizationPercent: parseNumeric(memoryUtilization),
    smClockMhz: parseNumeric(smClock),
  };
}

export function parseGpuProcessesCsv(text) {
  return text.trim().split("\n").filter(Boolean).map((line) => {
    const [pid, processName, usedMemory] = line.split(",").map((value) => value.trim());
    return {
      pid: Number(pid),
      processName: processName || "unknown",
      usedMemoryMiB: parseNumeric(usedMemory) || 0,
    };
  }).filter((entry) => Number.isInteger(entry.pid));
}

async function runNvidiaSmi(args, timeoutMs) {
  const { stdout } = await execFileAsync("nvidia-smi", args, {
    timeout: timeoutMs,
    maxBuffer: 1024 * 1024,
    windowsHide: true,
  });
  return stdout;
}

export async function collectNvidia(timeoutMs = 2500) {
  try {
    const [gpuText, processText] = await Promise.all([
      runNvidiaSmi([
        "--query-gpu=name,temperature.gpu,power.draw,utilization.gpu,utilization.memory,clocks.current.sm",
        "--format=csv,noheader,nounits",
      ], timeoutMs),
      runNvidiaSmi([
        "--query-compute-apps=pid,process_name,used_gpu_memory",
        "--format=csv,noheader,nounits",
      ], timeoutMs).catch(() => ""),
    ]);
    return {
      available: true,
      gpu: parseGpuCsv(gpuText),
      processes: parseGpuProcessesCsv(processText),
      error: null,
    };
  } catch (error) {
    return {
      available: false,
      gpu: null,
      processes: [],
      error: error?.code === "ENOENT" ? "nvidia-smi not found" : String(error?.message || error),
    };
  }
}
