# Motion packing

`adapter.mjs` reads the viewer's interleaved 72-frame `motion.bin` and rig
manifest. For the release, `packTracks` selects the neutral pose and the three
calibrated frames for each finger. It packs each side independently, keeping
the original source offsets and compacting the foreground destination. The
full body uses the standing clip. `inputs/rowan/keystrokes.js` is the shared
reference for the packer and keyboard checks.

Blood's `pack_motion` and `unpack_motion` in the skin module use reversible
16-bit temporal deltas. `web/motion.js` validates the layout and streams each
gzip file into the WebAssembly heap. The loader checks for short or overlong
tracks before decoding. Typed views are refreshed after memory growth.

After the [studio build](../README.md), run `node packing/test.mjs` from
`studio/` to compare the complete source clip, wraparound samples, interactive
tracks, release bind data and both arm channels byte for byte. Run
`node packing/benchmark.mjs` to compare compression methods.
