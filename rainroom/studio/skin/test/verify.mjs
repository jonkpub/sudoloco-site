// Verify the compiled Blood skin solver against the JavaScript reference loop.
//
// Two checks:
//   1. Synthetic parts covering every flag combination (hand / rest / outline /
//      weights / elbow+gather), compared bit-for-bit against the JS loop that
//      rowan/live.js runs when window.skinMotion is absent.
//   2. The real rig (rig.json + rig.bin + motion.bin): all 135 animated parts
//      / 440,400 floats / 72 frames, with the same side+flag classification as
//      live.js, compared bit-for-bit on several frames and hand transforms.
//
// Run from studio/skin: node test/verify.mjs
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const wasmPath = join(root, '..', 'dist', 'skin.wasm')
if (!existsSync(wasmPath)) throw Error('Build the studio release first')
const { instance } = await WebAssembly.instantiate(readFileSync(wasmPath))
instance.exports.__wasm_call_ctors?.()
const M = instance.exports
for (const name of ['memory', 'blood_alloc', 'skin_state_size', 'skin_init', 'skin_set_buffers', 'skin_add_part', 'skin_step']) {
  if (!M[name]) throw Error('skin.wasm is missing export ' + name)
}

const SIDE = { none: 0, L: 1, R: 2 }
const F = { OUTER: 1, WEIGHTS: 2, ELBOW: 4 }

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// The reference JS loop, transcribed from rowan/live.js run(t).
function jsStep(parts, delta, stride, frame, hands) {
  const posOut = new Float32Array(stride)
  const outerOut = new Float32Array(stride)
  for (const part of parts) {
    const hand = part.side ? hands[part.side] : undefined
    const j = (hand ? hand.frame : frame) * stride + part.k
    const rest = part.rest
    const { weights, elbow, gather, shift } = part
    if (hand) {
      const { c, s, x, y, z, dx, dy, dz, roll } = hand
      for (let i = 0; i < rest.length; i += 3) {
        const w = weights ? weights[i / 3] : 1
        const u = rest[i] + delta[j + i] * 0.00001
        const v = rest[i + 1] + delta[j + i + 1] * 0.00001
        const i3 = part.k + i
        posOut[i3] = u + w * ((c - 1) * u - s * v + x)
        posOut[i3 + 1] = v + w * (s * u + (c - 1) * v + y)
        posOut[i3 + 2] = rest[i + 2] + delta[j + i + 2] * 0.00001 + w * z
        if (elbow) {
          const e = elbow[i / 3]
          posOut[i3] += dx * e + roll * gather[i]
          posOut[i3 + 1] += dy * e + roll * gather[i + 1]
          posOut[i3 + 2] += dz * e + roll * gather[i + 2]
        }
        if (part.flags & F.OUTER) {
          outerOut[i3] = posOut[i3] + shift[i] + w * ((c - 1) * shift[i] - s * shift[i + 1])
          outerOut[i3 + 1] = posOut[i3 + 1] + shift[i + 1] + w * (s * shift[i] + (c - 1) * shift[i + 1])
          outerOut[i3 + 2] = posOut[i3 + 2] + shift[i + 2]
        }
      }
    } else {
      for (let i = 0; i < rest.length; i++) {
        const v = rest[i] + delta[j + i] * 0.00001
        const i3 = part.k + i
        posOut[i3] = v
        if (part.flags & F.OUTER) outerOut[i3] = v + shift[i]
      }
    }
  }
  return { posOut, outerOut }
}

