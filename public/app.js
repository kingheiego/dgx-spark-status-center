const GIB = 1024 ** 3;
const MIB = 1024 ** 2;
const query = new URLSearchParams(location.search);

const translations = {
  en: {
    brandTagline: "Passive system intelligence",
    eyebrow: "Live · read-only · passive-first",
    title: "Know what your Spark is doing.",
    lede: "Memory, thermals, models, queues and alerts—without waking idle models.",
    systemState: "System state",
    unifiedMemory: "Unified memory",
    onePool: "One physical pool",
    used: "used",
    memoryTruth: "GPU allocations overlap system RAM on GB10; they are never added twice.",
    available: "Available",
    cache: "Cache",
    swap: "Swap",
    pressure: "PSI · 10s",
    activeRuntime: "Active runtime",
    noModel: "No heavy model resident",
    passivePromise: "Idle routes remain untouched.",
    engine: "Engine",
    allocation: "GPU allocation",
    context: "Context",
    capacity: "Capacity",
    running: "Running",
    queued: "Queued",
    thermalPower: "Thermal & power",
    gpuTemperature: "GPU temperature",
    gpuLoad: "GPU load",
    power: "Power",
    clock: "SM clock",
    routeBoard: "Model route board",
    activeOf: "active of",
    routeNote: "Standby routes are inferred from processes and listeners. They are not contacted.",
    resourceTrace: "Resource trace",
    memory: "Memory",
    gpu: "GPU",
    temperature: "Temperature",
    collectingHistory: "Collecting history…",
    lastHour: "Last hour · 30-day retention",
    memoryOwners: "Memory owners",
    rssView: "Host RSS",
    events: "Events",
    latestFirst: "Latest first",
    footerSafety: "No model control. No inactive-route probes. No double-counted memory.",
    connecting: "Connecting",
    live: "Live",
    reconnecting: "Reconnecting",
    healthy: "Healthy",
    warning: "Attention",
    critical: "Critical",
    active: "Active",
    starting: "Starting",
    gateway: "Gateway",
    standby: "Standby",
    modelResident: "Model resident",
    maxParallel: "max parallel",
    unknown: "Not exposed",
    routePort: "Port",
    routeLoad: "Run / queue",
    routeMemory: "Allocation",
    noEvents: "No state changes recorded yet.",
    noProcesses: "No process data available.",
    now: "Now",
    ofTotal: "of",
    switchToLight: "Switch to white mode",
    switchToDark: "Switch to black mode",
    refreshPage: "Refresh page",
  },
  "zh-Hant": {
    brandTagline: "統一資源與模型監察平台",
    eyebrow: "即時監察 · 唯讀安全 · 零干擾",
    title: "全面掌握 DGX Spark 的運行狀態",
    lede: "集中監察記憶體、溫度、模型、佇列與警示，不會喚醒閒置模型。",
    systemState: "系統狀態",
    unifiedMemory: "統一記憶體",
    onePool: "單一實體資源池",
    used: "已使用",
    memoryTruth: "GB10 的 GPU 記憶體分配與系統記憶體來自同一資源池，本平台不會重複計算。",
    available: "可用",
    cache: "快取",
    swap: "交換空間",
    pressure: "記憶體壓力 · 10 秒",
    activeRuntime: "目前模型服務",
    noModel: "目前沒有大型模型駐留",
    passivePromise: "閒置模型服務不會受到查詢。",
    engine: "引擎",
    allocation: "GPU 記憶體分配",
    context: "上下文長度",
    capacity: "並行容量",
    running: "執行中",
    queued: "排隊中",
    thermalPower: "溫度與電力",
    gpuTemperature: "GPU 溫度",
    gpuLoad: "GPU 使用率",
    power: "功耗",
    clock: "SM 時脈",
    routeBoard: "模型服務狀態",
    activeOf: "個運行中／共",
    routeNote: "待命服務只根據系統程序及監聽連接埠判定，平台不會主動查詢。",
    resourceTrace: "資源趨勢",
    memory: "記憶體",
    gpu: "GPU",
    temperature: "溫度",
    collectingHistory: "正在累積歷史資料…",
    lastHour: "最近一小時 · 保留 30 日",
    memoryOwners: "記憶體主要佔用者",
    rssView: "實體記憶體用量",
    events: "系統事件",
    latestFirst: "最新事件優先",
    footerSafety: "不控制模型、不查詢閒置服務、不重複計算統一記憶體。",
    connecting: "連線中",
    live: "即時",
    reconnecting: "重新連線中",
    healthy: "正常",
    warning: "需要注意",
    critical: "嚴重警示",
    active: "運行中",
    starting: "載入中",
    gateway: "服務入口",
    standby: "待命",
    modelResident: "模型已駐留",
    maxParallel: "個並行請求",
    unknown: "服務未提供",
    routePort: "連接埠",
    routeLoad: "執行中／排隊中",
    routeMemory: "記憶體分配",
    noEvents: "目前沒有狀態變更。",
    noProcesses: "未能讀取程序資料。",
    now: "現在",
    ofTotal: "共",
    switchToLight: "切換至白色模式",
    switchToDark: "切換至黑色模式",
    refreshPage: "重新整理頁面",
  },
};

