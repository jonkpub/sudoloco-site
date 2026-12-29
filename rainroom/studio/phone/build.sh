#!/usr/bin/env bash
# Rebuild the offline site_preview SudoLoco phone from the companion app checkout
# into ./dist (index.html, runtime.js, phone.js, phone_bg.wasm, snippets/).
# Uses the isolated Rust toolchain by default; override with env vars if needed.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
vault=${SUDOLOCO_VAULT:-$here/../../../../sudoloco}
tools=${SUDOLOCO_TOOLCHAIN:?Set the isolated Rust toolchain directory}
out=${1:-$here/dist}

export RUSTUP_HOME=${RUSTUP_HOME:-$tools/rustup}
export CARGO_HOME=${CARGO_HOME:-$tools/cargo}
export CARGO_TARGET_DIR=${CARGO_TARGET_DIR:-$tools/target}
export RUSTUP_TOOLCHAIN=${RUSTUP_TOOLCHAIN:-stable-aarch64-apple-darwin}
export PATH="$CARGO_HOME/bin:$PATH"
wasm_bindgen=${WASM_BINDGEN:-$tools/wasm-bindgen}
offline=${CARGO_NET_OFFLINE:-true}

if [[ $(uname -s) == Darwin && -z ${AR_wasm32_unknown_unknown:-} ]]; then
  llvm=${LLVM_PREFIX:-$(brew --prefix llvm 2>/dev/null || true)}
  if [[ -x $llvm/bin/llvm-ar ]]; then
    export AR_wasm32_unknown_unknown="$llvm/bin/llvm-ar"
    export CC_wasm32_unknown_unknown="$llvm/bin/clang"
  fi
fi

export RUSTFLAGS="${RUSTFLAGS:-} --remap-path-prefix=$HOME=/home --remap-path-prefix=$CARGO_HOME=/cargo"
export CARGO_PROFILE_RELEASE_OPT_LEVEL=${CARGO_PROFILE_RELEASE_OPT_LEVEL:-s}
export CARGO_PROFILE_RELEASE_LTO=${CARGO_PROFILE_RELEASE_LTO:-thin}
export CARGO_PROFILE_RELEASE_CODEGEN_UNITS=${CARGO_PROFILE_RELEASE_CODEGEN_UNITS:-1}
export CARGO_PROFILE_RELEASE_DEBUG=${CARGO_PROFILE_RELEASE_DEBUG:-0}
export CARGO_PROFILE_RELEASE_STRIP=${CARGO_PROFILE_RELEASE_STRIP:-debuginfo}
export CARGO_NET_OFFLINE=$offline

echo "phone: compiling sudoloco-app (site_preview, wasm32-unknown-unknown)…" >&2
(cd "$vault" && cargo rustc --locked -p sudoloco-app --lib --release --target wasm32-unknown-unknown -- --cfg site_preview)
wasm="$CARGO_TARGET_DIR/wasm32-unknown-unknown/release/sudoloco_app.wasm"
[[ -f $wasm ]] || { echo "phone: missing $wasm" >&2; exit 1; }

mkdir -p "$(dirname "$out")"
next=$(mktemp -d "${out}.build.XXXXXXXX")
trap 'rm -rf -- "$next"' EXIT
"$wasm_bindgen" --target web --remove-name-section --out-dir "$next" --out-name phone "$wasm"
cp "$here/web/index.html" "$here/web/runtime.js" "$next/"
# Only replace a recognizable generated site_preview. Never recursively
# remove an arbitrary output path or change Cargo's registry.
if [[ -e $out || -L $out ]]; then
  if [[ -L $out || ! -f $out/phone_bg.wasm || ! -f $out/phone.js || ! -f $out/runtime.js ]]; then
    echo "phone: refusing to replace unrelated output at $out" >&2
    exit 1
  fi
  old=$(mktemp -d "${out}.backup.XXXXXXXX")
  mv "$out" "$old/dist"
  if ! mv "$next" "$out"; then
    mv "$old/dist" "$out"
    rmdir "$old"
    exit 1
  fi
  echo "phone: previous build saved at $old/dist" >&2
else
  mv "$next" "$out"
fi
trap - EXIT
echo "phone: wrote $out" >&2
ls -lh "$out/phone.js" "$out/phone_bg.wasm" >&2
