// Inspect both WASM meshes against the original independent watch model,
// including every link, cap, bevel, print registration and case extremum.
import {labs,studio,city} from '../../qa/browser.mjs'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const file=p=>readFileSync(resolve(studio,p),'utf8')
const T=await import(labs.resolve('three').replace(/three\.cjs$/,'three.module.js'))
const strip=s=>s.replace(/^import.*$/gm,'').replaceAll('export ','')
const {cutWatch}=new Function('T',strip(file('web/watch.js'))+'\nreturn {cutWatch}')(T)
const kit=file('../kit.js').split('export function shadow')[0]
const source=strip(kit.slice(kit.indexOf('export const ink')))
const tags=JSON.parse(file('inputs/watch/face.js').match(/legends=(\[[^\n]+\])/)[1].replaceAll("'",'"'))
const watch=new Function('T','legends','border','lcd','keyArt','stamp',
  source+'\n{\n'+strip(file('inputs/watch/model.js'))+'\nreturn watch}')(T,tags,...Array(4).fill(()=>new T.MeshBasicMaterial({map:new T.Texture()})))
const {mergeGeometries,mergeVertices}=await import(resolve(city,'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'))
const batch=new Function('T','mergeGeometries','mergeVertices',strip(file('../watch/batch.js'))+'\nreturn batch')(T,mergeGeometries,mergeVertices)
const {profile,clasp}=JSON.parse(file('rig/target/bracelet.json'))
const wrist=JSON.parse(file('rig/target/arms.json')).wrist
const m=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(process.argv[2]||'dist/skin.wasm'))).exports
m.__wasm_call_ctors?.()
const scale=64
const key=(x,y,z)=>Math.round(x*scale)*100000000+Math.round(y*scale)*10000+Math.round(z*scale)
const v=new T.Vector3(),u=new T.Vector3()
function verify(fit){
  let t=performance.now()
  const original=watch(fit)
  batch(original)
  original.updateMatrixWorld(true)
  const refMs=performance.now()-t
  t=performance.now()
  const {layout,position,color,index}=cutWatch(m,fit)
  const wasmMs=performance.now()-t
  assert(position.every(Number.isFinite)&&color.every(x=>x>=0&&x<=1))
  const samples=new Map()
  let area=Infinity,faces=0
  const a=new T.Vector3(),b=new T.Vector3()
  for(let i=0;i<position.length;i+=3){
    v.fromArray(position,i)
    const id=key(v.x,v.y,v.z)
    if(!samples.has(id))samples.set(id,[])
    samples.get(id).push(i)
  }
  const edges=new Map()
  function edge(i,j){
    const n=65536*Math.min(i,j)+Math.max(i,j)
    const row=edges.get(n)||[0,0]
    row[0]++;row[1]+=i<j?1:-1
    edges.set(n,row)
  }
  for(let i=0;i<index.length;i+=3){
    const x=index[i],y=index[i+1],z=index[i+2]
    v.fromArray(position,3*x);a.fromArray(position,3*y).sub(v);b.fromArray(position,3*z).sub(v)
    area=Math.min(area,a.cross(b).length())
    edge(x,y);edge(y,z);edge(z,x);faces++
  }
  assert(area>0)
  for(const [uses,balance] of edges.values())assert(uses===2&&balance===0,'Open or inconsistent hardware face')
  let worst=0,peakPigment=0,matched=0
  const check=original.getObjectByName('Fixed hardware').geometry.attributes
  for(let i=0;i<check.position.count;i++){
    u.fromBufferAttribute(check.position,i)
    let d=Infinity,pigment=Infinity
    const consider=hash=>{
      for(const j of samples.get(hash)||[]){
        const dist=v.fromArray(position,j).distanceTo(u)
        const delta=Math.max(...[0,1,2].map(k=>Math.abs(color[j+k]-check.color.array[i*3+k])))
        if(dist<d||dist===d&&delta<pigment){d=dist;pigment=delta}
      }
    }
    const hash=key(u.x,u.y,u.z)
    consider(hash)
    if(d>.00005)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)for(let l=-1;l<=1;l++)
      consider(hash+j*100000000+k*10000+l)
    assert(d<.00005,`Unmatched hardware point ${i} ${u.toArray()} (${d})`)
    worst=Math.max(worst,d)
    peakPigment=Math.max(peakPigment,pigment)
    matched++
  }
  for(const [j,label] of ['Dial print',...tags.map(x=>'Mark_'+x),'Maker','Series','Engraving','Buckle mark','Screen_Watch'].entries()){
    const obj=original.getObjectByName(label)
    const [x,y,z,w,h]=layout.subarray(4+j*6)
    obj.getWorldPosition(v).multiplyScalar(1000)
    assert(v.distanceTo(u.set(x,y,z))<.00001&&Math.abs(obj.scale.x-w)<.00001&&Math.abs(obj.scale.y-h)<.00001,label)
  }
  console.log({links:fit.links*2,solids:layout[2],matched,worst,peakPigment,faces,area,refMs,wasmMs})
  assert(peakPigment<.000002)
}
verify(wrist)
verify({inner:profile,outer:profile,clasp,links:22})
for(const fit of [{...wrist,links:3},{...wrist,clasp:NaN},{...wrist,inner:wrist.inner.map(()=>[3,3])}])
  assert.throws(()=>cutWatch(m,fit),/watch fit/)
