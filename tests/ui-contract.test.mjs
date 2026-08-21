import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("UI defaults to Traditional Chinese with exact black and white backgrounds", () => {
  const html = read("public/index.html");
  const app = read("public/app.js");
  const css = read("public/styles.css");
  assert.match(html, /<html lang="zh-Hant" data-theme="dark">/);
  assert.match(app, /localStorage\.getItem\("gb10-language-v2"\) \|\| "zh-Hant"/);
  assert.match(css, /--bg: #000000;/);
  assert.match(css, /html\[data-theme="light"\][\s\S]*--bg: #ffffff;/);
  assert.match(css, /body \{[\s\S]*background: var\(--bg\);/);
  assert.doesNotMatch(html, /brand-mark/);
  assert.doesNotMatch(css, /\.brand-mark/);
  assert.match(html, /id="refreshButton"/);
  assert.match(app, /refreshButton.*location\.reload/s);
  assert.match(html, /DGX Spark 狀態中心/);
  const traditionalChinese = app.match(/"zh-Hant": \{([\s\S]*?)\n  \},\n\};/)?.[1] || "";
  for (const conversationalTerm of ["唔", "睇", "做緊", "未有", "看板", "端口"]) {
    assert.equal(traditionalChinese.includes(conversationalTerm), false, `Traditional Chinese UI contains ${conversationalTerm}`);
  }
});

test("public UI contains no chromatic literal colours", () => {
  const source = [read("public/index.html"), read("public/app.js"), read("public/styles.css")].join("\n");
  const hexColours = source.match(/#[0-9a-f]{6}\b/gi) || [];
  for (const colour of hexColours) {
    const [red, green, blue] = [colour.slice(1, 3), colour.slice(3, 5), colour.slice(5, 7)].map((value) => Number.parseInt(value, 16));
    assert.equal(red, green, `${colour} is not grayscale`);
    assert.equal(green, blue, `${colour} is not grayscale`);
  }
});

test("masthead title and description remain on one line at every breakpoint", () => {
  const css = read("public/styles.css");
  assert.match(css, /\.masthead h1\s*\{[^}]*white-space:\s*nowrap/s);
  assert.match(css, /\.lede\s*\{[^}]*white-space:\s*nowrap/s);
  assert.doesNotMatch(css, /@media\s*\(max-width:\s*560px\)[\s\S]*?\.masthead h1\s*\{[^}]*font-size:\s*39px/);
});
