function tokenizeCommand(command) {
  return String(command || "").trim().split(/\s+/).filter(Boolean);
}

function flagValue(command, names) {
  const tokens = tokenizeCommand(command);
  for (const name of names) {
    for (let index = 0; index < tokens.length; index += 1) {
      if (tokens[index] === name && tokens[index + 1]) return tokens[index + 1];
      if (tokens[index].startsWith(`${name}=`)) return tokens[index].slice(name.length + 1);
    }
  }
  return null;
}

export function detectEngine(command) {
  const value = String(command || "").toLowerCase();
  if (value.includes("sglang.launch_server") || value.includes("sglang serve")) return "sglang";
  if (value.includes("llama-server") || value.includes("llama_server")) return "llama.cpp";
  if (value.includes("vllm.entrypoints") || /(^|\s)vllm\s+serve(\s|$)/.test(value)) return "vllm";
  if (value.includes("ds4-server") || value.includes("ds4_server")) return "ds4";
  if (value.includes("ollama runner")) return "ollama";
  return null;
}

export function parseModelCommand(command) {
  const engine = detectEngine(command);
  if (!engine) return null;
  const model = flagValue(command, [
    "--served-model-name",
    "--alias",
    "--model",
    "--model-path",
  ]);
  const port = Number(flagValue(command, ["--port"]));
  const context = Number(flagValue(command, ["--context-length", "--max-model-len", "--ctx-size"]));
  const capacity = Number(flagValue(command, ["--max-running-requests", "--parallel", "--max-num-seqs"]));
  return {
    engine,
    model: model || "unknown model",
    port: Number.isInteger(port) && port > 0 ? port : null,
    contextTokens: Number.isFinite(context) && context > 0 ? context : null,
    capacity: Number.isFinite(capacity) && capacity > 0 ? capacity : null,
  };
}

function isDescendant(process, rootPid, byPid) {
  let current = process;
  const visited = new Set();
  while (current && !visited.has(current.pid)) {
    if (current.pid === rootPid) return true;
    visited.add(current.pid);
    current = byPid.get(current.ppid);
  }
  return false;
}

function findModelRoot(pid, rootsByPid, byPid) {
  let current = byPid.get(pid);
  const visited = new Set();
  while (current && !visited.has(current.pid)) {
    if (rootsByPid.has(current.pid)) return rootsByPid.get(current.pid);
    visited.add(current.pid);
    current = byPid.get(current.ppid);
  }
  return null;
}

function routeScore(route, model) {
  const haystack = `${model.model} ${model.command}`.toLowerCase();
  const matchingPatterns = route.modelPatterns
    .map((pattern) => pattern.toLowerCase())
    .filter((pattern) => haystack.includes(pattern));
  const patternScore = matchingPatterns.reduce((longest, pattern) => Math.max(longest, pattern.length), 0);
  const portScore = model.port !== null && route.backendPorts.includes(model.port) ? 1000 : 0;
  const engineScore = route.engine === model.engine ? 100 : 0;
  return patternScore || portScore ? portScore + engineScore + patternScore : 0;
}

export function discoverModels(processes, gpuProcesses, routes, listeningPorts = []) {
  const byPid = new Map(processes.map((process) => [process.pid, process]));
  const roots = processes
    .map((process) => ({ process, parsed: parseModelCommand(process.command) }))
    .filter((entry) => entry.parsed);
  const rootsByPid = new Map(roots.map((entry) => [entry.process.pid, entry]));
  const gpuByRoot = new Map();

  for (const gpuProcess of gpuProcesses) {
    const root = findModelRoot(gpuProcess.pid, rootsByPid, byPid);
    if (!root) continue;
    const current = gpuByRoot.get(root.process.pid) || [];
    current.push(gpuProcess);
    gpuByRoot.set(root.process.pid, current);
  }

  const models = roots.map(({ process, parsed }) => {
    const family = processes.filter((candidate) => isDescendant(candidate, process.pid, byPid));
    const gpuFamily = gpuByRoot.get(process.pid) || [];
    const gpuMemoryMiB = gpuFamily.reduce((sum, entry) => sum + entry.usedMemoryMiB, 0);
    const hostRssBytes = family.reduce((sum, entry) => sum + entry.rssBytes, 0);
    return {
      id: `${parsed.engine}:${process.pid}`,
      pid: process.pid,
      engine: parsed.engine,
      model: parsed.model,
      port: parsed.port,
      contextTokens: parsed.contextTokens,
      capacity: parsed.capacity,
      status: gpuMemoryMiB > 0 ? "active" : "starting",
      gpuMemoryMiB,
      hostRssBytes,
      processCount: family.length,
      cpuJiffies: family.reduce((sum, entry) => sum + entry.cpuJiffies, 0),
      command: process.command,
      metrics: null,
    };
  });

  const listening = new Set(listeningPorts);
  const configuredRoutes = routes.length ? routes : models.map((model, index) => ({
    id: `auto-${model.pid}`,
    label: model.model,
    engine: model.engine,
    backendPorts: model.port ? [model.port] : [],
    modelPatterns: [model.model],
    accent: ["cyan", "green", "amber", "blue"][index % 4],
  }));
  const assignedByRoute = new Map();
  for (const model of models) {
    const matches = configuredRoutes
      .map((route) => ({ route, score: routeScore(route, model) }))
      .filter((entry) => entry.score > 0)
      .sort((left, right) => right.score - left.score);
    const best = matches[0];
    if (!best) continue;
    const current = assignedByRoute.get(best.route.id);
    if (!current || best.score > current.score || model.gpuMemoryMiB > current.model.gpuMemoryMiB) {
      assignedByRoute.set(best.route.id, { model, score: best.score });
    }
  }
  const routeStates = configuredRoutes.map((route) => {
    const model = assignedByRoute.get(route.id)?.model || null;
    const portListening = route.backendPorts.some((port) => listening.has(port));
    let status = "standby";
    if (model?.status === "active") status = "active";
    else if (model) status = "starting";
    else if (portListening) status = "gateway";
    return {
      id: route.id,
      label: route.label,
      engine: route.engine,
      backendPorts: route.backendPorts,
      accent: route.accent,
      status,
      portListening,
      activeModelId: model?.id || null,
      activeModel: model?.model || null,
      gpuMemoryMiB: model?.gpuMemoryMiB || 0,
      capacity: model?.capacity || null,
      runningRequests: model?.metrics?.runningRequests ?? null,
      queuedRequests: model?.metrics?.queuedRequests ?? null,
      throughputTokensPerSecond: model?.metrics?.throughputTokensPerSecond ?? null,
    };
  });

  return { models, routes: routeStates };
}

export function applyMetrics(discovery, routeId, metrics) {
  const route = discovery.routes.find((candidate) => candidate.id === routeId);
  if (!route || route.status !== "active") return discovery;
  route.runningRequests = metrics.runningRequests;
  route.queuedRequests = metrics.queuedRequests;
  route.throughputTokensPerSecond = metrics.throughputTokensPerSecond;
  const model = discovery.models.find((candidate) => candidate.id === route.activeModelId);
  if (model) model.metrics = metrics;
  return discovery;
}
