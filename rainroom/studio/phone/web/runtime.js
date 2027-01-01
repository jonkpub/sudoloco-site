// SudoLoco phone preview runtime. Wraps the site_preview WASM build of
// sudoloco-app (real Rune Activity UI) and exposes a small embedding API.
import init, * as app from "./phone.js";

const params = new URL(location.href).searchParams;
// The phone shares a GPU budget with the apartment. On a touch device,
// let Rune present its CPU frames directly without a second WebGL surface.
if (params.get("canvas") === "2d") globalThis.RUNE_CPU_GL = false;
const parentFrame = window.parent !== window ? window.parent : null;
const targetOrigin = location.origin;
const session = params.get("session");
const pending = [];
let booted = false;
let lastScreen = null;
let lastViewing = null;
let failure = null;
let telemetryTimer = 0;

function emit(message) {
  if (parentFrame && targetOrigin !== "null") {
    try {
      parentFrame.postMessage(session ? { ...message, session } : message, targetOrigin);
    } catch (error) {
      console.error("phone: postMessage failed", error);
    }
  }
}

function send(kind, value = "") {
  if (typeof kind !== "string" || !kind) return false;
  const payload = String(value ?? "");
  if (!booted) {
    if (pending.length < 64) pending.push([kind, payload]);
    return true;
  }
  app.guest_event(kind, payload);
  return true;
}

function readAction() {
  return booted ? app.guest_action() ?? null : null;
}

function viewing() {
  return booted ? !!app.guest_viewing() : false;
}

function screen() {
  return booted ? app.preview_screen() : "";
}

function tick() {
  if (!booted) return;
  try {
    const current = screen();
    if (current && current !== lastScreen) {
      lastScreen = current;
      emit({ sudoloco: current });
    }
    for (let i = 0; i < 32; i++) {
      const action = readAction();
      if (!action) break;
      const shell = action.startsWith("shell:");
      emit({ phone: shell ? "shell" : action, data: shell ? action.slice(6) : null });
    }
    const active = viewing();
    if (active !== lastViewing) {
      lastViewing = active;
      emit({ phone: "view", data: active });
    }
  } catch (error) {
    console.error("phone: telemetry failed", error);
    if (failure !== String(error)) {
      failure = String(error);
      emit({ phone: "error", data: failure });
    }
  }
}

// A rendered Rune frame is authoritative. Drain its actions once the WASM
// call returns, so a quick approval does not wait for a 100 ms timer.
// The standalone embed has no frame hook; retain a low-rate safety drain
// for operations that complete without changing any drawn pixels.
let notified = false;
function presented() {
  if (!booted || notified) return;
  notified = true;
  queueMicrotask(() => {
    notified = false;
    tick();
  });
}
window.addEventListener("studio-present", presented);
// A Rune action can present an OS sheet without changing its own pixels.
// In that case no canvas event will fire. Drain after input dispatch and
// once after Rune's frame, even when the iframe has nothing to repaint.
if (session) {
  let next = 0;
  const input = () => {
    presented();
    if (!next) next = requestAnimationFrame(() => {
      next = 0;
      presented();
    });
  };
  for (const type of ["pointerup", "click", "keydown", "keyup"])
    window.addEventListener(type, input, true);
}
window.addEventListener("pagehide", () => clearInterval(telemetryTimer));
window.addEventListener("pageshow", (e) => {
  if (e.persisted && booted) {
    tick();
    startDrain();
  }
});
function startDrain() {
  clearInterval(telemetryTimer);
  telemetryTimer = setInterval(tick, session ? 420 : 100);
}

const ready = (async () => {
  try {
    await init();
    booted = true;
    document.getElementById("status")?.remove();
    for (const [kind, value] of pending.splice(0)) app.guest_event(kind, value);
    emit({ phone: "ready", data: null });
    tick();
    startDrain();
    return true;
  } catch (error) {
    console.error("phone: startup failed", error);
    failure = String(error?.message || error);
    const status = document.getElementById("status");
    if (status) {
      status.hidden = false;
      status.setAttribute("role", "alert");
      status.textContent = "SudoLoco failed to start: " + failure;
    }
    emit({ phone: "error", data: failure });
    throw error;
  }
})();
ready.catch(() => {});

// Window API for same-origin embedders (iframe.contentWindow.sudolocoPhone).
// Events are queued until the WASM app is ready.
globalThis.sudolocoPhone = {
  ready,
  event: send,
  guest_event: send,
  guest_action: readAction,
  guest_viewing: viewing,
  preview_screen: screen,
  get screen() { return lastScreen; },
  get error() { return failure; },
};

// Parent -> iframe messages, first matching shape wins:
//   { kind: "link", value: "" }             showcase guest_event (old runtime shape)
//   { phone: "event", kind: "notice", value: "Mail · 2 unread" }
//   { type: "guest_event", kind: "ok", value: "output" }
// Installed showcase: browser, installed, copied, forget, scanned, again,
// paired, permission, receipt. Fixture and activity events: link, standby,
// scan, tour, notice, ok, fail.
window.addEventListener("message", (event) => {
  if (parentFrame && event.source !== parentFrame) return;
  if (event.origin !== targetOrigin) return;
  const data = event.data;
  if (!data || typeof data !== "object" || (session && data.session !== session)) return;
  if (data.type === "guest_event" || data.phone === "event" || data.phone === "guest_event") {
    if (typeof data.kind === "string") send(data.kind, data.value ?? "");
    return;
  }
  if (typeof data.kind === "string") send(data.kind, data.value ?? "");
});

// Iframe -> parent messages:
//   { phone: "ready", data: null }
//   { phone: "allow" | "deny" | "reply", data: null }  guest decision awaiting receipt
//   { phone: "scan" | "rescan" | "paste" | "connect" | "passkey" | "alerts" | "configured" }
//   { phone: "shell", data: "uname -sm" }        Quick Shell command for the disposable guest
//   { phone: "view", data: boolean }             live peek visibility changed
//   { phone: "error", data: "..." }
//   { sudoloco: "pending" | "approved" | "declined" | "activity" | "audit" |
//                "settings" | "vault" | "unlocked" | "peek" | "shell" | "devices" }