const routeColours = {
  cyan: "#f5f5f5",
  blue: "#dcdcdc",
  amber: "#c6c6c6",
  violet: "#adadad",
  green: "#ececec",
  rose: "#d2d2d2",
};

const eventTitlesZhHant = {
  "Observatory online": "狀態中心已上線",
  "Model active": "模型開始運行",
  "Model released": "模型已釋放",
  "Health state changed": "健康狀態已改變",
  "Route state changed": "服務路徑狀態已變更",
  "Active metrics unavailable": "即時指標暫時無法讀取",
  "Collector error": "資料收集器錯誤",
  "Runtime switched": "執行環境已切換",
  "Model ready": "模型已就緒",
};

function eventDetail(value) {
  if (state.language !== "zh-Hant") return value;
  if (value === "Passive collectors started") return "被動式資料收集器已啟動";
  if (value.endsWith(" is no longer resident")) return `${value.replace(/ is no longer resident$/, "")} 已不再駐留`;
  const stateNames = { healthy: "正常", warning: "需要注意", critical: "嚴重警示", active: "運行中", starting: "載入中", gateway: "服務入口", standby: "待命" };
  const transition = value.match(/^(.*?)(?:: )?(healthy|warning|critical|active|starting|gateway|standby) → (healthy|warning|critical|active|starting|gateway|standby)$/);
  if (transition) return `${transition[1] ? `${transition[1]}：` : ""}${stateNames[transition[2]]} → ${stateNames[transition[3]]}`;
  return value.replace("The operation was aborted due to timeout", "讀取逾時");
}

const state = {
  language: localStorage.getItem("gb10-language-v2") || "zh-Hant",
  theme: ["dark", "light"].includes(query.get("theme")) ? query.get("theme") : localStorage.getItem("gb10-theme") || "dark",
  snapshot: null,
  config: null,
  series: [],
  stream: null,
};

const element = (id) => document.getElementById(id);
const t = (key) => translations[state.language]?.[key] || translations.en[key] || key;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatBytes(bytes, digits = 1) {
  if (!Number.isFinite(bytes)) return "—";
  if (Math.abs(bytes) >= GIB) return `${(bytes / GIB).toFixed(digits)} GiB`;
  if (Math.abs(bytes) >= MIB) return `${(bytes / MIB).toFixed(digits)} MiB`;
  return `${Math.round(bytes / 1024)} KiB`;
}

function formatRate(bytes) {
  if (!Number.isFinite(bytes)) return "—";
  if (bytes >= MIB) return `${(bytes / MIB).toFixed(1)} MiB/s`;
  return `${(bytes / 1024).toFixed(0)} KiB/s`;
}

function formatTokens(value) {
  if (!Number.isFinite(value)) return "—";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(value);
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return "—";
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  if (days > 0) return state.language === "zh-Hant" ? `${days}日 ${hours}小時` : `${days}d ${hours}h`;
  const minutes = Math.floor((seconds % 3600) / 60);
  return state.language === "zh-Hant" ? `${hours}小時 ${minutes}分鐘` : `${hours}h ${minutes}m`;
}

