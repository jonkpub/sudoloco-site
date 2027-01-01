# Rain Room · Studio motion

Blood-authored camera moves for the website, performed by real
[BloodGrip](https://github.com/IchoTolotos/bloodgrip) takes inside a pinned
[Bloodshot](https://github.com/anomalyco/bloodshot) checkout and sampled at 30 fps.

Each move is 1.5 s. Every one starts on the Rowan camera from `rowan/build.js`
and arrives at a laptop closeup, a phone closeup, or the Room camera. The
figures are not hand-keyed: BloodGrip plans the path, puts a shoulder operator
on it (recorded breath, steps and tremor), checks it against the support's
limits, and `moves.blood` reads the performed take back at each frame.

## Files

| File | Purpose |
|---|---|
| `moves.blood` | Blood source. The three shots, the BloodGrip reports, the Bloodshot bridge audit and the JSON writer. |
| `moves.json` | Generated output for the website. |
| `reports.txt` | Generated stderr from the last build: BloodGrip's reports plus one audit line per move. |
| `build.sh` | Reproducible build. Verifies the pinned camera moves and Field Guide film in a temporary checkout. Use `MOTION_CHECK=1` to compare all seven outputs without replacing files. |
| `verify.mjs` | Zero-dependency Node verifier for both generated files. |

## `moves.json`

```json
{
  "laptop": [[x, y, z, pitch, yaw, lid, fov], ...],
  "phone":  [[x, y, z, pitch, yaw, lid, fov], ...],
  "room":   [[x, y, z, pitch, yaw, lid, fov], ...]
}
```

- Top-level keys are exactly `laptop`, `phone`, `room`, in that order.
- Each track has **46 samples**: `t_i = i / 30` s for `i = 0..45`, covering
  `0` to `1.5` s inclusive (45 intervals). Sample 0 is the start on Rowan;
  sample 45 is the end of the move. This is the usual inclusive keyframe count
  for a 1.5 s clip at 30 fps.
- Each sample is the Three.js camera pose used by `rainroom/main.js` and the
  Rowan viewer: `camera.position.set(x, y, z)`,
  `camera.rotation.set(pitch, yaw, 0, 'YXZ')` (pitch = `rotation.x`, yaw =
  `rotation.y`), `lid.rotation.x = lid`, `camera.fov = fov` (vertical degrees,
  `camera.aspect = 4 / 3`). Numbers are metres, radians and degrees as named;
  all values are fixed to 5 decimal places.
- In a viewer: `sample = track[Math.min(45, Math.max(0, Math.floor(t * 30 + 1e-6)))]`
  for a clip-local time `t` in seconds, or interpolate between samples.
- `lid` is the MacBook lid angle, constant at `-1.69` (the value used by
  `rainroom/main.js` and the Rowan viewer). BloodGrip does not animate the lid,
  so these are camera-only moves; the device screens stay in place.
- BloodGrip's raw take has a roll channel (weight leans into the push and the
  turn). The website schema has no roll field, so roll is omitted. Its largest
  magnitude during these takes is in the table below (at most 1.77 degrees).

## Coordinates

`[x, y, z, pitch, yaw, lid, fov]` is the pose array already used by the
`cams` table in `rowan/build.js` and by `pose(...)` in `rainroom/main.js`.

| Move | Start | Arrival | Source |
|---|---|---|---|
| `laptop` | Rowan | `[.008, .275, 2.12, -.13, 0, -1.69, 44]` | `laptop` closeup over the repositioned Notebook |
| `phone` | Rowan | `[.162982, .549704, 2.332068, -.455796, -.19, -1.69, 41.5]` | Handheld phone at eye level |
| `room` | Rowan | `[2.98, 1.35, 4.84, -.256, .798, -1.69, 47]` | `Room` in `rowan/build.js` |

- **Rowan** is `[1.87, .83, 3.58, -.21, .91, -1.69, 47]` from `rowan/build.js`.
- `rowan/live.js` places the Notebook at `(0.008, 0.0014, 1.766)` and the
  resting Phone at `(0.496, 0.001, 1.793)` (scale `0.355` and `0.365`).
  The phone mark above frames it in the hand. In the interactive room,
  `camera/src/journey.blood` plays the shoulder push over 1.65 s, then
  follows the pickup for 1.8 s using the Bloodshot handoff curves. The
  camera looks down at the desk before following the glass up to that mark.
- Aspect is `4 / 3` throughout (`camera.aspect = 4 / 3` in `main.js`). BloodGrip's
  focal length maps to vertical FOV on its 36 mm gate as
  `fov_y = 2 atan(0.5 * 36 / aspect / mm)`; `moves.blood` solves this for mm.
- Three.js yaw is positive to the left; BloodGrip pan is positive to the
  right, so `pan = -yaw` and `pitch = tilt` in radians/degrees as appropriate.

## How the moves are authored (`moves.blood`)

- **Support:** `.Shoulder` for all three, default operator (`manner = .Carried`,
  9 kg, shake/breath/steps/response/tremor at 1.0, seed 1).
- **Marks:** `mark(0.0, Rowan eye, Rowan look)` and
  `mark(1.5, target eye, target look)`. Each look point is 4 m along the exact
  heading implied by the pose's pitch and yaw, so the authored endpoints are
  exactly the table above. `head_late_s = .Some(0.0)` lands aim and position
  together.
- **Ease:** `shot.ease = 0.5`. The whole 1.5 s is a 0.75 s build and 0.75 s
  landing; this keeps peak acceleration inside the shoulder budget for the
  2.4 m laptop move without changing the 1.5 s window.
- **Lens:** `mm = mm_for(47)` at 0 s. For the laptop and phone moves
  `shot.zoom(0, 1.5, mm_for(target fov))` eases the zoom from Rowan's 47° to
  44° / 41.5° across the move. Room stays at 47°, so it has no zoom.
- **Sampling:** `take.at(t)` gives the performed pose (`eye`, `tilt_deg`,
  `pan_deg`); `take.camera(t, 4/3)` is BloodGrip's bridge to a Bloodshot
  `Camera3D`, whose `fov_y_deg` is written as `fov`. `pose_of(camera, 1.0)`
  is round-tripped against `take.at(t)` at all 46 samples of every move; any
  disagreement fails the build.

The shoulder support (travel 7 m/s, 9 m/s²; turn 165°/s, 780°/s²) can make
all three moves and keeps a little handheld sway in each take.

## BloodGrip reports and results

Generated `reports.txt` (30 fps check):

| Move | Peak speed | Peak turn | Start error on Rowan | End error on target | Max \|roll\| (omitted) | FOV |
|---|---|---|---|---|---|---|
| `laptop` | 3.24 m/s | 75.1 °/s | 11.9 mm / 0.33° | 31.9 mm / 0.99° | 1.77° | 47.000° → 44.000° |
| `phone` | 2.84 m/s | 96.1 °/s | 11.9 mm / 0.33° | 30.4 mm / 0.58° | 1.38° | 47.000° → 41.500° |
| `room` | 2.34 m/s | 9.3 °/s | 11.9 mm / 0.33° | 20.4 mm / 0.25° | 0.63° | 47.000° → 47.000° |

- **0 FAULT** across the three takes. BloodGrip says "The support can make this
  move." for each.
- **1 LOOK per move**, and it is always `move.ends` at 0.00 s. These clips are
  website transitions that deliberately start at rest on Rowan and settle at
  rest on the arrival framing inside 1.5 s; BloodGrip flags rest-to-rest moves
  by design. No other LOOK is present.
- The start and end errors are the real operator give on the authored marks
  (breath, shoulder sway, response). They are included in `moves.json` as
  performed; no post-hoc smoothing or snapping is applied.
- The bridge round-trip is 46/46 samples for every move.
- Peak per-frame steps in `moves.json`: 0.108 m / 2.52° (laptop), 0.095 m /
  3.20° (phone), 0.079 m / 0.35° (room); no pops or cuts.

## The operator: a four-beat transition

[`cinema/operator.blood`](../cinema/operator.blood) sets a 125 BPM beat grid.
Over 1,920 ms the receiver lifts, four arms of seven SudoLoco Tequila
bottles tip, SudoPapi bites the taco and the view opens through the brim.
Only the bottles and ink spiral turn. The train, city and rider stay upright.
The bright label reflections arrive as the spin slows. The hat embroidery
and taco catch the light after their fast approaches.

Bloodshot prints the motion curves and 24 background exposures. Blood also
integrates the glass cavity and solves the liquid surface for each fill
level and angle. `pour.json` has 65 poses per row, each with 12 floats for
the orbit, gravity, liquid, axial turn and stream. On first contact with the
receiver the browser loads the optional WebGL2 player. A dedicated worker
builds the shaders and draws the glass on an `OffscreenCanvas`. The page
reads the `bs-gate` clock and sends one pose at a time so a slow draw
cannot queue old positions. The SVG bottles and streams use that same
clock. They stay in place until the first GPU frame and take over at the
current pose if the context is lost. Reduced motion bypasses both films.
Disabling CSS animation also leaves the phone controls uncovered.

The display title uses `TextReveal` timing; the navigation, headings and
page transitions use sampled timelines and springs. The text remains part
of the document. Reading pages use `pages.css` without loading the player.

### Check the composite

Run `node qa/vortex.mjs` from `rainroom/studio` with the local server up.
This exercises pointer and keyboard access during both transitions, including
Tab before the scene settles, a change to reduced motion in mid-spin and
a reply without scripts. It also covers disabled CSS animations, missing
`OffscreenCanvas`, malformed film data, resizing and loss of the WebGL
context. The scan plays the animations in order so it includes the moving
navigation pill before its short animation finishes.

For a release, point `BLOODSHOT_QA` at the pinned scanner. In a prepared
Bloodshot checkout, build it with the matching compiler:

```sh
.toolchain/blood-0.0.23-f3fc22cb0/bin/blood build bloodshot.qa_cli.main --dev -o target/check-frames
```

Then, from `rainroom/studio`:

```sh
BLOODSHOT_QA=/path/to/bloodshot/target/check-frames PLAYERS=gpu,print node qa/vortex.mjs
```

Each desktop and phone run writes a separate PNG sequence, heatmap and
JSON report under `target/vortex/`. At 60 fps the phone sequence covers
the guide and both transitions with their landings (289 frames). The
desktop sequence adds one second of the neon receiver’s hover effect
before the first cut (349 frames). Check the title and cut together: each
can be safe alone while their combined highlights still flicker. Inspect
the browser picture as well as the native film: CSS masks, artwork
and the destination pages affect flash rates. Aim for at most two general
or saturated-red flashes in any sliding second. The scan rejects area and
small-patch violations over two, and any individual cell over three. Also
watch a real-time pass for uneven pacing and inspect fine moving details.

### Rain Room footage

`src/lens.blood` defines the moving exposure. The camera controls its
strength through the entrance, chair turn, pickup and return. The renderer
samples the current frame for both diffuse light and fine pen strokes.
At a stop or with reduced motion, it skips those passes. The four room
lights still follow the dial. Static city paintings, shader uniforms and
the figure's depth pass are prepared before the window comes into view.
The walk starts when the first frame replaces the loader.

While the phone is up, `src/optics.blood` shades the wrist between the
screen and the desk lamp. Graphite speaker grilles keep bright aluminium
from showing through the gaps between fingers during a swipe. The watch
keeps its live LCD and the original gold finish returns with the typing
pose. `node qa/exposure.mjs` checks both grilles, the transition, a
reversal and a switch to reduced motion.

With the local preview running, use FFmpeg with libx264, ffprobe and the same
Bloodshot scanner as the vortex test:

```sh
export BLOODSHOT_QA=/path/to/bloodshot/target/check-frames
node qa/footage.mjs
node qa/footage.mjs landscape
node qa/footage.mjs finger
node qa/footage.mjs window
```

By default the script records the Chromium compositor at 390 × 844 and
1360 × 960 with the lights on and off. The visitor arrives, leaves the
laptop, taps the resting phone, swipes and steps away. The two passes
exercise different fingers. `landscape` repeats that route at 844 × 390
and 1280 × 720. `finger` starts on the phone and checks the left index
swipe with the lights on and off at those two sizes, 812 × 375, 960 × 432
and 1360 × 960. The odd-height capture uses 4:4:4 chroma to avoid padding.
It checks that the watch moves with the hand as it crosses the keyboard.
`window` watches the rain and a complete cycle of the
projected figure at the two original sizes with the room lights off.

Let each take run alone. Frames are ordered by their presentation time
and resampled at 60 fps. The encoder converts full-range JPEG frames
to limited-range BT.709. `ffprobe` checks the matrix, primaries, transfer
and pixel format before Bloodshot scans the clip. Inspect the silent
movies, flash maps and reports under `target/footage/`. Check the
doorway for stalls, the book and keyboard for pulsing, and the fingers
for gaps, smears or sudden jumps. A passing scan only covers the
recorded route and display sizes.

## Build and verify

Requirements: `bash`, `git`, `node`, ImageMagick (`magick`), `cwebp`,
`rsvg-convert` and network access to GitHub for
the first fetch of the pinned Bloodshot, BloodGrip, pinned Blood 0.0.23
compiler and workspace packages. macOS arm64 was used here; Bloodshot's setup
also supports Linux x86_64/aarch64.

```sh
cd rainroom/studio/motion
MOTION_CHECK=1 bash build.sh  # verify all generated assets against the checkout
bash build.sh                 # regenerate the seven outputs
node verify.mjs               # check just the camera moves and reports
```

`build.sh` does the following, entirely inside `mktemp -d` (removed on exit;
`MOTION_KEEP=1` keeps it for inspection):

1. Shallow-fetches Bloodshot at `b5452c9463d5064c123501a583022acd6cca3ef4`
   and checks the fetched commit hash.
2. Runs Bloodshot's own `./scripts/bloodshot setup --no-oidn`, which installs
   the pinned Blood `0.0.23-f3fc22cb0` compiler and the `pkg/` snapshot under
   that temp checkout only. Nothing is installed globally and no existing
   checkout is touched.
3. Fetches BloodGrip at `11d4df0433af5e434c621bf3ec02e1b52d9391e2` into
   `src/examples/studies/bloodgrip` and copies `moves.blood` to
   `src/examples/studies/rainroom_motion.blood`.
4. Compiles `bloodshot.rainroom_motion.main` with the temp checkout's bundled
   `.toolchain/blood-0.0.23-.../bin/blood` (`--dev`).
5. Runs the generator twice and requires byte-identical `moves.json` and
   `reports.txt` (determinism check).
6. Runs `verify.mjs` on the camera files. `cinema/print.sh` checks all 116
   film frames, compares two prints of the CSS and liquid samples and
   assembles the ink plate.
7. Compares or installs `moves.json`, `reports.txt`, `cinema/handoff.json`,
   `cinema/operator.css`, `cinema/pages.css`, `cinema/pour.json` and
   `guide/field/operator.webp`. Paths outside `motion/` start at `studio/`.

`verify.mjs` checks: exact top-level keys; 46 × 7 finite numbers per track;
constant lid; start within 40 mm / 0.02 rad of Rowan; end within 60 mm /
0.02 rad pitch / 0.03 rad yaw of each target; FOV monotonic and ending on the
target; no single-frame pops (position step ≤ 0.15 m, orientation step ≤ 0.1
rad, second difference bounds); and the reports: 3 `shoulder` headers at
30 fps, each "The support can make this move.", zero `FAULT`, exactly three
`LOOK`s and all `move.ends`, plus the audit lines' endpoint, FOV and roll
numbers.

## Toolchain compatibility

Pinned and tested:

| Component | Revision | Notes |
|---|---|---|
| BloodGrip | `11d4df0433af5e434c621bf3ec02e1b52d9391e2` (main, 2026-12-28, after `v0.1.0`) | Includes the six lens sets and zoom; latest at build time. |
| Bloodshot | `b5452c9463d5064c123501a583022acd6cca3ef4` (2026-12-28) | The revision BloodGrip's README says it was tested with. |
| Blood | `0.0.23-f3fc22cb0` (`scripts/BLOOD_SHA = f3fc22cb0beab5bef698feaf274a7d472deb61af`) | Installed by Bloodshot `setup --no-oidn` inside the temp checkout. The studio runtime uses Blood `0.0.25`. |

### Tested matrix

| Bloodshot revision | Compiler used | Result |
|---|---|---|
| `b5452c9463d5064c123501a583022acd6cca3ef4` (pin) | bundled `0.0.23-f3fc22cb0` | Compiles, runs, `verify.mjs` passes; 8450-byte `moves.json`. |
| `0a23e6dfe1e2a449cc3264d5d23585790dae9ab8` (upstream HEAD, 2026-12-28) | bundled `0.0.23-f3fc22cb0` | Compiles, runs, `verify.mjs` passes; `moves.json` and `reports.txt` are byte-identical to the pin. |

The older Bloodshot `d3585dc` lacks the `Camera3D.anamorphic_squeeze` field
used by BloodGrip. The sampler uses the pinned revision above. Bloodshot's
workspace pins Blood 0.0.23, so the studio's 0.0.25 compiler rejects it.
Set `MOTION_TOOLCHAIN` to an absolute path to the matching Blood 0.0.23
toolchain to reuse it. Otherwise the build runs Bloodshot's `setup --no-oidn`
in the temporary checkout.

## Provenance

- `build.sh` fetches the upstream repositories at the pinned commits.
- BloodGrip is MIT-licensed; its camera shake, walk/run, hover and street
  recordings carry credits inside its source (`src/recordings.blood`,
  `src/rides.blood`), including CC BY 4.0 TUM-VIE and comma2k19 data.
- `moves.blood` was written for this directory; it depends on BloodGrip's
  public `Shot`/`Take`/`Report` API and Bloodshot's `Camera3D` bridge.
