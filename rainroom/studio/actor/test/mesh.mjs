import {city} from '../../sources.mjs'
// Use the release mesh and its build manifest. Attribute padding, vertex order
// and triangle count can change whenever the simplifier sees a garment edit.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath,pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'

const root=fileURLToPath(new URL('../../',import.meta.url))
export const T=await import(pathToFileURL(resolve(city,'node_modules/three/build/three.module.js')))
const bytes=gunzipSync(readFileSync(resolve(root,'dist/geometry.bin.gz')))
const raw=JSON.parse(readFileSync(resolve(root,'target/standing.json')))
function array(key,Type){
 const [off,n]=key
 assert.equal(n%Type.BYTES_PER_ELEMENT,0)
 assert(off>=0&&off+n<=bytes.length)
 return new Type(bytes.buffer,bytes.byteOffset+off,n/Type.BYTES_PER_ELEMENT)
}
const roots=array(raw.roots,Float32Array),poses=array(raw.poses,Float32Array)
const {geometry:g}=raw
export const positions=array(g.position,Float32Array)
export const pattern=array(g.pattern,Uint8Array)
export const colors=array(g.color,Uint16Array)
export const count=positions.length/3
export const idx=array(g.bones,Uint8Array)
export const weights=array(g.weights,Uint8Array)
export const tris=array(g.idx,Uint32Array)
assert.equal(idx.length,count*4)
assert.equal(weights.length,idx.length)
assert.equal(colors.length,positions.length)
assert.equal(tris.length%3,0)
assert.equal(raw.count,51)
assert.equal(poses.length,raw.count*12*192)
assert.equal(roots.length,157*4)
assert(tris.every(i=>i<count))
export const M=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(resolve(root,process.env.ACTOR_WASM||'dist/actor.wasm')))).exports
M.__wasm_call_ctors?.()
const S=M.blood_alloc(M.actor_state_size(),8)
const wp=M.blood_alloc(poses.byteLength,8),rp=M.blood_alloc(roots.byteLength,8)
const n=25+raw.count*16+24,ptr=M.blood_alloc(n*8,8),input=M.blood_alloc(15*8,8)
new Float32Array(M.memory.buffer,wp,poses.length).set(poses)
new Float32Array(M.memory.buffer,rp,roots.length).set(roots)
const state=new Float64Array(M.memory.buffer,input,15)
export const out=new Float64Array(M.memory.buffer,ptr,n)
export const extra=out.subarray(25+raw.count*16)
export const mat=Array.from({length:raw.count},()=>new T.Matrix4())
const parent=new T.Matrix4(),ax=new T.Matrix4().makeRotationX(-Math.PI/2).scale(new T.Vector3(1.56,1.56,1.56))
export const local=new T.Matrix4()
const v=new T.Vector3()
export const pt=(bone,...pos)=>v.set(...pos).applyMatrix4(mat[bone]).clone()
let now
export function reset(){
 now=10000
 assert(M.actor_init(S,wp,poses.length))
}
export function step({x=-1.065,z=2.855,yaw=Math.PI/2,sit=0,couch=0,lid=0,stride=0,walking=0,dt=1/60,time=now+1000*dt}={}){
 now=time
 state.set([time*.001,x,z,yaw,stride,sit,lid,0,0,0,walking,0,0,0,couch])
 assert(M.actor_frame(S,wp,poses.length,rp,roots.length,input,15,0,ptr,n))
 assert(out.every(Number.isFinite))
 parent.makeRotationY(out[3]).setPosition(out[0],out[1],out[2])
 local.copy(parent).multiply(ax.setPosition(out[4],0,0))
 for(let i=0;i<mat.length;i++)mat[i].fromArray(out,25+i*16).premultiply(local)
 return out
}
export const vert=(i,dst)=>{
 const a=i*3, b=i*4
 dst.set(0,0,0)
 for(let k=0;k<4;k++)if(weights[b+k])dst.addScaledVector(v.fromArray(positions,a).applyMatrix4(mat[idx[b+k]]),weights[b+k]/255)
 return dst
}
reset()
