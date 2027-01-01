// Match the editor's BufferGeometry transforms and merge order. Exercise
// indexed and non-indexed sources, individual box faces, atlas coordinates,
// a non-uniform transform and a keyboard large enough for 32-bit indices.
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {batchWriter} from '../web/batches.js'
import {labs,studio,city} from '../qa/browser.mjs'
const T=await import(pathToFileURL(resolve(city,'node_modules/three/build/three.module.js')))
const {mergeGeometries}=await import(pathToFileURL(labs.resolve('three/addons/utils/BufferGeometryUtils.js')))
const M=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(resolve(studio,process.env.PORTAL_WASM||'dist/portal.wasm')))).exports
const writer=batchWriter(T,M)
let vertices=0,indices=0,originalMs=0,wasmMs=0
const cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(.5,.7,1,36),flat=new T.PlaneGeometry().toNonIndexed()
const make=(count,lit,mapped,keyboard)=>{
 const list=[]
 const holder=new T.Object3D()
 for(let i=0;i<count;i++){
   const geometry=[cube,tube,flat][i%3]
   holder.position.set(i*.123,Math.sin(i*.26),i%20-9)
   holder.rotation.set(.123*i,-.952*i,1.728*i)
   holder.scale.set(.52+.03*(i%7),.007*(1+i%11),.825)
   holder.updateMatrix()
   const part=i%6===0?cube.groups[i%5]:null
   list.push({g:geometry,transform:holder.matrix.toArray(),key:i%78+1,
      color:new T.Color(0xa26f11+i),start:part?.start||0,count:part?.count??geometry.index?.count??geometry.attributes.position.count})
 }
 return {list,keyboard,mat:lit?new T.MeshLambertMaterial({map:mapped?new T.Texture():null}):new T.MeshBasicMaterial({map:mapped?new T.Texture():null}),
   vertices:list.reduce((n,{g})=>n+g.attributes.position.count,0),indices:list.reduce((n,item)=>n+item.count,0)}
}
function reference({list,mat,keyboard}){
 const geometries=list.map(({g,transform,color,key,start,count})=>{
   const obj=g.clone().applyMatrix4(new T.Matrix4().fromArray(transform))
   const n=obj.attributes.position.count
   if(!mat.isMeshLambertMaterial)obj.deleteAttribute('normal')
   if(!mat.map){
     obj.deleteAttribute('uv')
     const out=new Float32Array(n*3)
     for(let at=0;at<out.length;at+=3)color.toArray(out,at)
     obj.setAttribute('color',new T.BufferAttribute(out,3))
   }
   if(keyboard)obj.setAttribute('keyNumber',new T.BufferAttribute(new Float32Array(n).fill(key),1))
   const order=obj.index?.array.slice(start,start+count)??Uint32Array.from({length:n},(_,i)=>i)
   obj.setIndex(new T.BufferAttribute(order,1))
   obj.clearGroups()
   return obj
 })
 const mesh=mergeGeometries(geometries,false)
 mesh.computeBoundingSphere()
 return mesh
}
const runs=[make(125,false,false,false),make(1642,true,true,true),make(800,true,false,true),make(60,false,true,false)]
const all=[]
try{
 for(const batch of runs){
   const t=performance.now(),before=reference(batch),start=performance.now()
   const after=writer.write(batch,batch.keyboard)
   wasmMs+=performance.now()-start
   originalMs+=start-t
   all.push([before,after])
 }
}finally{writer.release()}
// The first group must still be drawable after the next group grew the heap.
for(const [a,b] of all){
 assert.deepEqual(a.boundingSphere,b.boundingSphere)
 assert.deepEqual(a.index.array,b.index.array)
 assert.deepEqual(Object.keys(a.attributes).sort(),Object.keys(b.attributes).sort())
 for(const name of Object.keys(a.attributes)){
   assert.equal(a.attributes[name].itemSize,b.attributes[name].itemSize)
   assert.deepEqual(a.attributes[name].array,b.attributes[name].array,'different '+name)
 }
 vertices+=b.attributes.position.count
 indices+=b.index.count
}
assert(all.some(([,g])=>g.index.array instanceof Uint32Array))
console.log(`${vertices} vertices, ${indices} indices, all attributes and spheres identical; Three ${originalMs.toFixed(2)} ms, Blood ${wasmMs.toFixed(2)} ms`)
