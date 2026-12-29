# Rowan rig compiler

`blood run --release rig.main` reads `../art/arrival.json` and the seated
files under `../rowan/runtime/` relative to the viewer's studio directory.
Run it from this package, or run the [studio build](../README.md) to consume
its outputs. The compiler generates the standing cut, wrist profiles, sleeve
weights, foreground arm buffers and actor gaze data. `adapter.mjs` assembles
the cut with the fitted ears and standing profile. The browser consumes the
packed geometry and hand tracks.

Run `blood test` here. From `studio/`, `node skin/test/pattern.mjs` compares
the generated garment and attachment data against the fitted reference.
`node actor/test/drape.mjs` samples the moving garment surfaces and watch.
