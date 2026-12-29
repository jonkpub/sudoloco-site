# Rain Room camera

`journey.blood` places the lens and coordinates approach, seating and device
views. `follow.blood` measures motion after collision handling. It uses the
next visible route segments, walking pace and clearance on both shoulders to
set lead, orbit, height and field of view. A held direction stays aligned with
the visitor's pan while the camera swings. A drag takes priority, followed by
a short grace period. Stopping settles the shot; reduced motion suppresses the
automatic travel effects.

`paths.mjs` computes the route tables in PsychoScript from the same furniture
footprints used by the room. The release build compiles them into
`dist/camera.wasm`. Use the [studio build](../README.md) after changing the
floor plan. For authored device moves see [motion](../motion/README.md).

Run `blood test`, `blood check` and `blood lint` here. From `studio/`,
`node routes.mjs`, `node qa/tracking.mjs` and `node qa/orbit.mjs` exercise
routes, interruption, frame rates and aspect ratios. With the local preview
running, `node qa/follow.mjs` checks projected framing and manual control.
`node qa/sightlines.mjs` tests actual scene triangles. Use `KEYS=1` for
keyboard travel or `ORBIT=1` for manual angles. Captures go to `target/`.
