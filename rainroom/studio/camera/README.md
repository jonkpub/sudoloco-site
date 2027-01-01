# Rain Room camera

`journey.blood` places the lens and coordinates approach, seating and device
views. `follow.blood` measures motion after collision handling. It uses the
next visible route segments, walking pace and clearance on both shoulders to
set lead, orbit, height and field of view. A held direction stays aligned with
the visitor's pan while the camera swings. A drag takes priority, followed by
a short grace period. Stopping settles the shot; reduced motion suppresses the
automatic travel effects.

`surfaces.blood` budgets the mobile drawing buffer by area, with extra
detail when the laptop or handset fills the shot. The displayed aspect
and picking rays follow the viewport throughout a resize. The backing
buffer changes once the toolbar or orientation settles. Static paintings
use the original logical coordinates on smaller canvases. Pixel filters,
scanline warps and sliced sign artwork retain their source grids. The two
interactive displays always keep their full texture sizes.

`gate.blood` opens the portrait lens as the camera clears the shoulder.
`exposure.blood` times the highlight compression during the entrance and
the approach to each device. It follows the requested destination through
reversals, so the exposure stays continuous when passing the keyboard on
the way to the phone. If a visitor changes course at the keyboard, focus
returns to the guest as the view clears. The last row of keys crosses the
cuffs before the desk brightens. Across portrait and landscape the same
195 ms fade limits the change in light, even after a reversal. On the
way out of a clear laptop view, the camera accelerates as the shutter
closes. This gives the keys time to dim before they cross the cuffs.
Returning from the phone keeps the same speed through the shaded desk.

At rest the renderer skips the full-screen pass. Two more channels
control the hand colour and line work near the glass.

Leaving a view releases its input immediately. The first draw after a
clock reset can still show the previous pose, so the camera checks both
the pose and the requested destination before returning focus.

`weather.blood` controls eight layers of rain. Each layer has five
repeating strips that share one material. As the camera approaches the
window, wider streaks become more transparent. The original values return
when the camera reaches the desk.

`paths.mjs` computes the route tables in PsychoScript from the same furniture
footprints used by the room. The release build compiles them into
`dist/camera.wasm`. Use the [studio build](../README.md) after changing the
floor plan. For authored device moves see [motion](../motion/README.md).

Run `blood test`, `blood check` and `blood lint` here. From `studio/`,
`node routes.mjs`, `node qa/tracking.mjs` and `node qa/orbit.mjs` exercise
routes, interruption, frame rates and aspect ratios. With the local preview
running, `node qa/follow.mjs` checks projected framing and manual control.
`node qa/exposure.mjs` checks the rendered frame during pickup, reversal,
resize, replay and skip. It also switches on reduced motion during a move.
`node qa/sightlines.mjs` tests actual scene triangles. Use `KEYS=1` for
keyboard travel or `ORBIT=1` for manual angles. Captures go to `target/`.