function formatTime(value, includeSeconds = false) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(state.language === "zh-Hant" ? "zh-HK" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: includeSeconds ? "2-digit" : undefined,
    hour12: false,
  }).format(date);
}

function setConnection(mode) {
  const dot = element("connectionDot");
  dot.classList.toggle("is-live", mode === "live");
  dot.classList.toggle("is-error", mode === "error");
  element("connectionLabel").textContent = mode === "live" ? t("live") : mode === "error" ? t("reconnecting") : t("connecting");
}

function applyTranslations() {
  document.documentElement.lang = state.language === "zh-Hant" ? "zh-Hant" : "en";
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  element("languageButton").textContent = state.language === "en" ? "繁" : "EN";
  element("languageButton").setAttribute("aria-label", state.language === "en" ? "切換至繁體中文" : "Switch to English");
  element("refreshButton").setAttribute("aria-label", t("refreshPage"));
  element("refreshButton").setAttribute("title", t("refreshPage"));
  updateThemeControl();
  if (state.snapshot) renderSnapshot(state.snapshot);
}

function updateThemeControl() {
  const switchToLight = state.theme === "dark";
  element("themeButton").textContent = switchToLight ? "白" : "黑";
  element("themeButton").setAttribute("aria-label", t(switchToLight ? "switchToLight" : "switchToDark"));
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", state.theme === "dark" ? "#000000" : "#ffffff");
}

function healthLabel(health) {
  return t(["healthy", "warning", "critical"].includes(health) ? health : "warning");
}

function localizedAlert(entry) {
  if (state.language !== "zh-Hant") return entry;
  const value = Number.isFinite(entry.value) ? entry.value : null;
  const messages = {
    "gpu-telemetry": ["無法讀取 GPU 數據", "nvidia-smi 沒有回傳可用資料"],
    "gpu-temperature": [entry.level === "critical" ? "GPU 溫度嚴重過高" : "GPU 溫度偏高", value === null ? entry.detail : `GPU 已達 ${value.toFixed(0)}°C`],
    "memory-available": [entry.level === "critical" ? "統一記憶體餘量嚴重不足" : "統一記憶體餘量偏低", value === null ? entry.detail : `尚餘 ${value.toFixed(1)} GiB 可分配`],
    "swap-used": ["交換空間使用量偏高", value === null ? entry.detail : `${value.toFixed(1)} GiB 正在使用交換空間`],
    "memory-pressure": ["偵測到記憶體壓力", value === null ? entry.detail : `PSI some.avg10 為 ${value.toFixed(2)}`],
    "multi-model-headroom": ["多個大型模型正在共用有限記憶體", entry.detail.replace(/(\d+) models are active with ([0-9.]+) GiB available/, "$1 個模型正在運行，可用記憶體為 $2 GiB")],
    "unowned-gpu-load": ["GPU 高使用率未能配對模型", "請檢查 GPU 程序，或擴充 config.json 內的 modelPatterns"],
  };
  if (messages[entry.id]) return { ...entry, title: messages[entry.id][0], detail: messages[entry.id][1] };
  if (entry.id.startsWith("route-starting-")) return { ...entry, title: entry.title.replace(" is starting", " 正在載入"), detail: "已發現符合的模型程序，但尚未顯示 GPU 記憶體分配" };
  return entry;
}

function renderHealth(snapshot) {
  const health = snapshot.summary.health;
  const lockup = element("healthLockup");
  lockup.dataset.health = health;
  element("healthLabel").textContent = healthLabel(health);
  element("hostLabel").textContent = `${snapshot.host.hostname} · ${formatDuration(snapshot.host.uptimeSeconds)}`;
  const alertRail = element("alertRail");
  if (!snapshot.alerts.length) {
    alertRail.classList.add("is-hidden");
    alertRail.replaceChildren();
    return;
  }
  const first = localizedAlert(snapshot.alerts[0]);
  alertRail.classList.remove("is-hidden");
  alertRail.dataset.level = first.level;
  alertRail.innerHTML = `<strong>${escapeHtml(first.title)}</strong><span>${escapeHtml(first.detail)}</span>`;
}

