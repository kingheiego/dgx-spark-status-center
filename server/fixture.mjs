const GIB = 1024 ** 3;

export function createFixtureSnapshot(config, tick = 0) {
  const wave = Math.sin(tick / 5);
  const temperature = 76 + wave * 2.2;
  const gpuUtilization = Math.max(0, Math.min(100, 91 + wave * 5));
  const availableGiB = 35.4 - wave * 1.1;
  const totalBytes = 121.7 * GIB;
  const availableBytes = availableGiB * GIB;
  const activeRouteId = config.routes[0]?.id || "demo-vllm";
  const gatewayRouteId = config.routes[1]?.id || null;
  const routes = config.routes.map((route) => ({
    id: route.id,
    label: route.label,
    engine: route.engine,
    backendPorts: route.backendPorts,
    accent: route.accent,
    status: route.id === activeRouteId ? "active" : (route.id === gatewayRouteId ? "gateway" : "standby"),
    portListening: route.id === activeRouteId || route.id === gatewayRouteId,
    activeModelId: route.id === activeRouteId ? "vllm:42420" : null,
    activeModel: route.id === activeRouteId ? "Qwen/Qwen3-32B-AWQ" : null,
    gpuMemoryMiB: route.id === activeRouteId ? 77191 : 0,
    capacity: route.id === activeRouteId ? 2 : null,
    runningRequests: route.id === activeRouteId ? 1 : null,
    queuedRequests: route.id === activeRouteId ? 1 : null,
    throughputTokensPerSecond: route.id === activeRouteId ? 27.8 + wave * 2 : null,
  }));
  const snapshot = {
    timestamp: new Date().toISOString(),
    source: "fixture",
    host: {
      hostname: "spark-demo",
      displayName: config.host.displayName,
      uptimeSeconds: 307245,
      unifiedMemory: true,
    },
    system: {
      cpuPercent: 38 + wave * 7,
      loadAverage: [5.22, 4.81, 3.92],
      memory: {
        totalBytes,
        availableBytes,
        usedBytes: totalBytes - availableBytes,
        freeBytes: 1.1 * GIB,
        cacheBytes: 35.8 * GIB,
        swapTotalBytes: 16 * GIB,
        swapFreeBytes: 16 * GIB - 352 * 1024,
        swapUsedBytes: 352 * 1024,
        anonymousBytes: 5.7 * GIB,
        mappedBytes: 1.4 * GIB,
        sharedBytes: 0.26 * GIB,
      },
      pressure: {
        some: { avg10: 0, avg60: 0, avg300: 0, total: 421087 },
        full: { avg10: 0, avg60: 0, avg300: 0, total: 420322 },
      },
      network: {
        receiveBytesPerSecond: 5.8 * 1024 * 1024,
        transmitBytesPerSecond: 1.7 * 1024 * 1024,
        interfaces: 4,
      },
      topProcesses: [
        { pid: 42421, name: "VLLM::EngineCore", rssBytes: 3.4 * GIB },
        { pid: 42420, name: "vllm", rssBytes: 1.9 * GIB },
        { pid: 42422, name: "python3", rssBytes: 1.3 * GIB },
        { pid: 3564, name: "gnome-shell", rssBytes: 216 * 1024 ** 2 },
      ],
    },
    gpu: {
      available: true,
      name: "NVIDIA GB10",
      temperatureC: temperature,
      powerW: 58.1 + wave * 3,
      utilizationPercent: gpuUtilization,
      memoryUtilizationPercent: 0,
      smClockMhz: 2457,
      processAllocationsMiB: 77191,
      processes: [{ pid: 42421, processName: "VLLM::EngineCore", usedMemoryMiB: 77191 }],
      error: null,
    },
    thermals: [
      { id: "thermal_zone0", label: "acpitz", temperatureC: 82.7 + wave },
      { id: "thermal_zone1", label: "acpitz", temperatureC: 78.6 + wave * 0.8 },
      { id: "thermal_zone2", label: "acpitz", temperatureC: 74.8 + wave * 0.6 },
    ],
    models: [{
      id: "vllm:42420",
      pid: 42420,
      engine: "vllm",
      model: "Qwen/Qwen3-32B-AWQ",
      port: 8000,
      contextTokens: 262144,
      capacity: 2,
      status: "active",
      gpuMemoryMiB: 77191,
      hostRssBytes: 6.7 * GIB,
      processCount: 3,
      metrics: {
        runningRequests: 1,
        queuedRequests: 1,
        throughputTokensPerSecond: 27.8 + wave * 2,
        cacheUsagePercent: 41,
      },
    }],
    routes,
    alerts: [],
    events: [
      { id: "fixture-switch", timestamp: new Date(Date.now() - 16 * 60 * 1000).toISOString(), level: "info", title: "Runtime switched", detail: "Standby → Qwen3 32B" },
      { id: "fixture-ready", timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString(), level: "healthy", title: "Model ready", detail: "Qwen3-32B-AWQ · vLLM · port 8000" },
    ],
    summary: {
      health: "healthy",
      activeModels: 1,
      configuredRoutes: routes.length,
      gatewayRoutes: 1,
      totalModelCapacity: 2,
      runningRequests: 1,
      queuedRequests: 1,
    },
    safety: {
      passiveFirst: true,
      activeMetricsEnabled: true,
      inactiveRoutesProbed: false,
    },
  };
  return snapshot;
}
