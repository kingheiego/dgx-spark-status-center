# Architecture

```text
/proc + /sys + nvidia-smi
           │
           ▼
  passive collectors ──► model/process correlation
           │                       │
           ├─────────────── optional GET-only metrics
           ▼
  sanitized snapshot ──► JSONL aggregate history
           │
           ├── GET /api/snapshot
           ├── GET /api/history
           └── GET /api/stream (SSE)
                         │
                         ▼
                responsive dashboard
```

The collector treats GB10 memory as one unified physical pool. `nvidia-smi` process allocations are an overlapping attribution view, never a second memory pool to add to system RAM.

Community mode discovers already-running SGLang, vLLM, llama.cpp, ds4, and Ollama processes. Operator mode adds friendly route names and optional engine metrics. An inactive route is never contacted, so observing the system cannot wake a model.

The app writes only its own aggregate history under `GB10_DATA_ROOT`. The HTTP surface accepts only `GET` and `HEAD`.