function renderMemory(snapshot) {
  const memory = snapshot.system.memory;
  const percent = memory.totalBytes > 0 ? (memory.usedBytes / memory.totalBytes) * 100 : 0;
  element("memoryRing").style.setProperty("--value", Math.max(0, Math.min(100, percent)).toFixed(1));
  element("memoryPercent").textContent = `${percent.toFixed(0)}%`;
  element("memoryUsed").textContent = formatBytes(memory.usedBytes);
  element("memoryTotal").textContent = `${t("ofTotal")} ${formatBytes(memory.totalBytes)}`;
  element("memoryAvailable").textContent = formatBytes(memory.availableBytes);
  element("memoryCache").textContent = formatBytes(memory.cacheBytes);
  element("memorySwap").textContent = formatBytes(memory.swapUsedBytes);
  const pressure = snapshot.system.pressure.some?.avg10;
  element("memoryPressure").textContent = Number.isFinite(pressure) ? pressure.toFixed(2) : "—";
}

function renderModel(snapshot) {
  const active = snapshot.models.find((model) => model.status === "active") || snapshot.models.find((model) => model.status === "starting");
  const container = element("activeModel");
  const stats = element("modelStats");
  const status = element("modelStatus");
  if (!active) {
    status.textContent = t("standby");
    status.dataset.status = "standby";
    container.className = "active-model empty-state";
    container.innerHTML = `<span class="model-monogram" aria-hidden="true">∅</span><h3>${escapeHtml(t("noModel"))}</h3><p>${escapeHtml(t("passivePromise"))}</p>`;
    stats.hidden = true;
    return;
  }
  status.textContent = t(active.status);
  status.dataset.status = active.status;
  const monogram = active.engine === "llama.cpp" ? "L" : active.engine === "sglang" ? "SG" : active.engine.slice(0, 2).toUpperCase();
  container.className = "active-model";
  container.innerHTML = `<span class="model-monogram" aria-hidden="true">${escapeHtml(monogram)}</span><h3 title="${escapeHtml(active.model)}">${escapeHtml(active.model)}</h3><p>${escapeHtml(t("modelResident"))} · PID ${active.pid}</p>`;
  stats.hidden = false;
  element("modelEngine").textContent = active.engine;
  element("modelAllocation").textContent = `${(active.gpuMemoryMiB / 1024).toFixed(1)} GiB`;
  element("modelContext").textContent = formatTokens(active.contextTokens);
  element("modelCapacity").textContent = active.capacity ? `${active.capacity} ${t("maxParallel")}` : "—";
  element("modelRunning").textContent = Number.isFinite(active.metrics?.runningRequests) ? active.metrics.runningRequests : "—";
  element("modelQueued").textContent = Number.isFinite(active.metrics?.queuedRequests) ? active.metrics.queuedRequests : "—";
  element("modelRunning").title = active.metrics ? "" : t("unknown");
  element("modelQueued").title = active.metrics ? "" : t("unknown");
}

function renderGpu(snapshot) {
  const gpu = snapshot.gpu;
  element("gpuName").textContent = gpu.name || "NVIDIA GPU";
  element("gpuTemperature").textContent = Number.isFinite(gpu.temperatureC) ? `${gpu.temperatureC.toFixed(0)}°` : "—";
  element("gpuLoad").textContent = Number.isFinite(gpu.utilizationPercent) ? `${gpu.utilizationPercent.toFixed(0)}%` : "—";
  element("gpuPower").textContent = Number.isFinite(gpu.powerW) ? `${gpu.powerW.toFixed(1)} W` : "—";
  element("gpuClock").textContent = Number.isFinite(gpu.smClockMhz) ? `${gpu.smClockMhz.toFixed(0)} MHz` : "—";
  element("heatScaleFill").style.height = `${Math.max(0, Math.min(100, gpu.temperatureC || 0))}%`;
  element("sensorList").innerHTML = snapshot.thermals.slice(0, 4).map((sensor, index) => (
    `<span class="sensor-chip">T${index + 1} · ${sensor.temperatureC.toFixed(1)}°C</span>`
  )).join("");
}

