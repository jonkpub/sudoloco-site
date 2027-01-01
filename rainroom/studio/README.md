# SudoLoco · Field Guide and Rain Room

This developer preview pairs a Blood-generated website with a separate
interactive build of the apartment. It uses the viewer's shared
room, seated meshes and motion, with the expanded district, walking clip and
fitted wrist and hand references in `inputs/`. The cast is split by character;
each gzip file contains one JSON record. The camera, animation, skinning,
handset, lighting, interactions and sound use Blood WebAssembly. The browser
hosts the Three.js renderer and device textures. PsychoScript computes the
navigation and policy tables at build time.

## Build from a checkout

Use Node 26, Blood 0.0.25, PsychoScript 0.20.0, `wasm-ld`, `cwebp`,
`rsvg-convert` and `rsync`. For byte-for-byte comparison with the preview,
put Rust’s bundled `gcc-ld/wasm-ld` (LLD 23.1.5) first on `PATH` and set
`BLOOD_WASM_LD` to that executable. Check `wasm-ld --version` before building.
A different LLD can change otherwise equivalent WASM output.
Start in `rainroom/studio`. `SUDOLOCO_VAULT` selects the companion SudoLoco
checkout with `site-preview` support; the default is a sibling `sudoloco`
repository. Its `worker/mesh/volumes` lockfile pins the Unkernel SDK.
`UNKERNEL_SDK` can point directly to an unpacked `unkernel` package.

```sh
npm ci --ignore-scripts --prefix ..
mkdir -p target/unkernel
cp computer/package*.json target/unkernel/
npm ci --ignore-scripts --prefix target/unkernel
git clone https://github.com/pithings/unkernel.git target/unkernel-source
git -C target/unkernel-source checkout --detach 294f21348e98458a950cb2638f836e27114c7e22
export SUDOLOCO_VAULT="$(cd ../../../sudoloco && pwd)"
npm ci --ignore-scripts --prefix "$SUDOLOCO_VAULT/worker/mesh/volumes"
```

