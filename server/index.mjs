import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ObservatoryCollector } from "./collector.mjs";
import { loadConfig, publicConfig } from "./config.mjs";
import { HistoryStore } from "./history.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_ROOT = path.join(ROOT, "public");
const MIME = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".ico", "image/x-icon"],
]);

const config = loadConfig();
const history = new HistoryStore(config.dataRoot, config.collector.historyRetentionDays);
const collector = new ObservatoryCollector(config, history);
const sseClients = new Set();

function securityHeaders(response) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "SAMEORIGIN");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  response.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'self'",
  );
}

function json(response, status, value, method = "GET") {
  const body = Buffer.from(JSON.stringify(value));
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": body.length,
    "Cache-Control": "no-store",
  });
  if (method !== "HEAD") response.end(body);
  else response.end();
}

function parseRange(value) {
  const ranges = {
    "15m": 15 * 60 * 1000,
    "1h": 60 * 60 * 1000,
    "6h": 6 * 60 * 60 * 1000,
    "24h": 24 * 60 * 60 * 1000,
    "7d": 7 * 24 * 60 * 60 * 1000,
    "30d": 30 * 24 * 60 * 60 * 1000,
  };
  return ranges[value] || ranges["1h"];
}

function serveStatic(request, response, pathname) {
  const requested = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const normalized = path.normalize(requested).replace(/^(\.\.(\/|\\|$))+/, "");
  const filePath = path.join(PUBLIC_ROOT, normalized);
  if (!filePath.startsWith(`${PUBLIC_ROOT}${path.sep}`) && filePath !== path.join(PUBLIC_ROOT, "index.html")) {
    json(response, 404, { error: "not found" }, request.method);
    return;
  }
  let target = filePath;
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) target = path.join(PUBLIC_ROOT, "index.html");
  const body = fs.readFileSync(target);
  response.writeHead(200, {
    "Content-Type": MIME.get(path.extname(target)) || "application/octet-stream",
    "Content-Length": body.length,
    "Cache-Control": target.endsWith("index.html") ? "no-cache" : "public, max-age=300",
  });
  if (request.method !== "HEAD") response.end(body);
  else response.end();
}

function openEventStream(request, response) {
  response.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  response.write("retry: 3000\n\n");
  if (collector.latest) response.write(`event: snapshot\ndata: ${JSON.stringify(collector.latest)}\n\n`);
  const client = { response, heartbeat: setInterval(() => response.write(": keepalive\n\n"), 15000) };
  client.heartbeat.unref();
  sseClients.add(client);
  request.on("close", () => {
    clearInterval(client.heartbeat);
    sseClients.delete(client);
  });
}

collector.on("snapshot", (snapshot) => {
  const frame = `event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`;
  for (const client of sseClients) {
    try {
      client.response.write(frame);
    } catch {
      clearInterval(client.heartbeat);
      sseClients.delete(client);
    }
  }
});

const server = http.createServer((request, response) => {
  securityHeaders(response);
  if (!request.method || !["GET", "HEAD"].includes(request.method)) {
    response.setHeader("Allow", "GET, HEAD");
    json(response, 405, { error: "read-only service: only GET and HEAD are allowed" }, request.method);
    return;
  }
  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
  if (url.pathname === "/healthz") {
    json(response, 200, {
      ok: Boolean(collector.latest),
      service: "dgx-spark-status-center",
      mode: config.fixture ? "fixture" : "live",
      readOnly: true,
      passiveFirst: true,
      timestamp: collector.latest?.timestamp || null,
    }, request.method);
    return;
  }
  if (url.pathname === "/api/config") {
    json(response, 200, publicConfig(config), request.method);
    return;
  }
  if (url.pathname === "/api/snapshot") {
    json(response, collector.latest ? 200 : 503, collector.latest || { error: "collector warming up" }, request.method);
    return;
  }
  if (url.pathname === "/api/history") {
    const since = Date.now() - parseRange(url.searchParams.get("range"));
    json(response, 200, { points: history.readSince(since), range: url.searchParams.get("range") || "1h" }, request.method);
    return;
  }
  if (url.pathname === "/api/stream" && request.method === "GET") {
    openEventStream(request, response);
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    json(response, 404, { error: "API endpoint not found" }, request.method);
    return;
  }
  serveStatic(request, response, url.pathname);
});

async function shutdown() {
  collector.stop();
  for (const client of sseClients) {
    clearInterval(client.heartbeat);
    client.response.end();
  }
  await new Promise((resolve) => server.close(resolve));
}

process.on("SIGINT", () => shutdown().then(() => process.exit(0)));
process.on("SIGTERM", () => shutdown().then(() => process.exit(0)));

history.cleanup();
await collector.start();
server.listen(config.port, config.bindHost, () => {
  console.log(`DGX Spark Status Center listening on http://${config.bindHost}:${config.port} (${config.fixture ? "fixture" : "live"}, read-only)`);
});