function routeStatusText(status) {
  return t(["active", "starting", "gateway", "standby"].includes(status) ? status : "standby");
}

function renderRoutes(snapshot) {
  const activeCount = snapshot.routes.filter((route) => route.status === "active").length;
  element("activeRouteCount").textContent = activeCount;
  element("routeCount").textContent = snapshot.routes.length;
  element("routeBoard").innerHTML = snapshot.routes.map((route) => {
    const colour = routeColours[route.accent] || routeColours.green;
    const load = Number.isFinite(route.runningRequests) || Number.isFinite(route.queuedRequests)
      ? `${route.runningRequests ?? 0} / ${route.queuedRequests ?? 0}`
      : "— / —";
    const port = route.backendPorts.length ? route.backendPorts.join(", ") : "—";
    const allocation = route.gpuMemoryMiB > 0 ? `${(route.gpuMemoryMiB / 1024).toFixed(1)} GiB` : "—";
    return `<article class="route-card" data-status="${escapeHtml(route.status)}" style="--route-accent:${colour}">
      <div class="route-card-head"><span title="${escapeHtml(route.label)}">${escapeHtml(route.label)}</span><span class="route-state">${escapeHtml(routeStatusText(route.status))}</span></div>
      <span class="route-engine">${escapeHtml(route.engine)}</span>
      <div class="route-detail">
        <span>${escapeHtml(t("routePort"))}<strong>${escapeHtml(port)}</strong></span>
        <span>${escapeHtml(t("routeLoad"))}<strong>${escapeHtml(load)}</strong></span>
        <span>${escapeHtml(t("routeMemory"))}<strong>${escapeHtml(allocation)}</strong></span>
        <span>${escapeHtml(t("capacity"))}<strong>${route.capacity ? escapeHtml(route.capacity) : "—"}</strong></span>
      </div>
    </article>`;
  }).join("");
}

function renderProcesses(snapshot) {
  const processes = snapshot.system.topProcesses || [];
  const container = element("processList");
  if (!processes.length) {
    container.innerHTML = `<div class="event-row"><div class="event-copy"><span>${escapeHtml(t("noProcesses"))}</span></div></div>`;
    return;
  }
  const maximum = Math.max(...processes.map((process) => process.rssBytes), 1);
  container.innerHTML = processes.slice(0, 6).map((process) => {
    const width = Math.max(2, (process.rssBytes / maximum) * 100);
    return `<div class="process-row">
      <div class="process-main">
        <div class="process-name-line"><strong title="${escapeHtml(process.name)}">${escapeHtml(process.name)}</strong><span>PID ${process.pid}</span></div>
        <div class="process-bar"><span style="width:${width.toFixed(1)}%"></span></div>
      </div>
      <span class="process-size">${escapeHtml(formatBytes(process.rssBytes))}</span>
    </div>`;
  }).join("");
}

function renderEvents(snapshot) {
  const events = snapshot.events || [];
  const container = element("eventList");
  if (!events.length) {
    container.innerHTML = `<div class="event-row"><span class="event-marker"></span><div class="event-copy"><span>${escapeHtml(t("noEvents"))}</span></div></div>`;
    return;
  }
  container.innerHTML = events.slice(0, 6).map((event) => `<div class="event-row" data-level="${escapeHtml(event.level)}">
    <span class="event-marker"></span>
    <div class="event-copy"><strong>${escapeHtml(state.language === "zh-Hant" ? eventTitlesZhHant[event.title] || event.title : event.title)}</strong><span title="${escapeHtml(eventDetail(event.detail))}">${escapeHtml(eventDetail(event.detail))}</span><time>${escapeHtml(formatTime(event.timestamp, true))}</time></div>
  </div>`).join("");
}

function historyPoint(snapshot) {
  return {
    timestamp: snapshot.timestamp,
    memoryUsedBytes: snapshot.system.memory.usedBytes,
    gpuUtilizationPercent: snapshot.gpu.utilizationPercent,
    gpuTemperatureC: snapshot.gpu.temperatureC,
  };
}

