// Check the actual indexed seams and compare adjacent garment depths after
// the release vertex program has moved the material. Record the worst spot
// in millimetres in Rowan's torso frame, so changes can be diagnosed.
import {T,mat,reset,step,pattern,positions,count,idx,tris,extra} from './mesh.mjs'
import {capture} from './capture.mjs'
import {pocketFit} from './denim.mjs'
import {studio} from '../../qa/browser.mjs'
import {resolve} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const kind=i=>pattern[4*i]
const tags=[[1,5],[2,5],[3,6],[4,7]]
function seams(){
 const edges=new Map(),sewn=new Map()
 function add(a,b){
   const e=a<b?a*count+b:b*count+a
   edges.set(e,(edges.get(e)||0)+1)
   const k=kind(a),l=kind(b)
   if(!tags.some(([aa,bb])=>aa===k&&bb===l||aa===l&&bb===k))return
   const side=positions[a*3]<0?'right':'left'
   const id=side+'-'+Math.min(k,l)
   const set=sewn.get(id)||new Set()
   set.add(e)
   sewn.set(id,set)
 }
 for(let i=0;i<tris.length;i+=3){
   const a=tris[i],b=tris[i+1],c=tris[i+2]
   if(!kind(a)&&!kind(b)&&!kind(c))continue
   add(a,b);add(b,c);add(c,a)
 }
 const result={}
 for(const [key,set] of sewn){
    assert(set.size>8,`missing sleeve head: ${key}`)
    for(const e of set)assert.equal(edges.get(e),2,`open seam: ${key}`)
    result[key]=set.size
 }
 assert.equal(sewn.size,8,'each layer needs two armholes')
 return result
}
const seamCounts=seams()
const poses={rest:{},reader:{time:3150},pull:{time:4440},pocket:{time:5750},walk1:{walking:1,stride:.125},walk2:{walking:1,stride:.36},walk3:{walking:1,stride:.6},walk4:{walking:1,stride:.86},chair:{sit:.68},lid:{sit:1,lid:.53},desk:{sit:1,lid:1},sofa:{x:-4.89,z:5.805,yaw:-Math.PI/2,couch:1}}
const w=400,h=720,belt=810
// Scan-convert the outside face of each garment on a 1mm grid down the
// optical axis. Triangles are evaluated barycentrically, including folds,
// placket, stitching, hems and pocket returns. The two sides are independent.
const layers=Array.from({length:12},()=>new Float32Array(w*h))
function paint(v){
 for(const t of layers)t.fill(0)
 for(let j=0;j<tris.length;j+=3){
   const a=tris[j],b=tris[j+1],c=tris[j+2],id=kind(a)
   if(!(id>=1&&id<=4||id===9||id===10)||kind(b)!==id||kind(c)!==id)continue
   if(id===1&&idx[4*a]>=43)continue // The seated thigh sits in front of the lap.
   const x0=v[3*a]*1000+w/2,z0=v[3*a+2]*1000-belt,d0=v[3*a+1]*1000
   const x1=v[3*b]*1000+w/2,z1=v[3*b+2]*1000-belt,d1=v[3*b+1]*1000
   const x2=v[3*c]*1000+w/2,z2=v[3*c+2]*1000-belt,d2=v[3*c+1]*1000
   const low=Math.max(0,Math.ceil(Math.min(z0,z1,z2))),high=Math.min(h-1,Math.max(z0,z1,z2))
   const first=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),last=Math.min(w-1,Math.max(x0,x1,x2))
   if(first>last||low>high)continue
   const det=(x1-x0)*(z2-z0)-(x2-x0)*(z1-z0)
   if(Math.abs(det)<1e-6)continue
   const near=layers[id>4?id*2-10:id*2-2],far=layers[id>4?id*2-9:id*2-1]
   for(let z=low;z<=high;z++)for(let x=first;x<=last;x++){
     const p=((x-x0)*(z2-z0)-(x2-x0)*(z-z0))/det
     const q=((x1-x0)*(z-z0)-(x-x0)*(z1-z0))/det
     if(p<0||q<0||p+q>1.00001)continue
     const d=d0+(d1-d0)*p+(d2-d0)*q,k=z*w+x
     if(-d>near[k])near[k]=-d
     if(d>far[k])far[k]=d
   }
 }
}
const stats={},maxima={}
function collect(key,min,max,u,outer,inner){
 let worst=-Infinity,x0,z0,n=0,checked=0
 for(let z=min;z<=max;z++)for(let x=-u;x<=u;x++){
    const at=(z-belt)*w+x+w/2
    const a=layers[outer][at],b=layers[inner][at]
    if(a<50||b<50)continue
    const err=b-a
    checked++
    if(err>0)n++
    if(err>worst){worst=err;x0=x;z0=z}
 }
 const record={n,checked,mm:+worst.toFixed(3),x:x0,z:z0}
 if(!maxima[key]||maxima[key].mm<record.mm)maxima[key]={...record,pose:label}
 return record
}
const band=JSON.parse(readFileSync(resolve(studio,'rig/target/bracelet.json')))
const offset=new T.Matrix4().fromArray(band.matrix)
const q=new T.Vector3()
function watch(v,inverse){
 const m=new T.Matrix4().multiplyMatrices(inverse,mat[7]).multiply(offset).invert()
 let cuff=Infinity,sleeve=Infinity,inside=-Infinity,checked=0
 for(let i=0;i<count;i++){
   const id=kind(i),x=positions[3*i],z=positions[3*i+2]
   if(x<.15||z>.998||z<.797)continue
   q.fromArray(v,i*3).applyMatrix4(m).multiplyScalar(1000/band.scale)
   const r=Math.hypot(q.y,q.z)
   if(id===6&&r<60)cuff=Math.min(cuff,q.x)
   if(id===7&&r<60)sleeve=Math.min(sleeve,q.x)
   if(id===0&&Math.abs(q.x)<9&&(idx[4*i]===7||idx[4*i]===8)){
     checked++
     inside=Math.max(inside,Math.hypot(q.y/22.68,q.z/29.32))
   }
 }
 return {cuff:+cuff.toFixed(3),sleeve:+sleeve.toFixed(3),fill:+inside.toFixed(5),checked}
}
let label
const gpu=await capture()
try{
 for(const [name,p] of Object.entries(poses)){
   label=name
   reset()
   for(let n=0;n<6;n++)step(p)
   const inv=mat[2].clone().invert()
   const palette=mat.flatMap(m=>inv.clone().multiply(m).toArray())
   const v=await gpu.points(palette,[...extra.slice(15,23)])
   assert(v.every(Number.isFinite))
   paint(v)
   const result={watch:watch(v,inv),pockets:pocketFit(v),waist:collect('waist',818,899,106,11,1)}
   for(const [a,b,u,lo,hi,tag] of [[1,2,142,866,1350,'body'],[2,3,142,894,1350,'tee'],[3,4,145,897,1350,'sweat'],[4,9,145,1270,1470,'hood']]){
    for(const face of [0,1]){
      const key=tag+(face?'Back':'Front')
      result[key]=collect(key,lo,hi,u,b===9?8+face:2*b-2+face,2*a-2+face)
    }
   }
   stats[name]=result
 }
}finally{await gpu.close()}
writeFileSync(resolve(studio,'target/drape.json'),JSON.stringify({seamCounts,stats,maxima},null,2))
console.log('Seams',seamCounts)
console.table(maxima)
console.table(Object.fromEntries(Object.entries(stats).map(([name,v])=>[name,v.watch])))

