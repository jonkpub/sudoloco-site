#!/bin/sh
# Build city.wasm and run the Blood test/check/lint suite.
# Usage: ./build.sh   (from rainroom/studio/city)
set -eu
cd "$(dirname "$0")"

WASM_LD="${BLOOD_WASM_LD:-}"
if [ -z "$WASM_LD" ]; then
  WASM_LD="$(command -v wasm-ld 2>/dev/null || true)"
fi
if [ -z "$WASM_LD" ]; then
  for candidate in "$HOME"/dotfiles/.build/runtime/rustup/toolchains/*/lib/rustlib/*/bin/gcc-ld/wasm-ld; do
    if [ -x "$candidate" ]; then WASM_LD="$candidate"; break; fi
  done
fi
if [ -z "$WASM_LD" ]; then
  echo "build.sh: wasm-ld not found; set BLOOD_WASM_LD" >&2
  exit 1
fi

BLOOD_WASM_LD="$WASM_LD" blood build city --target wasm32 --emit cdylib -o target/city.wasm
blood test
blood check
blood lint
echo "ok: city.wasm built, Blood suite clean"
