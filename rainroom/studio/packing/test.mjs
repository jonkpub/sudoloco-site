#!/usr/bin/env node
// Roundtrip + exact-bits test for the motion packer and Blood 0.0.25 wasm decoder.
// Usage: node test.mjs [path/to/motion.bin]
import fs from 'node:fs'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { packTracks, packMotion, STRIDE, FRAMES } from './adapter.mjs'

import {readTracks} from '../web/motion.js'
const here = fileURLToPath(new URL('.', import.meta.url))
const motionPath = resolve(process.argv[2] ?? join(here, '../../rowan/runtime/motion.bin'))
const raw = fs.readFileSync(motionPath)

function bytesEqual(a, b) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

// --- wasm decoder -----------------------------------------------------------
const wasmPath = join(here, '../dist/skin.wasm')
assert.ok(fs.existsSync(wasmPath), 'missing skin.wasm — run the studio build first')
const { instance } = await WebAssembly.instantiate(fs.readFileSync(wasmPath), {})
const wasm = instance.exports
wasm.__wasm_call_ctors?.()
globalThis.window={skinMotion:wasm}
function decode(data){
 const ptr=wasm.blood_alloc(data.byteLength,8)>>>0
 const out=new Uint8Array(wasm.memory.buffer,ptr,data.byteLength)
 out.set(data)
 wasm.unpack_motion(ptr,data.byteLength/2,STRIDE)
 return out
}

// --- 1. full-file pack + wasm decode ---------------------------------------
const t0 = performance.now()
const encoded = packMotion(raw)
const t1 = performance.now()
assert.equal(encoded.length, raw.length, 'packMotion must return the same length')
assert.notEqual(Buffer.compare(encoded, raw), 0, 'packed payload should differ from raw')
const decoded=decode(encoded)
const t2 = performance.now()
assert.ok(bytesEqual(decoded, raw), 'wasm decode(packMotion(motion.bin)) must equal motion.bin byte-for-byte')

let changed = 0
const ra16 = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2)
const en16 = new Int16Array(encoded.buffer, encoded.byteOffset, encoded.length / 2)
for (let i = 0; i < en16.length; i++) if (ra16[i] !== en16[i]) changed++
console.log(`motion.bin ${raw.length} bytes (${(raw.length / 1048576).toFixed(2)} MiB), stride ${STRIDE}, frames ${FRAMES}`)
console.log(`packMotion: ${(t1 - t0).toFixed(1)} ms, wasm decode: ${(t2 - t1).toFixed(1)} ms, ${changed} samples changed (delta)`)
console.log('EXACT ROUNDTRIP: PASS (wasm decode(packMotion(raw)) === raw)')

// --- 2. synthetic wrap-extreme roundtrip (JS reference) --------------------
function jsDecode(enc, stride) {
  const out = new Int16Array(enc)
  for (let i = stride; i < out.length; i++) out[i] = out[i] + out[i - stride]
  return out
}
const probes = [
  [new Int16Array([0, 1, -1, 32767, -32768, 12345, -12345]), 1],
  [new Int16Array([0, 0, 0, 32767, -32768, 0, 0, 1, -1]), 3],
]
for (const [probe, stride] of probes) {
  const enc = new Int16Array(probe.length)
  enc.set(probe)
  for (let i = stride; i < enc.length; i++) enc[i] = probe[i] - probe[i - stride]
  const back = jsDecode(enc, stride)
  assert.deepEqual(Array.from(back), Array.from(probe), 'synthetic wrap roundtrip')
}
console.log('SYNTHETIC WRAP ROUNDTRIP: PASS')

// --- 3. small wasm decode matches a hand-built delta stream ----------------
{
  const p = new Int16Array([10, 20, 30, 12, 25, 28, -5, 300, 1000])
  const e = new Int16Array(p.length)
  e.set(p)
  for (let i = 3; i < e.length; i++) e[i] = p[i] - p[i - 3]
  const ptr = wasm.blood_alloc(e.byteLength, 8) >>> 0
  assert.ok(ptr !== 0, 'small allocation failed')
  new Uint8Array(wasm.memory.buffer, ptr, e.byteLength).set(new Uint8Array(e.buffer))
  wasm.unpack_motion(ptr, e.length, 3)
  const out = new Int16Array(wasm.memory.buffer, ptr, e.length).slice()
  wasm.blood_free(ptr, e.byteLength)
  assert.deepEqual(Array.from(out), Array.from(p), 'small wasm decode')
}
console.log('SMALL WASM DECODE: PASS')