// Upload a scene to the wasm module and run one frame.
function runScene(scene, frame, hands, sink) {
  const { parts, stride, frames, restFlat, shiftFlat, weightsFlat, elbowFlat, gatherFlat, delta } = scene
  if (!sink || !sink.S) {
    sink = sink || {}
    const S = M.blood_alloc(M.skin_state_size(), 8) >>> 0
    M.skin_init(S)
    const alloc = (bytes, align) => M.blood_alloc(bytes, align) >>> 0
    sink.S = S
    sink.restPtr = alloc(stride * 4, 4)
    sink.shiftPtr = alloc(stride * 4, 4)
    sink.weightsPtr = alloc((stride / 3) * 4, 4)
    sink.elbowPtr = alloc((stride / 3) * 4, 4)
    sink.gatherPtr = alloc(stride * 4, 4)
    sink.side = { none: 0, L: 1, R: 2 }
    sink.deltaPtr = alloc(delta.length * 2, 2)
    sink.posPtr = alloc(stride * 4, 4)
    sink.outerPtr = alloc(stride * 4, 4)
    // Create views only after every blood_alloc so a memory.grow cannot stale them.
    const buf = M.memory.buffer
    new Float32Array(buf, sink.restPtr, stride).set(restFlat)
    new Float32Array(buf, sink.shiftPtr, stride).set(shiftFlat)
    new Float32Array(buf, sink.weightsPtr, stride / 3).set(weightsFlat)
    new Float32Array(buf, sink.elbowPtr, stride / 3).set(elbowFlat)
    new Float32Array(buf, sink.gatherPtr, stride).set(gatherFlat)
    new Int16Array(buf, sink.deltaPtr, delta.length).set(delta)
    M.skin_set_buffers(S, sink.restPtr, sink.shiftPtr, sink.weightsPtr, sink.elbowPtr, sink.gatherPtr, sink.deltaPtr, sink.posPtr, sink.outerPtr, stride)
    for (const p of parts) M.skin_add_part(S, SIDE[p.side] ?? p.side ?? 0, p.flags, p.n, p.k)
    sink.buf = buf
    // Create the output views once, exactly like rowan/live.js does. They must
    // stay valid and see every frame's writes because skin_step never allocates.
    sink.posView = new Float32Array(buf, sink.posPtr, stride)
    sink.outerView = new Float32Array(buf, sink.outerPtr, stride)
  }
  M.skin_step(
    sink.S, frame,
    1, hands.L.frame, hands.L.c, hands.L.s, hands.L.x, hands.L.y, hands.L.z,
    hands.L.dx, hands.L.dy, hands.L.dz, hands.L.roll,
    1, hands.R.frame, hands.R.c, hands.R.s, hands.R.x, hands.R.y, hands.R.z,
    hands.R.dx, hands.R.dy, hands.R.dz, hands.R.roll,
  )
  if (M.memory.buffer !== sink.buf) throw Error('skin_step grew wasm memory; persistent views would be stale')
  return { posOut: sink.posView, outerOut: sink.outerView }
}

function bits(f32) {
  return new Uint32Array(f32.buffer, f32.byteOffset, f32.length)
}

function diffCount(a, b) {
  const ba = bits(a), bb = bits(b)
  let n = 0
  for (let i = 0; i < ba.length; i++) if (ba[i] !== bb[i]) n++
  return n
}

