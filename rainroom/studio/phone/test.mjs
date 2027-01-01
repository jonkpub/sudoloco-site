// Browser test for the embedded SudoLoco phone preview.
// Usage: node test.mjs   (requires Playwright + Chromium from the workstation)
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const here = dirname(fileURLToPath(import.meta.url));
const studio = resolve(here, "..");
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml" };
const server = createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") return res.writeHead(405).end();
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname === "/__phone_test.html") {
    res.writeHead(200, { "content-type": "text/html" });
    return res.end('<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><style>html,body{margin:0;background:#111}iframe{display:block;width:390px;height:827px;border:0}</style><iframe id="phone" src="/phone/dist/index.html"></iframe><script>window.__msgs=[];addEventListener("message",e=>{if(e.data)window.__msgs.push(e.data)});</script>');
  }
  const rel = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  let file = resolve(studio, "." + rel);
  if (!file.startsWith(join(here, "dist") + "/")) return res.writeHead(403).end();
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file)) return res.writeHead(404).end("not found");
  res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const base = "http://127.0.0.1:" + port;

async function loadPlaywright() {
  const candidates = [process.env.PLAYWRIGHT, "playwright"].filter(Boolean);
  for (const candidate of candidates) {
    try {
      return await import(candidate.startsWith("/") ? pathToFileURL(candidate).href : candidate);
    } catch {}
  }
  throw Error("Playwright not found; set PLAYWRIGHT=/path/to/playwright/index.mjs");
}
const { chromium } = await loadPlaywright();
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
let failed = null;
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(30000);
  const errors = [], external = [], consoleErrors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()); });
  page.on("request", (request) => { if (!request.url().startsWith(base) && !request.url().startsWith("data:")) external.push(request.url()); });

  // 1. Standalone document at 390x827: real Activity UI from the WASM app.
  const direct = await browser.newPage({ viewport: { width: 390, height: 827 }, deviceScaleFactor: 2 });
  direct.setDefaultTimeout(30000);
  const directErrors = [], directExternal = [];
  direct.on("pageerror", (error) => directErrors.push(error.message));
  direct.on("request", (request) => { if (!request.url().startsWith(base) && !request.url().startsWith("data:")) directExternal.push(request.url()); });
  await direct.goto(base + "/phone/dist/index.html", { waitUntil: "load" });
  await direct.waitForFunction(() => window.sudolocoPhone?.screen === "pending");
  await direct.waitForFunction(() => document.querySelector("[data-rune-a11y]")?.innerText.includes("pacman -Syu --noconfirm"));
  const directState = await direct.evaluate(() => {
    const canvas = document.querySelector("[data-rune-canvas]");
    const box = canvas.getBoundingClientRect();
    return {
      screen: window.sudolocoPhone.preview_screen(),
      text: document.querySelector("[data-rune-a11y]").innerText,
      width: box.width,
      height: box.height,
      wasm: performance.getEntriesByType("resource").some((r) => r.name.endsWith("/phone/dist/phone_bg.wasm")),
    };
  });
  assert.equal(directState.screen, "pending");
  assert.equal(directState.width, 390);
  assert.equal(directState.height, 827);
  assert.ok(directState.wasm, "phone_bg.wasm loaded relative to index.html");
  for (const word of ["Activity", "Approval · workstation", "pacman -Syu --noconfirm", "Approve", "Decline", "Live Peek"]) assert.ok(directState.text.includes(word), "Activity UI missing " + word);
  assert.deepEqual(directErrors, []);
  assert.deepEqual(directExternal, []);
  if (process.env.SHOT) await direct.screenshot({ path: process.env.SHOT });
  console.log("standalone Activity UI: PASS");
  await direct.close();

  // 2. Embedded 390x827 same-origin iframe + postMessage bridge.
  await page.goto(base + "/__phone_test.html", { waitUntil: "load" });
  const frame = page.frames().find((f) => f.url().endsWith("/phone/dist/index.html"));
  assert.ok(frame, "iframe loaded");
  await frame.waitForFunction(() => window.sudolocoPhone?.screen === "pending");
  const messages = () => page.evaluate(() => window.__msgs.slice());
  const waitMessage = async (predicate, label) => {
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline) {
      const found = (await messages()).find(predicate);
      if (found) return found;
      await page.waitForTimeout(80);
    }
    throw Error("timed out waiting for message: " + label + " got " + JSON.stringify(await messages()));
  };
  await waitMessage((m) => m.phone === "ready", "ready");
  await waitMessage((m) => m.sudoloco === "pending", "pending screen");
  const send = (message) => page.evaluate((msg) => { document.getElementById("phone").contentWindow.postMessage(msg, location.origin); }, message);
  const text = () => frame.evaluate(() => document.querySelector("[data-rune-a11y]")?.innerText || "");
  const press = async (x, y) => {
    const box = await page.locator("#phone").boundingBox();
    await page.mouse.click(box.x + x, box.y + y);
  };
  const waitScreen = async (name) => {
    await frame.waitForFunction((s) => window.sudolocoPhone.screen === s, name);
    await waitMessage((m) => m.sudoloco === name, name + " screen");
  };

  // Link: switches to the guest-setup pending request (forwarding toggle).
  await send({ kind: "link", value: "" });
  await frame.waitForFunction(() => document.querySelector("[data-rune-a11y]")?.innerText.includes("loco toggle --forward true"));
  await waitScreen("pending");
  assert.ok((await text()).includes("Forward notifications?"));

  // Approve via a real pointer click in the canvas: emits allow + screen approved.
  await press(83, 540);
  await waitMessage((m) => m.phone === "allow", "allow action");
  await waitScreen("approved");
  console.log("approval via pointer click: PASS");

  // Forwarded notification: merges into Activity and shows a toast.
  await send({ phone: "event", kind: "notice", value: "Mail · 2 new messages" });
  await frame.waitForFunction(() => document.querySelector("[data-rune-a11y]")?.innerText.includes("2 new messages"));
  console.log("forwarded notification: PASS");

  // Settings + shell: parent supplies host output.
  await send({ kind: "tour", value: "settings" });
  await waitScreen("settings");
  // The bridge reports navigation before Rune publishes the next accessibility tree.
  await frame.waitForFunction(() => document.querySelector("[data-rune-a11y]")?.innerText.includes("Forwarding"));
  assert.ok((await text()).includes("Forwarding"), "settings shows notification forwarding");
  await send({ type: "guest_event", kind: "tour", value: "shell" });
  const shell = await waitMessage((m) => m.phone === "shell", "shell action");
  assert.equal(shell.data, "uname -sm");
  await waitScreen("shell");
  await send({ kind: "ok", value: "Darwin arm64" });
  await frame.waitForFunction(() => document.querySelector("[data-rune-a11y]")?.innerText.includes("Darwin arm64"));
  console.log("settings + shell roundtrip: PASS");

  // Reset to pending and decline via canvas.
  await send({ kind: "link", value: "" });
  await frame.waitForFunction(() => document.querySelector("[data-rune-a11y]")?.innerText.includes("loco toggle --forward true"));
  await waitScreen("pending");
  await press(303, 540);
  await waitMessage((m) => m.phone === "deny", "deny action");
  await waitScreen("declined");

  // Direct window API from the parent (same origin).
  const api = await frame.evaluate(() => {
    const p = window.sudolocoPhone;
    return { screen: p.preview_screen(), viewing: p.guest_viewing(), hasReady: typeof p.ready?.then === "function" };
  });
  assert.equal(api.screen, "declined");
  assert.equal(api.viewing, false);
  assert.equal(api.hasReady, true);
  console.log("decline + window API: PASS");

  const all = await messages();
  assert.ok(all.some((m) => m.sudoloco === "approved") && all.some((m) => m.sudoloco === "declined"));
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  assert.deepEqual(consoleErrors, []);
  if (process.env.SHOT_EMBED) await page.locator("#phone").screenshot({ path: process.env.SHOT_EMBED });
  console.log("phone browser test: PASS");
} catch (error) {
  failed = error;
  console.error(error);
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
if (failed) process.exit(1);
