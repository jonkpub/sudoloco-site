# Rowan

`src/` evaluates a continuous body pose for the landing, the walk through the
apartment, sitting down, opening the laptop and getting up. `host.js` applies
the result to the chair, hinge, landing, skeleton and contact shadows.
`view.js` builds the Three.js skinned mesh; `drape.js` binds its garment
surfaces. The separate foreground arms appear after the lens clears the body.

The rig compiler writes the seated gaze table. The geometry build combines
the standing cut with the clip in `inputs/rowan/animation.json.gz` and writes
the manifest for numerical checks to `target/standing.json`. The animation
and camera modules use separate WebAssembly memories. The host copies the
director's 15 values into the actor heap each frame.

Run `blood test` in this package. After a [studio build](../README.md),
run these from `studio/`:

```sh
node actor/test/gait.mjs
node actor/test/drape.mjs
node actor/test/joints.mjs
```

With `node serve.mjs` running, `node actor/test/verify.mjs` drives the real
scene and writes its captures and contact report to `target/actor/`.
