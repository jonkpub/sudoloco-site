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
| `build.sh` | Reproducible build. Fetches pinned upstreams into an isolated temp directory, installs Bloodshot's pinned compiler there, compiles, runs twice, verifies, and writes `moves.json` and `reports.txt`. |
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
| `phone` | Rowan | `[.496, .445, 1.85, -1.43, 0, -1.69, 46]` | `phone` closeup over the repositioned Phone |
| `room` | Rowan | `[2.98, 1.35, 4.84, -.256, .798, -1.69, 47]` | `Room` in `rowan/build.js` |

- **Rowan** is `[1.87, .83, 3.58, -.21, .91, -1.69, 47]` from `rowan/build.js`.
- The Rowan viewer runs `rowan/live.js`, which repositions the devices:
  `Notebook` at `(0.008, 0.0014, 1.766)` and `Phone` at
  `(0.496, 0.001, 1.793)` (scaled `0.355` and `0.365`). The laptop and phone
  arrivals above are the closeup framings for those placements, from the
  framing pass. They are used verbatim; the older `main.js` demo originals
  (`laptop.position.set(0, .004, .57)`, `phone.position.set(1.27, .004, .69)`)
  are **not** used for these shots.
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
  44° / 46° across the move. Room stays at 47°, so it has no zoom.
- **Sampling:** `take.at(t)` gives the performed pose (`eye`, `tilt_deg`,
  `pan_deg`); `take.camera(t, 4/3)` is BloodGrip's bridge to a Bloodshot
  `Camera3D`, whose `fov_y_deg` is written as `fov`. `pose_of(camera, 1.0)`
  is round-tripped against `take.at(t)` at all 46 samples of every move; any
  disagreement fails the build.

Why `.Shoulder` and not a gimbal or dolly? Probes with the same marks at
1.5 s made `.Gimbal`, `.Dolly` and `.Stabilizer` fault (`travel.acceleration`
8.98 m/s² against 7.5 / 4.5 / 7.0 limits, plus turn faults for the steep phone
tilt). `.Shoulder` (travel 7 m/s, 9 m/s²; turn 165°/s, 780°/s²) can make all
three moves, and the hand-held give is the point of BloodGrip.

## BloodGrip reports and results

Generated `reports.txt` (30 fps check):

| Move | Peak speed | Peak turn | Start error on Rowan | End error on target | Max \|roll\| (omitted) | FOV |
|---|---|---|---|---|---|---|
| `laptop` | 3.24 m/s | 75.1 °/s | 11.9 mm / 0.33° | 31.9 mm / 0.99° | 1.77° | 47.000° → 44.000° |
| `phone` | 2.99 m/s | 120.9 °/s | 11.9 mm / 0.33° | 34.9 mm / 0.89° | 1.47° | 47.000° → 46.000° |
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
- Peak per-frame steps in `moves.json`: 0.108 m / 2.52° (laptop), 0.102 m /
  4.03° (phone), 0.079 m / 0.35° (room); no pops or cuts.

## Build and verify

Requirements: `bash`, `git`, `node` (18+), and network access to GitHub for
the first fetch of the pinned Bloodshot, BloodGrip, pinned Blood 0.0.23
compiler and workspace packages. macOS arm64 was used here; Bloodshot's setup
also supports Linux x86_64/aarch64.

```sh
cd rainroom/studio/motion
./build.sh          # fresh isolated build + verify + install moves.json and reports.txt
node verify.mjs     # re-verify the checked-in files only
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
6. Runs `verify.mjs` on the generated pair; only then installs them here.

A cold run including downloads took about 1 min 17 s on this Mac.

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
