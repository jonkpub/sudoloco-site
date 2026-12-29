// Offline preprocessing only. Bake the tailored standing mesh once, preserve
// finger articulation, and keep the original bind normals on retained vertices.
import {readFileSync, writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {arrivalClip,inputs,streetCast} from './sources.mjs'
import {assemble} from './rig/adapter.mjs'
import {resolve} from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'

export async function geometry(city){
 const kit=createRequire(resolve(city,'package.json'))
 const {build}=kit('esbuild')
 const lib=resolve(city,'node_modules/three')
 const {MeshoptSimplifier:simplifier}=await import(pathToFileURL(resolve(lib,'examples/jsm/libs/meshopt_simplifier.module.js')))
 const {outputFiles}=await build({
   stdin:{contents:`export * as T from 'three'
     export {pinna} from './rowan/ear.js'
     export {standingProfile} from './rowan/profile.js'`,resolveDir:inputs},
   bundle:true,write:false,format:'esm',platform:'node',minify:true,nodePaths:[resolve(city,'node_modules')]
 })
 writeFileSync('target/tailor.mjs',outputFiles[0].contents)
 const {T,pinna,standingProfile}=await import('./target/tailor.mjs')
 const arrival=arrivalClip()
 const cast=streetCast()
 const g=assemble(T,standingProfile,pinna)
 arrival.bracelet=JSON.parse(readFileSync('rig/target/bracelet.json'))
 const {position,color,skinIndex,skinWeight,normal,pattern}=g.attributes
 const lock=new Uint8Array(position.count)
 const aux=new Float32Array(position.count*7)
 for(let i=0;i<position.count;i++){
   const bone=skinIndex.getX(i)
   const cloth=pattern.getX(i)
   // Hold narrow rings across the wristband. In the smoothest parts of the
   // forearm an error-only collapse can bridge right across the fitted lug.
   const arm=position.getZ(i)-.882
   const axis=1000*(.963418912*arm+.268*(position.getY(i)+.05093))/1.16
   const band=bone===7&&cloth===0&&Math.abs(axis)<19&&Math.abs(axis-Math.round(axis/4.6)*4.6)<.27
   lock[i]=+(band||bone>=8&&bone<25||bone>=27&&bone<43||cloth===4||cloth===7||cloth===8||cloth===9||cloth===2&&position.getZ(i)>1.38||cloth===3&&position.getZ(i)<.935||cloth===10&&position.getZ(i)>.54||bone>=45&&position.getZ(i)<.011)
   for(let j=0;j<3;j++)aux[7*i+j]=color.array[3*i+j]
   for(let j=0;j<4;j++)aux[7*i+3+j]=skinWeight.array[4*i+j]/255
 }
 await simplifier.ready
 const [indices,error]=simplifier.simplifyWithAttributes(g.index.array,position.array,3,aux,7,
   [.01,.01,.01,.04,.04,.04,.04],lock,3*Math.floor(g.index.count*.34/3),.00079,['LockBorder'])
 const unique=new Map()
 for(let i=0;i<indices.length;i++){
   const j=indices[i]
   if(!unique.has(j))unique.set(j,unique.size)
   indices[i]=unique.get(j)
 }
 console.log('Standing rig triangles',g.index.count/3,'→',indices.length/3,'vertices',position.count,'→',unique.size,'relative error',error)
 const buffers=[],lookup=new Map()
 let length=0
 function append(view){
   const b=Buffer.from(view.buffer,view.byteOffset,view.byteLength)
   const off=length
   const pad=(4-b.length%4)%4
   buffers.push(b,Buffer.alloc(pad))
   length+=b.length+pad
   return [off,b.length]
 }
 function compact(attr,Type,mul=1){
   const n=attr.itemSize
   const data=new Type(n*unique.size)
   for(const [old,i] of unique)for(let j=0;j<n;j++){
     const x=attr.array[old*n+j]
     if(!Number.isFinite(x))throw Error('Invalid vertex')
     data[i*n+j]=mul===1?x:Math.round(Math.max(-1,Math.min(1,x))*mul)
   }
   return append(data)
 }
 arrival.weave=append(readFileSync('rig/target/weave.rg'))
 arrival.geometry={
   position:compact(position,Float32Array),color:compact(color,Uint16Array,65535),
   normal:compact(normal,Int16Array,32767),bones:compact(skinIndex,Uint8Array),
   weights:compact(skinWeight,Uint8Array),pattern:compact(pattern,Uint8Array),idx:append(indices)
 }
 function encode(data){
   if(typeof data==='string'&&data.length>64){
     if(!lookup.has(data))lookup.set(data,append(Buffer.from(data,'base64')))
     return lookup.get(data)
   }
   if(Array.isArray(data))return data.map(encode)
   if(data&&typeof data==='object')return Object.fromEntries(Object.entries(data).map(([k,v])=>[k,encode(v)]))
   return data
 }
 // Frame 156 is the crossing. Keep nine extra samples to blend the first
 // footfall, two for idle at 11.08 seconds, then the cyclic walk.
 const frame=arrival.count*12*4
 const source=Buffer.from(arrival.poses,'base64')
 const walk=Buffer.from(arrival.walk,'base64')
 if(arrival.count!==51||walk.length!==24*frame||source.length!==arrival.roots.length*frame)throw Error('Unexpected standing clip')
 arrival.poses=append(Buffer.concat([source.subarray(0,166*frame),source.subarray(265*frame,267*frame),walk]))
 arrival.roots=append(Float32Array.from(arrival.roots.slice(0,157).flat()))
 delete arrival.walk
 const metadata=encode({arrival,cast})
 const {geometry,poses,roots,count}=metadata.arrival
 writeFileSync('target/standing.json',JSON.stringify({geometry,poses,roots,count}))
 const packed=gzipSync(Buffer.concat(buffers),{level:6})
 writeFileSync('dist/geometry.bin.gz',packed)
 console.log('Geometry',length,'bytes, compressed',packed.length)
 return metadata
}
