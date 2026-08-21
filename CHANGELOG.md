# Changelog

All notable changes to this project will be documented in this file.

## 0.1.0 — prepared 2026-08-21

### Added

- Passive-first monitoring for NVIDIA DGX Spark unified memory, GPU thermals, power, clocks, PSI pressure, and top memory owners.
- Running-model correlation for SGLang, vLLM, llama.cpp, ds4, and Ollama processes.
- Optional active-only request and queue metrics after a matching live model process is discovered.
- Traditional Chinese and English interfaces with strict black and white themes.
- Responsive desktop and mobile layouts, fullscreen mode, kiosk mode, and manual refresh.
- Server-Sent Events live updates and local 30-day JSONL history.
- Community and Operator profiles from one codebase.
- Native, Docker, rootless, RustDesk kiosk, and private Tailnet deployment guidance.
- GET／HEAD-only HTTP boundary with automated read-only auditing.

### Safety contract

- No model loading, stopping, cancellation, container control, host restart, power, or package-management endpoints.
- No inactive-model probes.
- No Docker socket mount.
- No credentials, authorization headers, or raw process command lines in history.

