# Rain Room • DOM edition

This desktop edition uses 55 fixed camera compositions. Neon is the entry point.
Open the camera name to browse the shots, or use the arrows to step through
them. Zoom reveals five framing choices. Apartment views also have light
switches. Pause freezes the current shot; changing cameras starts a new shot.
The browser's reduced-motion preference disables motion.

## Build

Use Blood 0.0.25 and a configured checkout of `anomalyco/bloodshot` at
`d3585dc2473cb2bb86b89c405bec1aa82001fc01` with its matching `pkg/` tree and bundled Blood 0.0.23 toolchain. Pass an absolute path.
From this directory on macOS:

```sh
blood run build.blood -- /path/to/bloodshot
blood test
```

Open `dist/index.html` directly or serve the contents of `dist/` together.
The build needs `git`, `cp` and `blood` on PATH. It copies the Bloodshot
workspace into a temporary directory under `target/` to compile the score.
It leaves the source checkout alone. Edit the Blood sources and rebuild;
`dist/` is disposable.

## Rendering

`bloodshot/score.blood` uses Bloodshot's `Timeline`, `BeatGrid` and easing
curves. It samples named tracks into `score.css` at build time. The stage
uses a 19-second entrance, a 10-second weather cycle, and a three-beat
camera settle. `src/main.blood` composes the layers on a 1600 × 900 stage
and writes one HTML document per camera. The browser handles playback,
links, focus, popovers and form controls natively. The page policy blocks
scripts, media and network requests other than local stylesheets.

This is a 2.5D interpretation. Each view has its own framing, and the
original free-flight 3D camera and skeletal simulation are not part of this
edition. Camera links use page paths; opening a new page resets the shot
clock. The original Three.js viewer remains separate.