# Seated arms and handheld contact

The Blood skin module decodes motion tracks, deforms hand and sleeve vertices,
computes normals and outlines, moves the watch, and solves the phone grip,
touch response and contact lighting. `web/skin.js` binds persistent memory
views to Three.js attributes. Each part has a dirty bit so the browser updates
only surfaces that changed. `web/keyboard.js` drives key travel and the hand
transforms from the same clock.

Run `blood test` in this package. After a [studio build](../README.md),
run these checks from `studio/`:

```sh
node skin/test/verify.mjs
node skin/test/keyboard.mjs
node skin/test/pattern.mjs
node skin/test/watch.mjs
node skin/test/grip.mjs
node skin/test/topology.mjs
DENSE=1 node skin/test/touch.mjs
RATE=60 node skin/test/swipe.mjs
```

The first check compares `skin_step` against the reference loop. The keyboard
check exercises the production binding, WASM-backed attributes, normals,
key contact and release across frame rates. The remaining checks cover the
garment cut, wrist fit, grip and touch motion. The topology check follows
every shared edge on both hands during pickup, press and release. The touch
check also measures how far the supporting fingertips slide on the case.
The swipe check follows both hands through a change of contact.
