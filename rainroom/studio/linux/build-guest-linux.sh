#!/bin/bash
# Cross-build SudoLoco's Linux host daemon (`loco`) for Unkernel's ARM64 guest.
#
# Builds the real current workspace source from the companion SudoLoco checkout with an
# isolated Rust toolchain, the aarch64-unknown-linux-musl target, and Alpine musl
# headers. No existing source files are edited and nothing is installed globally.
#
# Outputs (under this directory's target/):
#   target/loco                      stripped static Linux ARM64 daemon binary
#   target/site_phone                stripped static Linux ARM64 iroh pairing example
set -euo pipefail

script_dir=$(cd "$(dirname "$0")" && pwd)
vault=${SUDOLOCO_VAULT:-$script_dir/../../../../sudoloco}
isolated=${SL_ISOLATED_TOOLCHAIN:?Set the isolated Rust toolchain directory}

export CARGO_HOME=${CARGO_HOME:-$isolated/cargo}
export RUSTUP_HOME=${RUSTUP_HOME:-$isolated/rustup}
if [[ -d "$CARGO_HOME/bin" ]]; then
  export PATH="$CARGO_HOME/bin:$PATH"
fi
export CARGO_TARGET_DIR=${CARGO_TARGET_DIR:-$script_dir/target}
export CARGO_BUILD_JOBS=${CARGO_BUILD_JOBS:-4}
export CARGO_INCREMENTAL=0
export RUSTUP_TOOLCHAIN=${RUSTUP_TOOLCHAIN:-$(rustup show active-toolchain | cut -d' ' -f1)}
export CARGO_TARGET_AARCH64_UNKNOWN_LINUX_MUSL_LINKER=${CARGO_TARGET_AARCH64_UNKNOWN_LINUX_MUSL_LINKER:-rust-lld}

if ! rustup target list --installed | grep -qx aarch64-unknown-linux-musl; then
  rustup target add aarch64-unknown-linux-musl
fi

if [[ -z "${CC_aarch64_unknown_linux_musl:-}" ]]; then
  headers="$CARGO_TARGET_DIR/guest-headers"
  mkdir -p "$headers"
  apk=musl-dev-1.2.5-r13.apk
  if [[ ! -f "$headers/$apk" ]]; then
    curl -fsSL "https://dl-cdn.alpinelinux.org/alpine/v3.22/main/aarch64/$apk" -o "$headers/$apk.part"
    mv "$headers/$apk.part" "$headers/$apk"
  fi
  echo "9d100736f645f15c01da723c9bafd8a843ae847ef4334aa4c0f53405dcfa4dff  $headers/$apk" | shasum -a 256 -c -
  if [[ ! -d "$headers/usr/include" ]]; then
    tar -xzf "$headers/$apk" -C "$headers" usr/include
  fi
  llvm_bin="$(brew --prefix llvm 2>/dev/null || true)/bin"
  if [[ -x "$llvm_bin/clang" ]]; then
    export PATH="$llvm_bin:$PATH"
  fi
  export CC_aarch64_unknown_linux_musl=$(command -v clang)
  export AR_aarch64_unknown_linux_musl=$(command -v llvm-ar)
  export CC_SHELL_ESCAPED_FLAGS=1
  export CFLAGS_aarch64_unknown_linux_musl="--target=aarch64-unknown-linux-musl -ffreestanding -nostdlibinc -isystem '$headers/usr/include'"
fi

export CARGO_PROFILE_RELEASE_OPT_LEVEL=s
export CARGO_PROFILE_RELEASE_DEBUG=0
export CARGO_PROFILE_RELEASE_STRIP=symbols
export RUSTFLAGS="--remap-path-prefix=$HOME=/home --remap-path-prefix=$vault=/sudoloco --remap-path-prefix=$CARGO_HOME=/cargo --remap-path-prefix=$CARGO_TARGET_DIR=/target${RUSTFLAGS:+ $RUSTFLAGS}"

cd "$vault"
cargo build --release --locked --target aarch64-unknown-linux-musl \
  -p sudoloco-daemon --features site-preview --bin loco --example site_phone

mkdir -p "$script_dir/target"
cp "$CARGO_TARGET_DIR/aarch64-unknown-linux-musl/release/loco" "$script_dir/target/loco"
chmod +x "$script_dir/target/loco"
if [[ -f "$CARGO_TARGET_DIR/aarch64-unknown-linux-musl/release/examples/site_phone" ]]; then
  cp "$CARGO_TARGET_DIR/aarch64-unknown-linux-musl/release/examples/site_phone" "$script_dir/target/site_phone"
  chmod +x "$script_dir/target/site_phone"
fi
echo "built $script_dir/target/loco"
