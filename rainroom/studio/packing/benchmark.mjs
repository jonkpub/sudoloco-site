#!/usr/bin/env node
// Bandwidth benchmark: raw motion.bin vs temporal-delta packed motion.bin,
// plus the transpose variants that were considered.
// Matches studio/build.mjs chunking (16 MiB chunks, gzip level 4).
// Usage: node benchmark.mjs [path/to/motion.bin]
import fs from 'node:fs'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
import { packMotion, STRIDE, FRAMES } from './adapter.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const motionPath = resolve(process.argv[2] ?? join(here, '../../rowan/runtime/motion.bin'))
const raw = fs.readFileSync(motionPath)
const CHUNK = 16 * 1024 * 1024
const MiB = 1024 * 1024
const n16 = raw.length / 2
const src = new Int16Array(raw.buffer, raw.byteOffset, n16)

const t0 = performance.now()
const pack = packMotion(raw)
const t1 = performance.now()
if (pack.length !== raw.length) throw Error('packMotion length changed')

function chunked(buf, level = 4, chunk = CHUNK) {
  let total = 0
  for (let i = 0; i < buf.length; i += chunk)
    total += zlib.gzipSync(buf.subarray(i, i + chunk), { level }).length
  return total
}
function whole(buf, level = 6) { return zlib.gzipSync(buf, { level }).length }

// Alternative transforms for the comparison table.
function deltaBuf() {
  const out = new Int16Array(n16)
  out.set(src)
  for (let i = STRIDE; i < n16; i++) out[i] = src[i] - src[i - STRIDE]
  return Buffer.from(out.buffer)
}
function transposeBuf() {
  const out = new Int16Array(n16)
  for (let c = 0; c < STRIDE; c++) for (let f = 0; f < FRAMES; f++) out[c * FRAMES + f] = src[f * STRIDE + c]
  return Buffer.from(out.buffer)
}
function transposeDeltaBuf() {
  const t = new Int16Array(n16)
  for (let c = 0; c < STRIDE; c++) for (let f = 0; f < FRAMES; f++) t[c * FRAMES + f] = src[f * STRIDE + c]
  for (let c = 0; c < STRIDE; c++)
    for (let f = FRAMES - 1; f >= 1; f--) t[c * FRAMES + f] = (t[c * FRAMES + f] - t[c * FRAMES + f - 1]) & 0xffff
  return Buffer.from(t.buffer)
}

const rawL4 = chunked(raw, 4)
const packL4 = chunked(pack, 4)
const rawW = whole(raw)
const packW = whole(pack)

console.log(`motion.bin raw: ${raw.length} bytes (${(raw.length / MiB).toFixed(2)} MiB), stride ${STRIDE}, frames ${FRAMES}`)
console.log(`packed:         ${pack.length} bytes (same length, temporal delta)`)
console.log(`packMotion:     ${(t1 - t0).toFixed(1)} ms (Node, single-threaded)`)
console.log('')
console.log('gzip, 16 MiB chunks, level 4 (matches studio/build.mjs motion*.bin.gz):')
console.log(`  raw     ${(rawL4 / MiB).toFixed(3).padStart(8)} MiB  (${rawL4} bytes)`)
console.log(`  packed  ${(packL4 / MiB).toFixed(3).padStart(8)} MiB  (${packL4} bytes)`)
console.log(`  saved   ${((rawL4 - packL4) / MiB).toFixed(3)} MiB  (${(100 * (rawL4 - packL4) / rawL4).toFixed(1)}% smaller)`)
console.log('')
console.log('gzip whole file, level 6:')
console.log(`  raw     ${(rawW / MiB).toFixed(3).padStart(8)} MiB`)
console.log(`  packed  ${(packW / MiB).toFixed(3).padStart(8)} MiB  (${(100 * (rawW - packW) / rawW).toFixed(1)}% smaller)`)
console.log('')
console.log('transform comparison (whole-file gzip level 4, MiB):')
const variants = {
  'raw': raw,
  'temporal delta': Buffer.from(pack),
  'transpose': transposeBuf(),
  'transpose + delta': transposeDeltaBuf(),
}
for (const [name, buf] of Object.entries(variants))
  console.log(`  ${name.padEnd(18)} ${(whole(buf, 4) / MiB).toFixed(3).padStart(8)} MiB`)