import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function openPort() {
  const server = net.createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function waitForHealth(url, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${url}/healthz`);
      if (response.ok) return response.json();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  throw new Error("fixture server did not become healthy");
}

test("HTTP surface is live and rejects every mutation method", async (context) => {
  const port = await openPort();
  const dataRoot = fs.mkdtempSync(path.join(os.tmpdir(), "gb10-observatory-server-"));
  const child = spawn(process.execPath, [path.join(ROOT, "server", "index.mjs")], {
    cwd: ROOT,
    env: {
      ...process.env,
      GB10_FIXTURE: "1",
      GB10_PORT: String(port),
      GB10_BIND: "127.0.0.1",
      GB10_DATA_ROOT: dataRoot,
      GB10_CONFIG: path.join(ROOT, "profiles", "operator.example.json"),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  context.after(async () => {
    child.kill("SIGTERM");
    await new Promise((resolve) => child.once("exit", resolve));
  });
  const base = `http://127.0.0.1:${port}`;
  const health = await waitForHealth(base);
  assert.equal(health.readOnly, true);
  assert.equal(health.passiveFirst, true);

  const snapshot = await fetch(`${base}/api/snapshot`).then((response) => response.json());
  assert.equal(snapshot.source, "fixture");
  assert.equal(snapshot.safety.inactiveRoutesProbed, false);

  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    const response = await fetch(`${base}/api/snapshot`, { method });
    assert.equal(response.status, 405, method);
    assert.equal(response.headers.get("allow"), "GET, HEAD");
  }

  const page = await fetch(base).then((response) => response.text());
  assert.match(page, /DGX Spark 狀態中心/);
});