function addHistoryPoint(point) {
  const timestamp = Date.parse(point.timestamp);
  if (!Number.isFinite(timestamp)) return;
  const withoutDuplicate = state.series.filter((entry) => entry.timestamp !== point.timestamp);
  withoutDuplicate.push(point);
  withoutDuplicate.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  state.series = withoutDuplicate.slice(-900);
}

function chartPoints(points, selector, transform = (value) => value) {
  const values = points.map((point) => transform(point[selector])).map((value) => Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : null);
  const lastIndex = Math.max(1, values.length - 1);
  return values.map((value, index) => value === null ? null : `${(index / lastIndex) * 900},${220 - value * 1.8}`).filter(Boolean).join(" ");
}

function renderChart(snapshot) {
  const points = state.series;
  const empty = element("chartEmpty");
  if (points.length < 2) {
    empty.classList.remove("is-hidden");
    return;
  }
  empty.classList.add("is-hidden");
  const total = snapshot.system.memory.totalBytes || 1;
  const memoryPoints = chartPoints(points, "memoryUsedBytes", (value) => (value / total) * 100);
  const gpuPoints = chartPoints(points, "gpuUtilizationPercent");
  const temperaturePoints = chartPoints(points, "gpuTemperatureC");
  element("memoryLine").setAttribute("points", memoryPoints);
  element("gpuLine").setAttribute("points", gpuPoints);
  element("temperatureLine").setAttribute("points", temperaturePoints);
  const area = memoryPoints ? `M ${memoryPoints.replaceAll(" ", " L ")} L 900 240 L 0 240 Z` : "";
  element("memoryAreaPath").setAttribute("d", area);
  element("chartStart").textContent = formatTime(points[0].timestamp);
  element("chartEnd").textContent = t("now");
}

function renderSnapshot(snapshot) {
  state.snapshot = snapshot;
  addHistoryPoint(historyPoint(snapshot));
  element("lastUpdated").textContent = formatTime(snapshot.timestamp, true);
  setConnection("live");
  renderHealth(snapshot);
  renderMemory(snapshot);
  renderModel(snapshot);
  renderGpu(snapshot);
  renderRoutes(snapshot);
  renderProcesses(snapshot);
  renderEvents(snapshot);
  renderChart(snapshot);
}

async function loadHistory() {
  try {
    const response = await fetch("/api/history?range=1h", { headers: { Accept: "application/json" } });
    if (!response.ok) return;
    const payload = await response.json();
    for (const point of payload.points || []) addHistoryPoint(point);
    if (state.snapshot) renderChart(state.snapshot);
  } catch {
    return;
  }
}

async function loadInitial() {
  try {
    const [configResponse, snapshotResponse] = await Promise.all([
      fetch("/api/config", { headers: { Accept: "application/json" } }),
      fetch("/api/snapshot", { headers: { Accept: "application/json" } }),
    ]);
    if (configResponse.ok) state.config = await configResponse.json();
    if (snapshotResponse.ok) renderSnapshot(await snapshotResponse.json());
  } catch {
    setConnection("error");
  }
  await loadHistory();
}

function connectStream() {
  state.stream?.close();
  setConnection("connecting");
  const stream = new EventSource("/api/stream");
  state.stream = stream;
  stream.addEventListener("snapshot", (event) => {
    try {
      renderSnapshot(JSON.parse(event.data));
    } catch {
      setConnection("error");
    }
  });
  stream.onopen = () => setConnection("live");
  stream.onerror = () => setConnection("error");
}

element("languageButton").addEventListener("click", () => {
  state.language = state.language === "en" ? "zh-Hant" : "en";
  localStorage.setItem("gb10-language-v2", state.language);
  applyTranslations();
});

element("themeButton").addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = state.theme;
  localStorage.setItem("gb10-theme", state.theme);
  updateThemeControl();
});

element("refreshButton").addEventListener("click", () => location.reload());

element("fullscreenButton").addEventListener("click", async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
});

document.documentElement.dataset.theme = state.theme;
if (query.get("kiosk") === "1") document.body.classList.add("kiosk");
window.addEventListener("pagehide", () => state.stream?.close());

applyTranslations();
await loadInitial();
connectStream();
