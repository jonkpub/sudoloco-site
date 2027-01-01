import {district,streetCast} from '../sources.mjs'
// Compare the displayed cast against the artist's original shape and ink,
// including secondary characters that reuse or recolour the first 14.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {labs,studio} from '../qa/browser.mjs'
const T=await import(labs.resolve('three').replace(/three\.cjs$/,'three.module.js'))
const raw=streetCast()
const moved=[]
let size=0
const pack=entry=>{
  if(typeof entry==='string'&&entry.length>64){
    const bytes=Buffer.from(entry,'base64')
    const start=size,pad=(4-bytes.length%4)%4
    size+=bytes.length+pad
    moved.push(bytes,Buffer.alloc(pad))
    return [start,bytes.length]
  }
  if(Array.isArray(entry))return entry.map(pack)
  if(entry&&typeof entry==='object')return Object.fromEntries(Object.entries(entry).map(([k,v])=>[k,pack(v)]))
  return entry
}
const {instance:{exports:m}}=await WebAssembly.instantiate(readFileSync(resolve(studio,process.argv[2]||'dist/crowd.wasm')))
m.__wasm_call_ctors?.()
const packed=pack(raw)
const roomGeometry=Uint8Array.from(Buffer.concat(moved)).buffer
function load(path,data){
  const src=readFileSync(path,'utf8').replace(/^import.*$/gm,'').replaceAll('export function','function')
  return new Function('T','cast','window',src+'\nreturn {streetActor,streetPhases}')(T,data,{roomGeometry,crowdMotion:m})
}
const ref=load(resolve(district,'streetcast.js'),raw),runtime=load(resolve(studio,'crowd/host.js'),packed)
const ids=Object.keys(raw).map(Number)
function make(env){
  const root=new T.Group(),parent=new T.Group()
  root.add(parent)
  const t=performance.now()
  const actors=[...ids,...ids,...ids].map((id,i)=>env.streetActor(parent,id,'Walker '+i))
  return {actors,ms:performance.now()-t}
}
const a=make(ref),b=make(runtime)
const values={positions:0,colors:0,hand:0},peak={...values}
function compare(x,y,key){
  assert.equal(x.length,y.length)
  for(let i=0;i<x.length;i++)peak[key]=Math.max(peak[key],Math.abs(x[i]-y[i]))
  values[key]+=x.length
}
for(const [i,left] of a.actors.entries()){
  const right=b.actors[i]
  const x=left.mesh.geometry,y=right.mesh.geometry
  assert.equal(left.mesh.name,right.mesh.name)
  assert.equal(left.stride,right.stride)
  assert.deepEqual(x.index.array,y.index.array)
  compare(x.attributes.color.array,y.attributes.color.array,'colors')
  for(const [phase,kind] of [[0,'idle'],[.08,'walk'],[-.5,'jog'],[2.621,'idle'],[3.9999,'walk']]){
    left.pose(phase,kind)
    right.pose(phase,kind)
    compare(x.attributes.position.array,y.attributes.position.array,'positions')
    compare(left.hand.toArray(),right.hand.toArray(),'hand')
  }
}
assert.deepEqual(ref.streetPhases(),runtime.streetPhases())
const [first,other]=[b.actors[0],b.actors[ids.length]].map(v=>v.mesh.geometry)
assert.notEqual(first.attributes.color.array.buffer,other.attributes.color.array.buffer)
assert.notEqual(first.attributes.position.array.buffer,other.attributes.position.array.buffer)
assert.equal(first.index,other.index)
console.log({values,peak,sourceMs:a.ms,wasmMs:b.ms,memory:m.memory.buffer.byteLength})
assert(peak.positions<.000002 && peak.hand<.000002)
assert(peak.colors<.000002,'Rest-pose illumination changed')