An existing clean GUI checkout at that revision works via `UNKERNEL_SOURCE`.
Download [alpine.erofs](https://github.com/pithings/unkernel/releases/download/v0.3.0-261211-8c60aa6/alpine.erofs)
from the pinned Unkernel release to `target/alpine.erofs`, or set `ALPINE_IMAGE`
to the image path. `guest.mjs` verifies the SDK
version and the disk's SHA-256 before packing. The disk remains disposable;
every reload starts a fresh guest.

For the phone and guest builds, point `SUDOLOCO_TOOLCHAIN` at a directory
containing `cargo/`, `rustup/` and `wasm-bindgen` 0.2.130. Use Rust stable
with `wasm32-unknown-unknown` and `aarch64-unknown-linux-musl`, LLVM clang,
`llvm-ar` and `rust-lld`. The scripts honor `CARGO_HOME` and `RUSTUP_HOME`;
set `CARGO_NET_OFFLINE=false` for an empty dependency cache.

```sh
export SL_ISOLATED_TOOLCHAIN="$SUDOLOCO_TOOLCHAIN"
bash linux/build-guest-linux.sh
bash phone/build.sh
node build.mjs
node serve.mjs
```

Open <http://127.0.0.1:52930/>. Serve only `dist/` from a fresh build.
`node build.mjs` uses the checked-in camera moves; see [motion](motion/README.md)
to regenerate them with the separately pinned Bloodshot and BloodGrip tools.

## Field Guide and Rain Room

At `/`, follow a request through the laptop, phone and receipt chapters.
The Arch Linux chapter and the Alpine example use different commands.
Select the neon receiver in the window to meet SudoPapi on the train. The
second receiver or SudoPapi opens a sample request. `/#sample` and **No
motion** go straight there. The sample changes no settings: in the example,
only a successful host receipt confirms `forward=true`. Replying or
declining keeps forwarding off. The switch changes the paper, desk lamps
and device photographs together. Only the light preference (`guide-ink`)
is shared between pages in this tab.

`/docs/`, `/developers/`, `/developers/cli/`, `/security/` and `/about/`
are independent of the demo. They and the platform and troubleshooting
guides work without scripts. The homepage uses native links, a mobile
popover and CSS for the chapter, lighting and decision states. The browser
adapter adds focus management, a shared light preference, optional GPU
rendering and forwarding of old camera links such as `/#window` to
`/demo/#window`. The [motion notes](motion/README.md) cover the film.

`/demo/` runs the disposable computers. Click or tap the objects themselves.
Drag to look around; use the floor or WASD to walk. The tiny glass pill
contains a link home and a light dial. It fades when you explore. Move to
the top edge, tap empty space along the top or press `Ctrl+Shift+/` to
reach it. Each change of the dial updates all four lighting zones. You can
still switch the kitchen pendant independently.

| In the room | Keys |
|---|---|
| Focus a visible object, then use it | `[` or `]`, then Enter |
| Leave navigation or step away | Escape; Shift+Escape from Linux |
| Change lighting, toggle sound or fullscreen | T, M or F outside the devices |
| Skip arrival, then pause or resume | Space |
| Turn a page or inspect the next print | Left / Right |

The phone and laptop handle their own input when focused. The Terminal
tile offers Quick Shell only after the guest reports that forwarding is
enabled. Opening the installed SudoLoco icon again requests a fresh review
after expiry. The QR and host confirmation are separate steps. Never use a
personal invitation, vault or credential with the demo.

After a full build, `blood run studio.main` regenerates the HTML and styles
without rebuilding the guest. `guide/` holds WebP copies of sample Rune
fixtures. `guide/field/` holds paired photographs of the same guest state,
OpenMono with its license, SudoPapi and the original bottle and taco artwork.
Keep the camera, clock and application state fixed between light and dark
captures. Use only sample data.

### Mobile startup

On phones and tablets the first walk draws the hallway and warms the city
before starting Linux and Rune at the doorway. A direct chapter link, a
skipped arrival or reduced motion reaches that point on the first draw.
Alpine has 128 MiB and unpacks `loco` and `site_phone` from the read-only
mount inside the guest. Rune presents through its 2D canvas backend. Desktop
startup keeps the 384 MiB guest and starts both devices alongside the scene.

The room keeps its current pose during a recoverable WebGL interruption.
When the browser restores the context, rendering resumes with fresh shadows
and the same guest and phone. An OS termination of the entire tab loses
that disposable session.

## Verification

Run these from `studio/` with the preview running. Set `CHROME` to an installed
Chromium executable or install Playwright Chromium. `STUDIO_URL` overrides
the preview origin. The browser helper adds `/demo/` for room tests.
Numerical checks use the built modules in `dist/`. On macOS the browser
helper requests Metal. Set `STUDIO_SOFTWARE=1` for a separate software
rendering pass; slower rendering can delay the guest’s first frame.

```sh
node routes.mjs
node qa/tracking.mjs
node qa/orbit.mjs
node motion/verify.mjs
node qa/follow.mjs
node qa/exposure.mjs
node qa/prepare.mjs
node qa/reading.mjs
node qa/navigation.mjs
node qa/discover.mjs
node qa/mobile.mjs
node qa/context.mjs
node qa/disk.mjs
node qa/lighting.mjs
node qa/resume.mjs
TOUCH=1 node qa/resume.mjs
node qa/vortex.mjs
node qa/keyboard.mjs
node qa/retry.mjs
node qa/reissue.mjs
node qa/sound.mjs
node qa/framing.mjs
node qa/sightlines.mjs
KEYS=1 node qa/sightlines.mjs
node skin/test/keyboard.mjs
node packing/test.mjs
RELEASE=1 node sound/test.mjs
node policy/test.mjs
node beacon/test.mjs
node phone/test.mjs
node actor/test/verify.mjs
node clearance.mjs
DENSE=1 node clearance.mjs
node check.mjs
```

`qa/mobile.mjs` follows the home link into the walk at 3× display density.
It checks canvas and texture allocation budgets, the real offline guest,
reduced motion, touching the handset and resizing through a toolbar change
and rotation. Its byte counts estimate allocations, not process memory.
`qa/context.mjs` requires the WebGL `WEBGL_lose_context` extension and
checks restoration in the hallway and again at the desk. For iPhone
acceptance, open the demo from the guide in Safari, let the walk finish,
then rotate, pick up the phone and return through browser history.

`qa/disk.mjs` holds the real Alpine image for more than eight seconds,
then checks a missing image and an unsupported browser separately.
The room allows up to 90 seconds for the embedded guest API to appear.
Unkernel can report a fatal script or browser compatibility error sooner.
Running the laptop requires WebAssembly JavaScript Promise Integration
(JSPI). The rest of the room stays available if the browser lacks it.

To check history restoration, start the preview with
`STUDIO_CACHE=1 node serve.mjs` and run `node qa/history.mjs` in a second
terminal. This test uses full Chromium. It follows the Guides link and goes
back and forward with motion enabled and reduced. The default server sends
`no-store`, which can prevent Chromium from restoring a page from memory.

`qa/resume.mjs` uses a local build. It interrupts the city, motion, scene
and guest downloads and checks a missing file and an offline response.
WebKit can cancel a stream before reporting that the page is leaving.
The browser retries an interrupted asset read once. On a cached return it
restarts an unfinished device startup. Once both devices are ready, the
same Linux guest and phone continue. No command or approval is retried.
Both device frames deny Web Bluetooth access so the guest cannot probe
the host adapter and disqualify the room from Chromium’s history cache.

The simulated phone guides installation and renders the companion Rune
preview. Pairing uses the guest's real `loco` daemon and a disposable software
credential over loopback. It never asks visitors to enroll a personal passkey,
authorize notifications or connect their own vault. The desktop and Quick
Shell share this guest.
