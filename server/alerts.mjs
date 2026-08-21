const GIB = 1024 ** 3;

function alert(id, level, title, detail, value = null) {
  return { id, level, title, detail, value };
}

export function evaluateAlerts(snapshot, thresholds) {
  const alerts = [];
  const availableGiB = snapshot.system.memory.availableBytes / GIB;
  const swapUsedGiB = snapshot.system.memory.swapUsedBytes / GIB;
  const pressure = snapshot.system.pressure.some?.avg10 || 0;
  const gpuTemperature = snapshot.gpu.temperatureC;

  if (!snapshot.gpu.available) {
    alerts.push(alert("gpu-telemetry", "warning", "GPU telemetry unavailable", snapshot.gpu.error || "nvidia-smi did not return data"));
  }
  if (gpuTemperature !== null && gpuTemperature >= thresholds.temperatureCriticalC) {
    alerts.push(alert("gpu-temperature", "critical", "GPU temperature critical", `GPU reached ${gpuTemperature.toFixed(0)}°C`, gpuTemperature));
  } else if (gpuTemperature !== null && gpuTemperature >= thresholds.temperatureWarningC) {
    alerts.push(alert("gpu-temperature", "warning", "GPU temperature elevated", `GPU reached ${gpuTemperature.toFixed(0)}°C`, gpuTemperature));
  }
  if (availableGiB <= thresholds.availableMemoryCriticalGiB) {
    alerts.push(alert("memory-available", "critical", "Unified memory headroom critical", `${availableGiB.toFixed(1)} GiB remains allocatable`, availableGiB));
  } else if (availableGiB <= thresholds.availableMemoryWarningGiB) {
    alerts.push(alert("memory-available", "warning", "Unified memory headroom low", `${availableGiB.toFixed(1)} GiB remains allocatable`, availableGiB));
  }
  if (swapUsedGiB >= thresholds.swapWarningGiB && thresholds.swapWarningGiB > 0) {
    alerts.push(alert("swap-used", "warning", "Swap use is elevated", `${swapUsedGiB.toFixed(1)} GiB is in swap`, swapUsedGiB));
  }
  if (pressure >= thresholds.memoryPressureWarning) {
    alerts.push(alert("memory-pressure", "warning", "Memory pressure detected", `PSI some.avg10 is ${pressure.toFixed(2)}`, pressure));
  }
  const activeModels = snapshot.models.filter((model) => model.status === "active");
  if (activeModels.length > 1 && availableGiB < thresholds.availableMemoryWarningGiB * 1.5) {
    alerts.push(alert("multi-model-headroom", "warning", "Multiple heavy runtimes share limited headroom", `${activeModels.length} models are active with ${availableGiB.toFixed(1)} GiB available`, activeModels.length));
  }
  if ((snapshot.gpu.utilizationPercent || 0) >= 80 && activeModels.length === 0) {
    alerts.push(alert("unowned-gpu-load", "warning", "High GPU load has no recognised model owner", "Inspect the GPU process list or extend modelPatterns in config.json"));
  }
  for (const route of snapshot.routes) {
    if (route.status === "starting") {
      alerts.push(alert(`route-starting-${route.id}`, "info", `${route.label} is starting`, "A matching model process exists but no GPU allocation is visible yet"));
    }
  }
  return alerts;
}

export function healthFromAlerts(alerts) {
  if (alerts.some((entry) => entry.level === "critical")) return "critical";
  if (alerts.some((entry) => entry.level === "warning")) return "warning";
  return "healthy";
}
