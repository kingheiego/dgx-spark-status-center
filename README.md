# DGX Spark Status Center／DGX Spark 狀態中心

**專為無頭 NVIDIA DGX Spark 而設的私人、零干擾狀態中心。**

你可以在手機、Mac 或 Windows 隨時查看統一記憶體、溫度、功耗、模型駐留、請求佇列與系統警示。平台只觀察已在運行的系統與模型，不會喚醒閒置模型，也沒有停止、重啟或關機按鈕。搭配 Tailscale Serve 後，狀態中心可以成為只有獲授權 Tailnet 裝置才能開啟的私人網站，無須將 DGX Spark 暴露於公開互聯網。

**A private, passive-first status center for a headless NVIDIA DGX Spark.**

Check unified memory, thermals, power, resident models, request queues, and alerts from a phone, Mac, or Windows PC. The dashboard observes only what is already running: it does not wake idle models and exposes no model, service, or power controls. With optional Tailscale Serve, it becomes a private website available to authorized devices anywhere without exposing the DGX Spark to the public internet.

This is an independent open-source project and is not affiliated with or endorsed by NVIDIA.

![Read-only](https://img.shields.io/badge/control-read--only-black)
![Passive-first](https://img.shields.io/badge/collector-passive--first-black)
![Node](https://img.shields.io/badge/node-%E2%89%A520.12-black)
![License](https://img.shields.io/badge/license-MIT-black)

![DGX Spark Status Center desktop dashboard with anonymized demonstration data](docs/assets/dashboard-zh-dark.png)

> 上圖與本頁所有截圖使用內建 fixture 示範數據，不包含真實主機、模型或 Tailnet 資料。<br>
> Every screenshot on this page uses built-in fixture data. No real hostname, model deployment, PID, or Tailnet address is shown.

## 一頁看懂什麼？／What can you understand at a glance?

<table>
  <tr>
    <td width="40%"><img src="docs/assets/unified-memory.png" alt="Unified memory card showing one physical memory pool"></td>
    <td><strong>統一記憶體／Unified memory</strong><br><br>不把 GPU 分配與系統 RAM 相加。圖中 <code>86.7 GiB</code> 是單一實體資源池的已使用量；<code>35.0 GiB</code> 是系統估計可立即使用的量。<br><br>GPU allocation is never added on top of system RAM. <code>86.7 GiB</code> is used from one physical pool; <code>35.0 GiB</code> is the amount Linux estimates is readily available.</td>
  </tr>
  <tr>
    <td><img src="docs/assets/active-model.png" alt="Active model card showing engine, allocation, context, capacity, running and queued requests"></td>
    <td><strong>模型駐留與佇列／Model residency and queue</strong><br><br>將模型名稱、引擎、PID、GPU 分配、上下文長度、並行容量及排隊情況放在一起，不必從一堆程序名稱猜測哪個模型在工作。<br><br>Model name, engine, PID, allocation, context, concurrency, running requests, and queue depth are correlated in one place.</td>
  </tr>
  <tr>
    <td><img src="docs/assets/thermals.png" alt="GPU thermal and power card"></td>
    <td><strong>溫度與電力／Thermals and power</strong><br><br>同時顯示 GPU 溫度、使用率、功耗、SM 時脈與 Linux thermal zones，可快速分辨模型是正在忙碌、排隊，還是只駐留於記憶體。<br><br>Temperature, utilization, power, SM clock, and Linux thermal zones help distinguish active work from an idle-but-resident model.</td>
  </tr>
</table>

### 所有模型路徑／All configured model routes

![Model route board showing active, gateway and standby routes](docs/assets/model-routes.png)

狀態卡將活躍、僅有入口及待命路徑分開。待命路徑只從系統程序與監聽連接埠判定，平台不會為了檢查而喚醒模型。<br>
Route cards separate active, gateway-only, and standby states. Standby routes are inferred from processes and listeners; they are not contacted just to make the dashboard look alive.

### 30 日本機趨勢／Local 30-day trends

![Resource trend chart for memory, GPU and temperature](docs/assets/resource-trends.png)

趨勢記錄只保存彙總資源值與模型顯示名稱，不保存指令、Authorization header、API key 或完整程序參數。<br>
History stores aggregate resource values and model display names only—never commands, authorization headers, API keys, or raw process arguments.

### 數據應如何理解？／How should the numbers be read?

| 指標／Metric | 代表什麼／Meaning |
| --- | --- |
| **已使用／Used** | Linux 統一記憶體池的當前使用量／Current use of the single Linux unified-memory pool. |
| **可用／Available** | Linux 估計可在不大幅使用 swap 下提供給新工作的量／Linux estimate of memory readily available to new work. |
| **快取／Cache** | 可在需要時回收的檔案快取；不等於永久被佔用／File cache that can usually be reclaimed under pressure. |
| **交換空間／Swap** | 過高可表示記憶體壓力／Sustained growth can indicate memory pressure. |
| **PSI · 10s** | 最近 10 秒內任務因記憶體壓力而停頓的比例／Share of recent time tasks stalled on memory pressure. |
| **GPU 記憶體分配／GPU allocation** | 引擎報告給該模型的分配；它是統一池的一部分，不另行相加／Engine-reported allocation inside the same unified pool, not extra VRAM. |
| **上下文／Context** | 模型服務設定的 token 上限／Configured token context limit. |
| **並行容量／Capacity** | 引擎可同時處理的最大請求數／Maximum requests the engine can process concurrently. |
| **執行中／Running** | 目前正在產生結果的請求／Requests currently being processed. |
| **排隊中／Queued** | 正在等待容量的請求；長時間不為零代表已出現積壓／Requests waiting for capacity; persistent values indicate backlog. |

## 為何這個項目不只是另一個 Dashboard？／Why is this different?

| 一般監察面板 | DGX Spark 狀態中心 |
| --- | --- |
| 顯示 CPU、GPU 與 RAM 圖表 | 同時說明正在運行的模型、引擎、PID、記憶體分配與佇列 |
| 把系統 RAM 與 GPU VRAM 視為兩個資源池 | 將 GB10 視為單一 CPU／GPU 統一記憶體池，避免重複計算 |
| 定時請求每個已設定的模型端點 | 只在發現活躍模型程序後才讀取可選指標 |
| 監察與遠端控制混在同一介面 | 固定為 GET／HEAD 唯讀邊界，沒有主機或模型控制功能 |
| 只在 DGX 本機瀏覽器開啟 | 可透過私人 Tailnet 在手機、Mac 與 Windows 使用，適合無頭主機 |

It combines DGX Spark-aware unified-memory accounting, running-model attribution, a passive-first collector, a hard read-only HTTP boundary, and private cross-device access. Each feature exists elsewhere; this safety-focused combination is the product.

## Why it exists

DGX Spark has one CPU/GPU unified memory pool. Generic GPU dashboards can show `N/A` for total VRAM or tempt users to add GPU allocation to system RAM, which double-counts the same physical pool. The status center makes the relationship explicit and correlates already-running model processes with SGLang, vLLM, llama.cpp, ds4, and Ollama.

## 主要賣點／Core benefits

- **一眼看懂／Understand at a glance**：記憶體、溫度、功耗、模型、佇列與警示集中在同一頁。
- **模型資源配對／Model attribution**：配對模型程序、GPU 分配、引擎與服務路徑。
- **零干擾／Passive-first**：不會為了監察而喚醒閒置模型。
- **統一記憶體真相／Unified-memory truth**：不會把同一個 CPU／GPU 資源池重複計算。
- **私人跨裝置／Private anywhere access**：透過 Tailnet 從 Mac、Windows、iOS 或 Android 開啟同一頁面。
- **唯讀安全／Read-only safety**：沒有關機、重啟、停止模型或更新系統按鈕。

## 功能／Features

- Unified-memory truth: used, available, cache, swap, PSI pressure, and per-model GPU allocation.
- GPU temperature, utilization, power, clock, and Linux thermal zones.
- Active model, engine, context, concurrency capacity, running requests, and queue depth where the engine exposes metrics.
- Community auto-discovery plus a richer named-route Operator profile.
- Server-Sent Events live updates and local JSONL history with 30-day retention.
- Responsive interface with Traditional Chinese as the default, English switching, strict black/white themes, fullscreen, and `?kiosk=1` mode.
- Dependency-free Node runtime and GET/HEAD-only HTTP API.

## Quick start

Requirements: Linux, Node.js 20.12+, and `nvidia-smi` for GPU data.

```sh
cp config.example.json config.json
npm start
```

Or run the same setup as one command after cloning:

```sh
cp -n config.example.json config.json && npm start
```

Open `http://127.0.0.1:8787`. No `npm install` is required.

For a visual demo on any development computer:

```sh
npm run fixture
```

## Two editions, one codebase

- **Community** uses `config.example.json`: no fixed routes and no model HTTP probes. It discovers only processes that are already running.
- **Operator** uses `profiles/operator.example.json`: named routes plus optional active-only SGLang/vLLM/llama.cpp request metrics.

See [profile configuration](docs/PROFILES.md), [DGX deployment](docs/DGX_DEPLOYMENT.md), and [architecture](docs/ARCHITECTURE.md).

## 私人跨裝置使用／Private access from anywhere

將狀態中心綁定在 `127.0.0.1`，再使用 Tailscale Serve 將它發佈至你的私人 Tailnet。你便可以從任何已獲授權的 Mac、Windows、iOS 或 Android 裝置開啟同一個 HTTPS 網址。這不是公開網站；未加入 Tailnet 或未獲存取權限的人無法開啟。

Keep the app on `127.0.0.1`, then publish it inside your private tailnet with Tailscale Serve. The resulting HTTPS address works across authorized Mac, Windows, iOS, and Android devices. It is not a public website and does not require opening the dashboard port to the internet.

```mermaid
flowchart LR
    P["Phone / 手機"] --> T["Private Tailnet"]
    M["Mac"] --> T
    W["Windows"] --> T
    T --> S["Tailscale Serve / HTTPS"]
    S --> L["127.0.0.1:8787"]
    L --> D["Headless DGX Spark"]
```

<table>
  <tr>
    <td align="center"><img src="docs/assets/mobile-zh-dark.png" width="320" alt="Traditional Chinese mobile dashboard in dark mode"><br><strong>繁體中文黑色模式</strong><br>Traditional Chinese · dark</td>
    <td align="center"><img src="docs/assets/mobile-en-light.png" width="320" alt="English mobile dashboard in light mode"><br><strong>English light mode</strong><br>英文白色模式</td>
  </tr>
</table>

```sh
sudo tailscale serve --bg http://127.0.0.1:8787
tailscale serve status
```

Tailscale is optional: the dashboard works locally or behind another trusted private network. Do **not** use Tailscale Funnel or a public reverse proxy unless application-level authentication is added first.

See the bilingual [private Tailnet deployment guide](docs/TAILNET_ACCESS.md). A kiosk autostart file is also included for displaying the dashboard on the DGX desktop through RustDesk.

<details>
<summary><strong>English desktop interface</strong></summary>

![English desktop interface using anonymized fixture data](docs/assets/dashboard-en-dark.png)

</details>

This project intentionally has no power, restart, model-load, cancel, Docker-control, or update buttons. It is a window into the machine, not a remote-control surface. Read [SECURITY.md](SECURITY.md) before exposing it beyond localhost.

## API

| Endpoint | Purpose |
| --- | --- |
| `GET /healthz` | Liveness and safety mode |
| `GET /api/config` | Sanitized public configuration |
| `GET /api/snapshot` | Latest system snapshot |
| `GET /api/history?range=1h` | Downsampled history (`15m` to `30d`) |
| `GET /api/stream` | Live Server-Sent Events |

All mutation methods return `405`.

## Verification

```sh
npm run verify
```

The suite checks unified-memory parsing, GB10 `nvidia-smi` `N/A` behavior, model/child-process correlation, route passivity, engine metrics, secret-free history, and the GET/HEAD-only boundary.

## Release status

Current release: `v0.1.0`. See [CHANGELOG.md](CHANGELOG.md) for the first-release scope.

## Research basis

The design combines useful ideas without copying source code:

- [NVIDIA DGX Dashboard](https://docs.nvidia.com/dgx/dgx-spark/dgx-dashboard.html) establishes the official hardware-monitoring baseline.
- [NVIDIA DGX Spark known issues](https://docs.nvidia.com/dgx/dgx-spark/known-issues.html) documents iGPU `nvidia-smi` memory limitations.
- [MiaAI-Lab/sparkDash](https://github.com/MiaAI-Lab/sparkDash) demonstrates broad model-engine and queue visibility.
- [niklasfrick/spark-dashboard](https://github.com/niklasfrick/spark-dashboard), [thx0701/dgx-spark-status](https://github.com/thx0701/dgx-spark-status), and [singhangadin/DGX-Spark-Dashboard](https://github.com/singhangadin/DGX-Spark-Dashboard) demonstrate focused DGX Spark dashboards.
- [Beszel](https://github.com/henrygd/beszel) demonstrates approachable history and alerting.
- [SGLang production metrics](https://github.com/sgl-project/sglang/blob/main/docs_new/docs/references/production_metrics.mdx) provides canonical running/queue metric names.
- [Tailscale Serve](https://tailscale.com/docs/reference/tailscale-cli/serve) provides private cross-device publishing.

## License

MIT. See [LICENSE](LICENSE) and [CONTRIBUTING.md](CONTRIBUTING.md).
