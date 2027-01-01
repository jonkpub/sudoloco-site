#!/usr/bin/env bash
# Build in a disposable copy of the pinned Bloodshot workspace. Every normal
# site build uses the checked-in CSS and plate, including on hosts without a GPU.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
engine=$(cd "${1:?expected a disposable Bloodshot workspace}" && pwd)
blood=${2:?expected the matching Blood executable}
test "$(tr -d '[:space:]' < "$engine/scripts/BLOOD_SHA")" = f3fc22cb0beab5bef698feaf274a7d472deb61af
cd "$engine"
mkdir -p target/exchange
# The same camera sees both the complete film and its separately composited
# ink plate. The browser prints labels, the face and jets at screen resolution.
for art in tequila pour sombrero taco; do
  rsvg-convert -z 2 "$here/../guide/field/$art.svg" -o "target/exchange/$art.png"
done
unset OPERATOR_PLATE
cp "$here/operator.blood" src/examples/flagship/operator.blood
"$blood" build bloodshot.operator.main --dev -o target/operator
target/operator --lint --json > target/exchange/verify.json
node -e '
  const v = require("./target/exchange/verify.json")
  if (!v.clean || v.frames !== 116 || v.findings.total !== 0) {
    console.error("operator: the 116-frame film failed verification", v.first_defect)
    process.exit(1)
  }
  console.log("operator:", v.frames, "frames,", v.findings.total, "findings,", v.audit.peak_tris, "peak triangles")
'
target/operator --web > target/exchange/score.css
target/operator --web > target/exchange/check.css
cmp target/exchange/score.css target/exchange/check.css
target/operator --pages > target/exchange/pages.css
target/operator --pages > target/exchange/pages.check
cmp target/exchange/pages.css target/exchange/pages.check
target/operator --pour > target/exchange/pour.json
target/operator --pour > target/exchange/pour.check
cmp target/exchange/pour.json target/exchange/pour.check
node -e '
 const {ms,steps,rows,samples} = require("./target/exchange/pour.json")
 if(ms!==1920||steps!==64||rows!==7||samples.length!==12*(steps+1)*rows||!samples.every(Number.isFinite))
   throw Error("Unexpected operator score")
'
# Each of 24 ink exposures holds for 80 ms. The foreground stays continuous.
picks=()
tiles=()
for ((n=0;n<24;n++)); do
  f=$(( (n * 115 + 11) / 23 ))
  picks+=("f$f")
  tiles+=("target/exchange/f$f.png")
done
OPERATOR_PLATE=1 target/operator --stills target/exchange --at "$(IFS=,;echo "${picks[*]}")" --size 960x540 --scale 1
# Use append instead of captioned montage: no system fonts are needed.
rows=()
for ((row=0;row<4;row++)); do
  group=("${tiles[@]:row*6:6}")
  magick "${group[@]}" -gravity center -crop 540x540+0+0 +repage -resize 432x432 \
    +append "target/exchange/row-$row.png"
  rows+=("target/exchange/row-$row.png")
done
magick "${rows[@]}" -append target/exchange/reel.png
test "$(magick identify -format '%wx%h' target/exchange/reel.png)" = 2592x1728
cwebp -quiet -m 5 -q 87 -metadata none target/exchange/reel.png -o target/exchange/operator.webp
# Avoid writing any of the checked-in outputs until the complete set exists.
if [[ "${3:-}" == --stage ]]; then
  exit 0
elif [[ "${OPERATOR_CHECK:-0}" == 1 ]]; then
  cmp target/exchange/score.css "$here/operator.css"
  cmp target/exchange/pages.css "$here/pages.css"
  cmp target/exchange/pour.json "$here/pour.json"
  cmp target/exchange/operator.webp "$here/../guide/field/operator.webp"
else
  cp target/exchange/score.css "$here/operator.css"
  cp target/exchange/pages.css "$here/pages.css"
  cp target/exchange/pour.json "$here/pour.json"
  cp target/exchange/operator.webp "$here/../guide/field/operator.webp"
fi