let failures = 0
function expect(name, wasm, ref) {
  const dp = diffCount(wasm.posOut, ref.posOut)
  const do_ = diffCount(wasm.outerOut, ref.outerOut)
  const ok = dp === 0 && do_ === 0
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: pos ${dp} / outer ${do_} mismatched floats of ${wasm.posOut.length}`)
}

// ---------------------------------------------------------------------------
// 1. Synthetic scenario covering every flag combination.
{
  const rnd = mulberry32(0x5eed1234)
  const specs = [
    { side: 'none', flags: 0, n: 7 },                        // rest, no outline
    { side: 'none', flags: F.OUTER, n: 13 },                 // rest, outline (Neck-like)
    { side: 'L', flags: 0, n: 9 },                           // hand, no outline (Nails-like)
    { side: 'L', flags: F.OUTER, n: 11 },                    // hand, outline (Hand skin-like)
    { side: 'R', flags: F.OUTER | F.WEIGHTS | F.ELBOW, n: 15 }, // sleeve/drape full, right
    { side: 'L', flags: F.OUTER | F.WEIGHTS | F.ELBOW, n: 19 }, // sleeve/drape full, left
  ]
  let stride = 0
  for (const s of specs) { s.k = stride; stride += s.n * 3 }
  const restFlat = new Float32Array(stride)
  const shiftFlat = new Float32Array(stride)
  const weightsFlat = new Float32Array(stride / 3)
  const elbowFlat = new Float32Array(stride / 3)
  const gatherFlat = new Float32Array(stride)
  for (let i = 0; i < stride; i++) {
    restFlat[i] = (rnd() - 0.5) * 2
    shiftFlat[i] = (rnd() - 0.5) * 0.004
    gatherFlat[i] = (rnd() - 0.5) * 0.01
  }
  for (let i = 0; i < stride / 3; i++) {
    weightsFlat[i] = rnd()
    elbowFlat[i] = rnd()
  }
  const frames = 72
  const delta = new Int16Array(frames * stride)
  for (let i = 0; i < delta.length; i++) delta[i] = Math.floor((rnd() - 0.5) * 65536)
  const parts = specs.map(s => ({
    side: s.side, flags: s.flags, n: s.n, k: s.k,
    rest: restFlat.subarray(s.k, s.k + s.n * 3),
    shift: shiftFlat.subarray(s.k, s.k + s.n * 3),
    weights: (s.flags & F.WEIGHTS) ? weightsFlat.subarray(s.k / 3, s.k / 3 + s.n) : null,
    elbow: (s.flags & F.ELBOW) ? elbowFlat.subarray(s.k / 3, s.k / 3 + s.n) : null,
    gather: gatherFlat.subarray(s.k, s.k + s.n * 3),
  }))
  const scene = { parts, stride, frames, restFlat, shiftFlat, weightsFlat, elbowFlat, gatherFlat, delta }
  const hand = (frame, yaw) => {
    const c = Math.cos(yaw), s = Math.sin(yaw)
    return { frame, c, s, x: (rnd() - 0.5) * 0.1, y: (rnd() - 0.5) * 0.1, z: (rnd() - 0.5) * 0.1,
      dx: (rnd() - 0.5) * 0.2, dy: (rnd() - 0.5) * 0.2, dz: (rnd() - 0.5) * 0.2, roll: (rnd() - 0.5) * 0.3 }
  }
  const sink = {}
  for (let t = 0; t < 4; t++) {
    const frame = [0, 17, 35, 71][t]
    const hands = { L: hand((t * 13 + 3) % 72, 0.31 * t - 0.4), R: hand((t * 29 + 7) % 72, -0.27 * t + 0.6) }
    const ref = jsStep(parts, delta, stride, frame, hands)
    const wasm = runScene(scene, frame, hands, sink)
    expect(`synthetic frame ${frame}`, wasm, ref)
  }
}

// ---------------------------------------------------------------------------
// 2. Real rig: every animated part and the full 72-frame delta.
{
  const runtime = join(root, '..', '..', 'rowan', 'runtime')
  const rigJsonPath = join(runtime, 'rig.json')
  if (!existsSync(rigJsonPath)) {
    console.log('SKIP  real rig: runtime/rig.json not found')
  } else {
    const info = JSON.parse(readFileSync(rigJsonPath, 'utf8'))
    const rigBin = readFileSync(join(runtime, 'rig.bin'))
    const motion = readFileSync(join(runtime, 'motion.bin'))
    let offset = 0, stride = 0
    const parts = []
    const restFlatParts = []
    for (const [name, key, n, nt, animated] of info) {
      const rest = new Float32Array(rigBin.buffer, rigBin.byteOffset + offset, n * 3)
      offset += 12 * n + 12 * nt
      if (!animated) continue
      const isHand = /^(Hand • skin|Nail|Creases|Sleeve|Cuff|Drape)/.test(name)
      const side = isHand ? (rest[0] > 0 ? 'L' : 'R') : ''
      const line = !['ink', 'seam'].includes(key) && !/^Nails|Catchlight|Sclera/.test(name)
      const skinned = /^(Sleeve|Drape)/.test(name)
      let flags = 0
      if (line) flags |= F.OUTER
      if (skinned) flags |= F.WEIGHTS | F.ELBOW
      parts.push({ name, side, flags, n, k: stride, rest, skinned })
      restFlatParts.push({ k: stride, rest })
      stride += n * 3
    }
    const restFlat = new Float32Array(stride)
    for (const { k, rest } of restFlatParts) restFlat.set(rest, k)
    const rnd = mulberry32(0xabcdef01)
    const shiftFlat = new Float32Array(stride)
    const gatherFlat = new Float32Array(stride)
    for (let i = 0; i < stride; i++) {
      shiftFlat[i] = (rnd() - 0.5) * 0.004
      gatherFlat[i] = (rnd() - 0.5) * 0.01
    }
    const weightsFlat = new Float32Array(stride / 3).fill(1)
    const elbowFlat = new Float32Array(stride / 3)
    for (const p of parts) {
      if (p.skinned) {
        for (let i = 0; i < p.n; i++) {
          weightsFlat[p.k / 3 + i] = rnd()
          elbowFlat[p.k / 3 + i] = rnd()
        }
      } else if (p.flags & F.OUTER) {
        // leave weight 1; unused for unweighted parts
      }
    }
    for (const p of parts) {
      p.shift = shiftFlat.subarray(p.k, p.k + p.n * 3)
      p.weights = p.skinned ? weightsFlat.subarray(p.k / 3, p.k / 3 + p.n) : null
      p.elbow = p.skinned ? elbowFlat.subarray(p.k / 3, p.k / 3 + p.n) : null
      p.gather = gatherFlat.subarray(p.k, p.k + p.n * 3)
    }
    const delta = new Int16Array(motion.buffer, motion.byteOffset, motion.byteLength / 2)
    if (delta.length !== 72 * stride) throw Error(`delta ${delta.length} != 72*${stride}`)
    const scene = { parts, stride, frames: 72, restFlat, shiftFlat, weightsFlat, elbowFlat, gatherFlat, delta }

    const hand = (frame, yaw, x, y, z, dx, dy, dz, roll) => ({
      frame, c: Math.cos(yaw), s: Math.sin(yaw), x, y, z, dx, dy, dz, roll,
    })
    const sink = {}
    // Build once, then reuse the persistent state/buffers across frames.
    const framesToTest = [0, 17, 35, 71]
    for (let t = 0; t < framesToTest.length; t++) {
      const frame = framesToTest[t]
      const hands = {
        L: hand((t * 13 + 3) % 72, 0.4 - 0.31 * t, 0.08, -0.02, 0.01, 0.01, -0.01, 0.02, 0.03),
        R: hand((t * 29 + 7) % 72, -0.6 + 0.27 * t, -0.07, 0.03, -0.01, -0.02, 0.01, -0.01, -0.02),
      }
      const ref = jsStep(parts, delta, stride, frame, hands)
      // Populate sink on first call (runScene uploads once, then steps).
      const wasm = runScene(scene, frame, hands, sink)
      expect(`real rig frame ${frame} (${parts.length} parts, ${stride} floats)`, wasm, ref)
    }

    // Timing: warm up, then average over 20 frames each path.
    const hands = {
      L: hand(12, 0.25, 0.08, -0.02, 0.01, 0.01, -0.01, 0.02, 0.03),
      R: hand(30, -0.2, -0.07, 0.03, -0.01, -0.02, 0.01, -0.01, -0.02),
    }
    const iters = 20
    // JS reference (allocate outputs once to be fair to live.js which reuses them)
    const jsRep = new Float32Array(stride), jsOut = new Float32Array(stride)
    for (const p of parts) {
      p._pos = jsRep.subarray(p.k, p.k + p.n * 3)
      p._outer = jsOut.subarray(p.k, p.k + p.n * 3)
    }
    let t0 = performance.now()
    for (let i = 0; i < iters; i++) {
      const frame = i % 72
      for (const part of parts) {
        const handL = part.side ? hands[part.side] : undefined
        const j = (handL ? handL.frame : frame) * stride + part.k
        const rest = part.rest, { weights, elbow, gather, shift } = part
        let pos = part._pos, outer = part._outer
        if (handL) {
          const { c, s, x, y, z, dx, dy, dz, roll } = handL
          for (let k = 0; k < rest.length; k += 3) {
            const w = weights ? weights[k / 3] : 1
            const u = rest[k] + delta[j + k] * 0.00001
            const v = rest[k + 1] + delta[j + k + 1] * 0.00001
            pos[k] = u + w * ((c - 1) * u - s * v + x)
            pos[k + 1] = v + w * (s * u + (c - 1) * v + y)
            pos[k + 2] = rest[k + 2] + delta[j + k + 2] * 0.00001 + w * z
            if (elbow) {
              const e = elbow[k / 3]
              pos[k] += dx * e + roll * gather[k]
              pos[k + 1] += dy * e + roll * gather[k + 1]
              pos[k + 2] += dz * e + roll * gather[k + 2]
            }
            if (part.flags & F.OUTER) {
              outer[k] = pos[k] + shift[k] + w * ((c - 1) * shift[k] - s * shift[k + 1])
              outer[k + 1] = pos[k + 1] + shift[k + 1] + w * (s * shift[k] + (c - 1) * shift[k + 1])
              outer[k + 2] = pos[k + 2] + shift[k + 2]
            }
          }
        } else {
          for (let k = 0; k < rest.length; k++) {
            const v = rest[k] + delta[j + k] * 0.00001
            pos[k] = v
            if (part.flags & F.OUTER) outer[k] = v + shift[k]
          }
        }
      }
    }
    const jsMs = (performance.now() - t0) / iters
    t0 = performance.now()
    for (let i = 0; i < iters; i++) runScene(scene, i % 72, hands, sink)
    const wasmMs = (performance.now() - t0) / iters
    console.log(`TIMING  real rig ${iters} frames: JS reference ${jsMs.toFixed(2)} ms/frame, Blood WASM ${wasmMs.toFixed(2)} ms/frame (${(jsMs / wasmMs).toFixed(2)}x)`)
  }
}

if (failures) {
  console.error(`\n${failures} check(s) FAILED`)
  process.exit(1)
}
console.log('\nAll skin solver checks passed (bit-identical to JS reference).')
