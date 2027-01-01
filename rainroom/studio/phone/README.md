# SudoLoco in-scene phone preview

Real offline `site_preview` build of the current `sudoloco-app` Rune/WASM PWA
from `SUDOLOCO_VAULT` (the same `showcase` transport the site uses).
Renders the actual Activity UI on a 390x827 canvas with no network, service
worker, iroh, or storage side effects.

## Build

```bash
./build.sh                # writes ./dist from the companion checkout
node test.mjs             # Chromium browser test (standalone + 390x827 iframe)
```

Set `SUDOLOCO_TOOLCHAIN` and `SUDOLOCO_VAULT` as described in the
[studio build](../README.md). `build.sh` honors `CARGO_HOME`, `RUSTUP_HOME`,
`CARGO_TARGET_DIR` and `WASM_BINDGEN`. It compiles with
`--cfg site_preview`, runs `wasm-bindgen --target web --out-name phone`, and
stages `web/index.html` + `web/runtime.js` beside the generated JS/WASM.
All runtime URLs are relative, so `dist/` can be copied to `studio/dist/phone`
and served by any static server.

## Embed

```html
<iframe src="/phone/dist/index.html" style="width:390px;height:827px;border:0"
        sandbox="allow-scripts allow-same-origin"
        allow="bluetooth 'none'; camera 'none'; microphone 'none'; clipboard-read 'none'; clipboard-write 'none'; usb 'none'; serial 'none'; publickey-credentials-get 'none'; publickey-credentials-create 'none'"></iframe>
```

The frame posts to its parent with `targetOrigin = location.origin`.

### Frame to parent (`window.addEventListener("message", ...)`)

| Message | Meaning |
| --- | --- |
| `{ phone: "ready", data: null }` | WASM app initialized |
| `{ phone: "allow", data: null }` | User approved the guest request |
| `{ phone: "deny", data: null }` | User declined the guest request |
| `{ phone: "shell", data: "uname -sm" }` | Quick Shell command to run on host |
| `{ phone: "view", data: boolean }` | Live Peek visibility changed |
| `{ phone: "error", data: "..." }` | Startup/telemetry failure |
| `{ sudoloco: screen }` | Screen changed: `pending`, `approved`, `declined`, `activity`, `audit`, `settings`, `vault`, `unlocked`, `peek`, `shell`, `devices` |

### Parent to frame

Any of these shapes is accepted (same-origin parent only):

```js
frame.contentWindow.postMessage({ kind: "link", value: "" }, origin);
frame.contentWindow.postMessage({ phone: "event", kind: "notice", value: "Mail · 2 new messages" }, origin);
frame.contentWindow.postMessage({ type: "guest_event", kind: "ok", value: "Darwin arm64" }, origin);
```

Guest events (from `sudoloco-app`'s `showcase.rs`):

- `link` — switch to the guest setup pending request (`loco toggle --forward true`).
- `notice` — add a forwarded desktop notification (`"App · summary"`).
- `tour` — `settings`, `peek`, `shell` (queues `shell:uname -sm`), `vault`, or empty for Activity.
- `ok` / `fail` — return output for the pending Quick Shell command.
- `standby` / `scan` — show the standby/setup state.

### Window API (same-origin only)

```js
const phone = frame.contentWindow.sudolocoPhone;
await phone.ready;
phone.guest_event("link", "");      // alias: phone.event(...)
phone.preview_screen();             // current screen key
phone.guest_action();               // drains next "allow" | "deny" | "shell:..."
phone.guest_viewing();
phone.screen;                       // last reported screen key
```

Events sent before the app is ready are queued (up to 64).
