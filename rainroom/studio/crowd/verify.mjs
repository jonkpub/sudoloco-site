import {streetCast} from '../sources.mjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const c=new WebAssembly.Instance(new WebAssembly.Module(readFileSync('dist/crowd.wasm'))).exports
const data=streetCast()
const put=arr=>{
 const ptr=c.blood_alloc(arr.byteLength,8)
 new Uint8Array(c.memory.buffer,ptr,arr.byteLength).set(new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength))
 return [ptr,arr.length]
}
const bytes=s=>Buffer.from(s,'base64')
const coords=s=>{const b=bytes(s);return new Int16Array(b.buffer,b.byteOffset,b.length/2)}
let error=0,count=0
for(const [id,raw] of Object.entries(data)){
 const x=Float32Array.from(coords(raw.xyz),v=>v/8192),w=bytes(raw.weight)
 const r=c.blood_alloc(c.rig_size(),8),src=put(x),weights=put(w),out=c.blood_alloc(x.byteLength,8)
 for(const [i,key] of ['walk','jog','idle'].entries()){
   const [n,b,h]=raw[key]
   const a=coords(b),p=put(a),hands=put(coords(h))
   for(const t of [-.94,.014,.41,1,2.92]){
     assert(c.palette(r,...p,...hands,t,+id,i))
     assert(c.deform(r,...src,...weights,out,x.length))
     const matrices=new Float32Array(c.memory.buffer,r,252)
     const values=new Float32Array(c.memory.buffer,out,x.length)
     const f=(t-Math.floor(t))*n,j=Math.floor(f),u=f-j
     for(let m=0;m<252;m++){
       if(m>=48&&m<60)continue
       const expected=(a[j*252+m]*(1-u)+a[(j+1)%n*252+m]*u)/8192
       error=Math.max(error,Math.abs(expected-matrices[m]))
     }
     for(let k=0;k<x.length;k+=3){
       const sample=q=>matrices[q]*x[k]+matrices[q+1]*x[k+1]+matrices[q+2]*x[k+2]+matrices[q+3]
       for(let axis=0;axis<3;axis++){
         const weight=w[k+2]/255
         const ref=weight*sample(w[k]*12+axis*4)+(1-weight)*sample(w[k+1]*12+axis*4)
         error=Math.max(error,Math.abs(ref-values[k+axis]))
         count++
       }
     }
   }
 }
}
console.log('Compared',count,'street coordinates. Peak WASM error',error)
assert(error<.000002)