// A missing layer, an empty probe or an open pair of armholes must fail
// the release even if the remaining samples still have positive clearance.
const windows={waist:5000,bodyFront:90000,bodyBack:99000,teeFront:100000,teeBack:120000,
               sweatFront:49000,sweatBack:125000,hoodFront:3000,hoodBack:32000}
let cells=0,worst=0
assert.equal(Object.keys(stats).length,12)
for(const [name,p] of Object.entries(stats)){
 for(const [key,min] of Object.entries(windows)){
   const hit=p[key]
   assert(hit.checked>=min&&Number.isFinite(hit.mm),`${name}: insufficient coverage for ${key}`)
   assert(hit.n===0&&hit.mm<=-.5,`${name}: ${key} gap ${-hit.mm} mm at ${hit.x},${hit.z}`)
   cells+=hit.checked
 }
 const {checked,fill,cuff,sleeve}=p.watch
 assert(checked>=165&&fill>.985&&fill<=1.0001,`${name}: bracelet fit ${fill} over ${checked} samples`)
 assert(cuff>=19&&cuff<23&&sleeve>=27&&sleeve<31,`${name}: cuff ${cuff}, canvas ${sleeve}`)
 assert.equal(p.pockets.length,2)
 for(const [peak,depth,avg] of p.pockets){
    assert(peak<5&&depth>=-.05&&avg>.75&&avg<1.7,`${name}: pocket fit ${peak}, ${depth}, ${avg} mm`)
    worst=Math.max(worst,peak)
 }
}
console.log(`${cells} layer samples; ${worst} mm peak pocket distance; no breakthroughs`)
