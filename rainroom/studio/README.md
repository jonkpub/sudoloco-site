# Rain Room studio

The studio is a separate build of the apartment. It uses the viewer's shared
room, seated meshes and motion, with the expanded district, walking clip and
fitted wrist and hand references in `inputs/`. The cast is split by character;
each gzip file contains one JSON record. The camera, animation, skinning,
handset, lighting, interactions and sound use Blood WebAssembly. The browser
hosts the Three.js renderer and device textures. PsychoScript computes the
navigation and policy tables at build time.

## Build from a checkout

Use Node 26, Blood 0.0.25, `wasm-ld`, `cwebp`, `rsvg-convert` and `rsync`.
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

## Verification

Run these from `studio/` with the preview running. Set `CHROME` to an installed
Chromium executable or install Playwright Chromium. `STUDIO_URL` overrides
the preview origin. Numerical checks use the built modules in `dist/`.

```sh
node routes.mjs
node qa/tracking.mjs
node qa/orbit.mjs
node motion/verify.mjs
node qa/follow.mjs
node qa/sightlines.mjs
KEYS=1 node qa/sightlines.mjs
node skin/test/keyboard.mjs
node packing/test.mjs
RELEASE=1 node sound/test.mjs
node phone/test.mjs
node actor/test/verify.mjs
node check.mjs
```

The simulated phone guides installation and renders the companion Rune
preview. Pairing uses the guest's real `loco` daemon and a disposable software
credential over loopback. It never asks visitors to enroll a personal passkey,
authorize notifications or connect their own vault. The desktop and Quick
Shell share this guest.
