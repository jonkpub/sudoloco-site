#!/usr/bin/env bash
# Rebuild the camera and Field Guide from pinned Bloodshot + BloodGrip.
# Set MOTION_CHECK=1 to compare all seven outputs without modifying the checkout.
#
# Nothing global is installed and no existing checkout is edited: Bloodshot, BloodGrip,
# Blood's pinned 0.0.23 toolchain and the workspace packages all live in a fresh temp
# directory that is removed on exit (set MOTION_KEEP=1 to keep it for inspection).
#
# Pins (override the URLs only to use a mirror; the revisions stay fixed):
#   Bloodshot  b5452c9463d5064c123501a583022acd6cca3ef4  (BloodGrip's tested Bloodshot, 28 Dec 2026)
#   BloodGrip  11d4df0433af5e434c621bf3ec02e1b52d9391e2  (main, 28 Dec 2026, post-v0.1.0)
#   Blood      0.0.23-f3fc22cb0 (installed by Bloodshot's own scripts/bloodshot setup)
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BLOODSHOT_URL="${MOTION_BLOODSHOT_URL:-https://github.com/anomalyco/bloodshot.git}"
BLOODSHOT_REV="b5452c9463d5064c123501a583022acd6cca3ef4"
BLOODGRIP_URL="${MOTION_BLOODGRIP_URL:-https://github.com/IchoTolotos/bloodgrip.git}"
BLOODGRIP_REV="11d4df0433af5e434c621bf3ec02e1b52d9391e2"

for tool in git node magick cwebp rsvg-convert; do
  command -v "$tool" >/dev/null 2>&1 || { echo "build: missing $tool on PATH" >&2; exit 1; }
done

tmp_base="${MOTION_TMP:-${TMPDIR:-/tmp}}"
work="$(mktemp -d "${tmp_base%/}/rainroom-motion.XXXXXXXX")"
cleanup() {
  if [[ "${MOTION_KEEP:-0}" == "1" ]]; then
    echo "build: kept $work" >&2
  else
    rm -rf "$work"
  fi
}
trap cleanup EXIT

fetch_pinned() {
  local url="$1" rev="$2" dest="$3" got
  mkdir -p "$dest"
  git -C "$dest" init -q
  git -C "$dest" remote add origin "$url"
  if git -C "$dest" fetch -q --depth 1 origin "$rev" 2>/dev/null; then
    git -C "$dest" checkout -q FETCH_HEAD
  else
    git -C "$dest" fetch -q origin
    git -C "$dest" checkout -q "$rev"
  fi
  got="$(git -C "$dest" rev-parse HEAD)"
  if [[ "$got" != "$rev" ]]; then
    echo "build: $url resolved to $got, expected $rev" >&2
    exit 1
  fi
}

echo "build: fetching Bloodshot $BLOODSHOT_REV" >&2
fetch_pinned "$BLOODSHOT_URL" "$BLOODSHOT_REV" "$work/bloodshot"

echo "build: preparing the pinned Bloodshot toolchain" >&2
local_blood="${MOTION_TOOLCHAIN:-}"
if [[ -n "$local_blood" && -x "$local_blood/bin/blood" && "$(basename "$local_blood")" = "blood-0.0.23-f3fc22cb0" ]]; then
  mkdir -p "$work/bloodshot/.toolchain" "$work/bloodshot/target"
  ln -s "$local_blood" "$work/bloodshot/.toolchain/$(basename "$local_blood")"
  cp -R "$local_blood/pkg" "$work/bloodshot/pkg"
elif ! (cd "$work/bloodshot" && ./scripts/bloodshot setup --no-oidn) >"$work/setup.log" 2>&1; then
  cat "$work/setup.log" >&2
  echo "build: Bloodshot setup failed" >&2
  exit 1
fi
if [[ -e "$work/setup.log" ]]; then tail -n 2 "$work/setup.log" >&2; fi

echo "build: fetching BloodGrip $BLOODGRIP_REV" >&2
fetch_pinned "$BLOODGRIP_URL" "$BLOODGRIP_REV" "$work/bloodshot/src/examples/studies/bloodgrip"

cp "$here/moves.blood" "$work/bloodshot/src/examples/studies/rainroom_motion.blood"

blood_sha="$(tr -d '[:space:]' < "$work/bloodshot/scripts/BLOOD_SHA")"
blood="$work/bloodshot/.toolchain/blood-0.0.23-${blood_sha:0:9}/bin/blood"
if [[ ! -x "$blood" ]]; then
  echo "build: pinned compiler not found at $blood" >&2
  exit 1
fi

echo "build: compiling the Blood sampler against BloodGrip + Bloodshot" >&2
if ! (cd "$work/bloodshot" && "$blood" build bloodshot.rainroom_motion.main --dev -o target/rainroom_motion) >"$work/compile.log" 2>&1; then
  cat "$work/compile.log" >&2
  echo "build: compile failed" >&2
  exit 1
fi
tail -n 1 "$work/compile.log" >&2 || true

cp "$here/../cinema/handoff.blood" "$work/bloodshot/src/examples/studies/handoff.blood"
(cd "$work/bloodshot" && "$blood" build bloodshot.handoff.main --dev -o target/handoff)
"$work/bloodshot/target/handoff" >"$work/handoff.json"
"$work/bloodshot/target/handoff" >"$work/handoff.check"
cmp "$work/handoff.json" "$work/handoff.check"
binary="$work/bloodshot/target/rainroom_motion"
"$binary" >"$work/moves.json" 2>"$work/reports.txt"
"$binary" >"$work/moves.again.json" 2>"$work/reports.again.txt"
if ! cmp -s "$work/moves.json" "$work/moves.again.json"; then
  echo "build: generator is not deterministic (moves.json differs between runs)" >&2
  exit 1
fi
if ! cmp -s "$work/reports.txt" "$work/reports.again.txt"; then
  echo "build: generator is not deterministic (reports.txt differs between runs)" >&2
  exit 1
fi

node "$here/verify.mjs" "$work/moves.json" "$work/reports.txt"

# The reading pages and the VM use timing from the same Bloodshot checkout.
# Render in the temporary tree. Do not publish partial results on lint failure.
echo "build: verifying and printing the Bloodshot operator" >&2
bash "$here/../cinema/print.sh" "$work/bloodshot" "$blood" --stage
frames="$work/bloodshot/target/exchange"

emit() {
  local source="$1" destination="$2"
  if [[ "${MOTION_CHECK:-0}" == 1 ]]; then
    cmp "$source" "$destination"
  else
    cp "$source" "$destination.tmp.$$"
    mv -f "$destination.tmp.$$" "$destination"
  fi
}
emit "$work/moves.json" "$here/moves.json"
emit "$work/reports.txt" "$here/reports.txt"
emit "$work/handoff.json" "$here/../cinema/handoff.json"
emit "$frames/score.css" "$here/../cinema/operator.css"
emit "$frames/pages.css" "$here/../cinema/pages.css"
emit "$frames/pour.json" "$here/../cinema/pour.json"
emit "$frames/operator.webp" "$here/../guide/field/operator.webp"
if [[ "${MOTION_CHECK:-0}" == 1 ]]; then
  echo "build: seven pinned motion outputs match" >&2
else
  echo "build: wrote camera moves, reports, handoff, two motion stylesheets, pour samples and operator plate" >&2
fi
