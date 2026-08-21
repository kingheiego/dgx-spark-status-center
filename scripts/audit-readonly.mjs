import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const runtimeRoots = [path.join(root, "server"), path.join(root, "public")];
const banned = [
  /execFile(?:Sync)?\([^\n]*["'](?:docker|systemctl|shutdown|reboot|poweroff|kill|pkill|killall)["']/i,
  /spawn(?:Sync)?\([^\n]*["'](?:docker|systemctl|shutdown|reboot|poweroff|kill|pkill|killall)["']/i,
  /method\s*:\s*["'](?:POST|PUT|PATCH|DELETE)["']/i,
  /fetch\([^\n]+\{[^}]*method\s*:\s*["'](?:POST|PUT|PATCH|DELETE)["']/i,
];

function filesUnder(directory) {
  const result = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...filesUnder(target));
    else if (/\.(?:mjs|js|html|css)$/.test(entry.name)) result.push(target);
  }
  return result;
}

const failures = [];
for (const file of runtimeRoots.flatMap(filesUnder)) {
  const source = fs.readFileSync(file, "utf8");
  for (const pattern of banned) {
    if (pattern.test(source)) failures.push(`${path.relative(root, file)} matched ${pattern}`);
  }
}

const serverSource = fs.readFileSync(path.join(root, "server", "index.mjs"), "utf8");
const collectorSource = fs.readFileSync(path.join(root, "server", "collector.mjs"), "utf8");
if (!serverSource.includes('["GET", "HEAD"].includes(request.method)')) {
  failures.push("server/index.mjs does not enforce the GET/HEAD allowlist");
}
if (!collectorSource.includes("inactiveRoutesProbed: false")) {
  failures.push("collector safety evidence is missing from the public snapshot");
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("read-only audit passed");
