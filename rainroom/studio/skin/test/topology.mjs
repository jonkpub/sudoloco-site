// Check all shared edges in each *skin* mesh. The smaller dense contact
// test follows just the thumb web; this covers the supporting fingers and
// the back of the pointing hand, including the transition out of typing.
import {hands} from './hands.mjs'
import assert from 'node:assert/strict'
const rig=await hands({binary:process.env.SKIN_WASM})
const {step,touch,left,palm}=rig
function topology(part){
 const {faces:f,n,rest,position}=part
 const edges=new Uint32Array(f.length)
 const map=new Map()
 let count=0
 for(let i=0;i<f.length;i+=3){
   for(let j=0;j<3;j++){
     const a=f[i+j],b=f[i+(j+1)%3]
     const k=b*n+a
     if(!map.has(k)){
       assert(!map.has(a*n+b))
       map.set(a*n+b,i)
     }else{
       edges[count++]=i;edges[count++]=map.get(k)
       map.delete(k)
     }
   }
 }
 const areas=new Float64Array(f.length/3),normals=new Float64Array(f.length)
 const record={mesh:part.name,samples:0,faces:f.length/3,pairs:count/2,boundary:map.size,negative:0,dot:1,smallest:1,largest:1}
 const who=i=>[f[i],f[i+1],f[i+2]]
 function inspect(frame,base=false){
   record.samples++
   const p=base?rest:position.array
   for(let i=0;i<f.length;i+=3){
     const a=3*f[i],b=3*f[i+1],c=3*f[i+2]
     const u=p[c]-p[b],v=p[c+1]-p[b+1],w=p[c+2]-p[b+2]
     const s=p[a]-p[b],t=p[a+1]-p[b+1],r=p[a+2]-p[b+2]
     const x=v*r-w*t,y=w*s-u*r,z=u*t-v*s
     const area=Math.sqrt(x*x+y*y+z*z)
     if(!(area>0))throw Error(`Degenerate triangle at ${frame} ${who(i)}`)
     normals[i]=x/area;normals[i+1]=y/area;normals[i+2]=z/area
     if(base)areas[i/3]=area
     const k=area/areas[i/3]
     if(k<record.smallest)record.smallest=k
     if(k>record.largest)record.largest=k
   }
   for(let j=0;j<count;j+=2){
     const a=edges[j],b=edges[j+1]
     const d=normals[a]*normals[b]+normals[a+1]*normals[b+1]+normals[a+2]*normals[b+2]
     if(d<=0)record.negative++
     if(d<record.dot){
       record.dot=d;record.worst=[frame,who(a),who(b)]
     }
   }
 }
 inspect('pattern',true)
 return {record,inspect}
}
const right=topology(palm),other=topology(left)
for(let i=0;i<=72;i++){
 const t=i/72
 step(1/40,t)
 right.inspect(`lift ${i}`)
}
for(const [u,v] of [[.51,.05],[.51,.51],[.51,.98],[.61,.8],[.98,.26],[.96,.88],[.45,.07],[.01,.48],[.47,.94]]){
 const side=u<.5?other:right
 assert(touch(1,u,v))
 for(let i=0;i<23;i++){
   if(step(1/60))side.inspect(`${u},${v} ${i}`)
 }
 assert(touch(3,u,v))
 let frames=0
 do{
   assert(frames++<45)
   if(step(1/60))side.inspect(`release ${u},${v} ${frames}`)
 }while(frames<30)
}
for(const {record} of [right,other])console.log(record)
for(const {record} of [right,other]){
 assert(record.dot>0,`${record.mesh} folded over 90° at ${record.worst}`)
 assert.equal(record.negative,0)
 assert(record.smallest>0&&Number.isFinite(record.largest))
}