// Only the source samples reachable in the interactive rig are shipped.
// Compare every retained vertex against the 72-frame source, including the
// calibration frames that are only used when constructing the key table.
{
 const runtime=join(here,'../../rowan/runtime')
 const {layout,blobs}=packTracks(runtime,fs.readFileSync(join(here,'../inputs/rowan/keystrokes.js'),'utf8'))
 const stats=blobs.reduce((total,b)=>total+b.bytes.length,0)
 assert(stats<5*1024*1024)
 const orig=globalThis.fetch
 try{
   globalThis.fetch=async name=>new Response(blobs.find(b=>b.name===name).bytes)
   const {samples,parts,tracks}=await readTracks(wasm,layout)
   assert.equal(samples.buffer,wasm.memory.buffer)
   let offset=0,checked=0
   for(const [name,,n,,moving] of JSON.parse(fs.readFileSync(join(runtime,'rig.json'),'utf8'))){
     if(!moving)continue
     const [id,start]=parts[offset],{frames,pitch}=tracks[id]
     for(const [i,frame] of frames.entries()){
       const expected=raw.subarray(2*(frame*STRIDE+offset),2*(frame*STRIDE+offset+n*3))
       const actual=Buffer.from(samples.buffer,samples.byteOffset+2*(start+i*pitch),n*6)
       assert.equal(actual.compare(expected),0,`${name}, source frame ${frame}`)
       checked+=actual.length
     }
     offset+=n*3
   }
   assert.equal(checked,samples.byteLength)
   const ms=[['body',72],['L',16],['R',16]]
   for(const [key,n] of ms)assert.equal(tracks[key].frames.length,n)
   const tiny={parts:{},count:9,tracks:{}}
   for(const [i,[id]] of ms.entries())tiny.tracks[id]={name:'probe',start:i*3,pitch:3,frames:[0]}
   for(const [n,error] of [[7,/Overlong/],[5,/Incomplete/]]){
     globalThis.fetch=async()=>new Response(zlib.gzipSync(new Uint8Array(n)))
     await assert.rejects(readTracks(wasm,tiny),error)
   }
   tiny.tracks.L.start=5
   await assert.rejects(readTracks(wasm,tiny),/layout/)
   console.log(`Interactive tracks: ${checked} bytes exact, ${stats} gzip (${(stats/1048576).toFixed(3)} MiB)`)
 }finally{globalThis.fetch=orig}
}
{
 const runtime=join(here,'../../rowan/runtime')
 // The shipping foreground rig has compact mesh offsets as well as compact
 // tracks. Verify the exact draw order, indices and source frame for each.
 const fg=packTracks(runtime,fs.readFileSync(join(here,'../inputs/rowan/keystrokes.js'),'utf8'),wasmPath,true)
 assert.deepEqual(Object.keys(fg.layout.tracks),['L','R'])
 const origBind=fs.readFileSync(join(runtime,'rig.bin'))
 const old=globalThis.fetch
 try{
   globalThis.fetch=async name=>new Response(fg.blobs.find(b=>b.name===name).bytes)
   const {samples,tracks,parts}=await readTracks(wasm,fg.layout)
   let offset=0,dst=0,checked=0,a=0,b=0,i=0
   for(const row of JSON.parse(fs.readFileSync(join(runtime,'rig.json'),'utf8'))){
     const [name,,n,t,animated]=row
     const size=12*(n+t)
     if(animated&&/^(Hand • skin|Nail|Creases|Sleeve|Cuff|Drape)/.test(name)){
       assert.deepEqual(row,fg.info[i++])
       assert.equal(origBind.subarray(a,a+size).compare(fg.bind.subarray(b,b+size)),0,name)
       const [id,start]=parts[dst],{frames,pitch}=tracks[id]
       for(const [j,frame] of frames.entries()){
         const src=2*(frame*STRIDE+offset)
         const actual=Buffer.from(samples.buffer,samples.byteOffset+2*(start+j*pitch),6*n)
         assert.equal(actual.compare(raw.subarray(src,src+n*6)),0,`${name}, foreground frame ${frame}`)
         checked+=actual.length
       }
       dst+=3*n;b+=size
     }
     a+=size
     if(animated)offset+=3*n
   }
   assert.equal(i,fg.info.length);assert.equal(checked,samples.byteLength);assert.equal(b,fg.bind.length)
   const gzip=fg.blobs.reduce((sum,b)=>sum+b.bytes.length,0)
   assert(gzip<1450000)
   console.log(`Release: ${i} arm parts, ${b} bind bytes, ${checked} motion bytes exact, ${gzip} motion gzip`)
 }finally{globalThis.fetch=old}
}
console.log('\nALL PASS')
