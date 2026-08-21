import test from "node:test";
import assert from "node:assert/strict";
import { parsePrometheusMetrics, parseLlamaSlots } from "../server/active-metrics.mjs";
import { discoverModels, parseModelCommand } from "../server/models.mjs";
import { parseGpuCsv, parseGpuProcessesCsv } from "../server/nvidia.mjs";
import { parseMemInfo, parsePressure, parseProcessStat } from "../server/procfs.mjs";

test("meminfo reports unified pool without adding GPU allocations", () => {
  const memory = parseMemInfo([
    "MemTotal:       127600748 kB",
    "MemFree:         1044108 kB",
    "MemAvailable:   37457964 kB",
    "Buffers:           63628 kB",
    "Cached:         37419048 kB",
    "SReclaimable:     344800 kB",
    "Shmem:            265092 kB",
    "SwapTotal:      16777212 kB",
    "SwapFree:       16776860 kB",
  ].join("\n"));
  assert.equal(memory.totalBytes, 127600748 * 1024);
  assert.equal(memory.availableBytes, 37457964 * 1024);
  assert.equal(memory.usedBytes, (127600748 - 37457964) * 1024);
  assert.equal(memory.swapUsedBytes, 352 * 1024);
});

test("pressure parser preserves some and full windows", () => {
  const pressure = parsePressure("some avg10=0.14 avg60=0.02 avg300=0.01 total=421087\nfull avg10=0.00 avg60=0.00 avg300=0.00 total=420322\n");
  assert.equal(pressure.some.avg10, 0.14);
  assert.equal(pressure.full.total, 420322);
});

test("process stat parser handles names with spaces", () => {
  const parsed = parseProcessStat("42 (model worker) R 7 0 0 0 0 0 0 0 0 0 100 40 0 0 0 0 0 0 999 0 0");
  assert.equal(parsed.pid, 42);
  assert.equal(parsed.comm, "model worker");
  assert.equal(parsed.ppid, 7);
  assert.equal(parsed.cpuJiffies, 140);
});

test("nvidia CSV supports GB10 N/A memory fields and per-process allocations", () => {
  const gpu = parseGpuCsv("NVIDIA GB10, 76, 58.09, 96, 0, 2457\n");
  assert.deepEqual(gpu, {
    name: "NVIDIA GB10",
    temperatureC: 76,
    powerW: 58.09,
    utilizationPercent: 96,
    memoryUtilizationPercent: 0,
    smClockMhz: 2457,
  });
  const processes = parseGpuProcessesCsv("156251, sglang::scheduler, 77191 MiB\n166708, /app/llama-server, 34124 MiB\n");
  assert.equal(processes[0].usedMemoryMiB, 77191);
  assert.equal(processes[1].pid, 166708);
});

test("model command parser recognises SGLang and llama.cpp capacity", () => {
  const sglang = parseModelCommand("python3 -m sglang.launch_server --served-model-name qwen3.8-27b --port 8002 --context-length 262144 --max-running-requests 2");
  assert.equal(sglang.engine, "sglang");
  assert.equal(sglang.model, "qwen3.8-27b");
  assert.equal(sglang.capacity, 2);
  const llama = parseModelCommand("/app/llama-server --model /models/Example.gguf --alias example-qwen --port 8080 --ctx-size 262144 --parallel 1");
  assert.equal(llama.engine, "llama.cpp");
  assert.equal(llama.model, "example-qwen");
  assert.equal(llama.capacity, 1);
});

test("model discovery assigns child GPU allocation to launcher and leaves inactive routes untouched", () => {
  const processes = [
    { pid: 100, ppid: 1, command: "python3 -m sglang.launch_server --served-model-name qwen3.8-27b --port 8002 --context-length 262144 --max-running-requests 2", comm: "python3", rssBytes: 1_000, cpuJiffies: 5 },
    { pid: 101, ppid: 100, command: "sglang::scheduler", comm: "scheduler", rssBytes: 2_000, cpuJiffies: 9 },
  ];
  const routes = [
    { id: "qwen", label: "Qwen", engine: "sglang", backendPorts: [8002], modelPatterns: ["qwen3.8-27b"], accent: "cyan" },
    { id: "example", label: "Example", engine: "llama.cpp", backendPorts: [8017], modelPatterns: ["example"], accent: "white" },
  ];
  const discovery = discoverModels(processes, [{ pid: 101, processName: "scheduler", usedMemoryMiB: 77191 }], routes, [8002, 8017]);
  assert.equal(discovery.models.length, 1);
  assert.equal(discovery.models[0].gpuMemoryMiB, 77191);
  assert.equal(discovery.models[0].hostRssBytes, 3000);
  assert.equal(discovery.routes[0].status, "active");
  assert.equal(discovery.routes[1].status, "gateway");
});

test("community mode creates routes only for already discovered processes", () => {
  const processes = [{ pid: 10, ppid: 1, command: "/app/llama-server --alias local-model --port 8080 --parallel 1", comm: "llama-server", rssBytes: 500, cpuJiffies: 1 }];
  const discovery = discoverModels(processes, [{ pid: 10, processName: "llama-server", usedMemoryMiB: 12000 }], [], [8080]);
  assert.equal(discovery.routes.length, 1);
  assert.equal(discovery.routes[0].status, "active");
  assert.equal(discovery.routes[0].label, "local-model");
});

test("a specific engine route wins over a generic model-family pattern", () => {
  const processes = [{
    pid: 20,
    ppid: 1,
    command: "/app/llama-server --model /models/Example-Qwen.gguf --alias example-qwen-q4k --port 8080 --parallel 1",
    comm: "llama-server",
    rssBytes: 500,
    cpuJiffies: 1,
  }];
  const routes = [
    { id: "qwen", label: "Qwen", engine: "sglang", backendPorts: [8002], modelPatterns: ["qwen3.8-27b"], accent: "cyan" },
    { id: "example", label: "Example", engine: "llama.cpp", backendPorts: [8017], modelPatterns: ["example-qwen"], accent: "white" },
  ];
  const discovery = discoverModels(processes, [{ pid: 20, processName: "llama-server", usedMemoryMiB: 34000 }], routes, [8002, 8017]);
  assert.equal(discovery.routes[0].status, "gateway");
  assert.equal(discovery.routes[0].activeModelId, null);
  assert.equal(discovery.routes[1].status, "active");
  assert.equal(discovery.routes[1].activeModelId, "llama.cpp:20");
});

test("Prometheus and llama slot metrics map to shared request fields", () => {
  const metrics = parsePrometheusMetrics([
    'sglang:num_running_reqs{model_name="qwen"} 2',
    'sglang:num_queue_reqs{model_name="qwen"} 4',
    'sglang:gen_throughput{model_name="qwen"} 27.5',
  ].join("\n"));
  assert.equal(metrics.runningRequests, 2);
  assert.equal(metrics.queuedRequests, 4);
  assert.equal(metrics.throughputTokensPerSecond, 27.5);
  assert.equal(parseLlamaSlots([{ is_processing: true }, { is_processing: false }]).runningRequests, 1);
});
