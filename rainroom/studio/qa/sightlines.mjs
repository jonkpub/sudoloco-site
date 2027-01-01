// Check the sightline from the released camera to the walker's silhouette.
// Partition the actual room triangles once; individual ray queries then cost
// little enough to run during turnarounds, not only at named endpoints.
import {open,address,controlClock,city,labs,studio} from './browser.mjs'
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const probe=await labs('esbuild').build({stdin:{contents:`import {Vector3,Box3,Ray} from 'three'
globalThis.sight={Vector3,Box3,Ray}`,resolveDir:city},bundle:true,write:false,minify:true})
const browser=await open()
try{
 const p=await browser.newPage({viewport:{width:1300,height:840}})
 const errors=[]
 p.setDefaultTimeout(70000)
 p.on('pageerror',e=>errors.push(e.message))
 await controlClock(p)
 await p.goto(address+'#laptop',{waitUntil:'domcontentloaded'})
 await p.addScriptTag({content:probe.outputFiles[0].text})
 await p.waitForFunction(()=>window.take&&window.nextFrame)
 const result=await p.evaluate(({n,hz,man,keys})=>{
  const {Vector3,Box3,Ray}=sight
  const {c,j,reset}=take
  const now=performance.now()
  reset(true)
  c.destination(j,0,-2.12,4.26)
  c.settle(j)
  nextFrame(now)
  const scene=walker.root.parent
  scene.updateMatrixWorld(true)
  const rows=[]
  for(const group of scene.children){
   if(!['Apartment','Notebook','Desk tequila','Desk caballito'].includes(group.name))continue
   group.traverseVisible(o=>{
    if(!o.isMesh||o.isSkinnedMesh||!o.layers.mask||o.material?.opacity<.6||!o.material?.visible)return
    const g=o.geometry,verts=g.attributes.position,ind=g.index?.array
    const vertex=i=>new Vector3().fromBufferAttribute(verts,ind?ind[i]:i).applyMatrix4(o.matrixWorld)
    for(let i=0;i+2<(ind?.length??verts.count);i+=3){
     const a=vertex(i),b=vertex(i+1),d=vertex(i+2)
     if(Math.max(a.y,b.y,d.y)<.3||Math.min(a.y,b.y,d.y)>3.05)continue
     const cen=a.clone().add(b).add(d).multiplyScalar(1/3)
     rows.push({a,b,d,cen,name:o.name||o.parent.name})
    }
   })
  }
  function split(items){
   const box=new Box3()
   for(const {a,b,d} of items)box.expandByPoint(a).expandByPoint(b).expandByPoint(d)
   if(items.length<=8)return {box,items}
   const size=box.getSize(new Vector3())
   const axis=size.x>size.y&&size.x>size.z?'x':size.y>size.z?'y':'z'
   items.sort((a,b)=>a.cen[axis]-b.cen[axis])
   const m=items.length>>1
   return {box,left:split(items.slice(0,m)),right:split(items.slice(m))}
  }
  const tree=split(rows),ray=new Ray(),v=new Vector3(),box=new Box3()
  let dist
  function query(node){
   if(!box.intersectsBox(node.box)||!ray.intersectsBox(node.box))return
   if(!node.items)return query(node.left)||query(node.right)
   for(const {a,b,d,name} of node.items){
    if(ray.intersectTriangle(a,b,d,false,v)&&v.distanceTo(ray.origin)<dist-.16)return name
   }
  }
  const s=c.blood_alloc(c.camera_state_size(),8)
  c.camera_init(s)
  const pose=new Float64Array(c.memory.buffer,s,7)
  const records={},worst=[],examples={}
  let visited=0,frames=0,intercepted=0,blocks=0,longest=0,span=0
  const target=new Vector3()
  function sample(){
   const x=c.value(j,1),z=c.value(j,2)
   c.compose(s,j,x,z)
   ray.origin.fromArray(pose)
   let count=0,faces=0
   for(const [y,r] of [[1.48,0],[1.22,0],[.91,-.23],[.91,0],[.91,.23],[.44,0]]){
    target.set(x+r*Math.cos(pose[4]),y,z-r*Math.sin(pose[4]))
    dist=ray.direction.subVectors(target,ray.origin).length()
    ray.direction.normalize()
    box.makeEmpty().expandByPoint(target).expandByPoint(ray.origin)
    const name=query(tree)
    if(!name)continue
    count++
    if(y>1.1)faces++
    const id=name+' @ '+y
    records[id]=(records[id]||0)+1
    if(examples[id]==null)examples[id]=[x,z,c.value(j,12),c.value(j,13),...pose,...v.toArray()]
   }
   if(count)intercepted++
   if(faces||count>=2){
    if(!span)worst.push({n:visited,x,z,pan:c.value(j,12),tilt:c.value(j,13),pose:[...pose],count,faces,span:0})
    span++
    longest=Math.max(span,longest)
    worst.at(-1).span=span
    blocks++
   }else span=0
   frames++
  }
  let seed=131
  const rand=()=>{seed=Math.imul(1664525,seed)+1013904223>>>0;return seed/4294967296}
  const points=[[-1.75,7.96],[-.24,8.47],[1.76,7.30],[5.96,7.32],[3.05,4.51],[-2.12,4.26],[-4.09,6.68],[-5.74,7.42],[-4.25,1.22],[-4.28,-1.45],[5.97,-1.66],[2.84,1.08],[4.21,4.35]]
  const stops=[]
  if(keys){
    // Hold real keys until a stop, slide or corner, then release completely.
    // Exercise the same velocity filter as the scheduler at different rates.
    const input=c.blood_alloc(c.inputs_size(),8)
    const tick=()=>{
      c.input_step(input,1/hz)
      c.advance(j,1/hz,c.input_side(input),c.input_forward(input))
      sample()
    }
    const keysets=[[0],[1],[2],[3],[0,2],[0,3],[1,2],[1,3]]
    for(let idx=0;idx<n;idx++){
      const point=points[idx]||[rand()*12.06-6.03,rand()*10.26-1.79]
      span=0
      c.input_clear(input)
      c.begin(j,true)
      c.framing(j,1300/840,false)
      c.destination(j,0,...point)
      c.settle(j)
      c.orbit_grab(j,true)
      c.look(j,(rand()-.5)*Math.PI*500,(rand()-.5)*134)
      c.orbit_grab(j,false)
      for(let i=0;i<hz;i++)tick()
      for(let k=0;k<3;k++){
        visited++
        const keys=keysets[Math.floor(rand()*8)]
        for(const key of keys)c.input_key(input,key,true)
        const leg=Math.round((.15+rand()*2.55)*hz)
        const at=[c.value(j,1),c.value(j,2),c.value(j,12)]
        for(let i=0;i<leg;i++)tick()
        for(const key of keys)c.input_key(input,key,false)
        const wait=k===2||rand()>.38
        if(!wait)continue
        for(let i=0;i<1.75*hz;i++)tick()
        if(span)stops.push({visited,keys,at,x:c.value(j,1),z:c.value(j,2),pan:c.value(j,12),tilt:c.value(j,13),pose:[...pose],span})
      }
    }
  }else for(let idx=0;idx<n;idx++){
   const [x,z]=points[idx]||[rand()*12.06-6.03,rand()*10.26-1.79]
   c.destination(j,0,x,z)
   visited++
   const a=c.walk_target(j,0),b=c.walk_target(j,1)
   for(let i=0;i<20*hz;i++){
    c.advance(j,1/hz,0,0)
    sample()
    if(!c.value(j,10)&&Math.hypot(c.value(j,1)-a,c.value(j,2)-b)<.001)break
   }
   for(let i=0;i<1.5*hz;i++){c.advance(j,1/hz,0,0);sample()}
   if(man){
    c.orbit_grab(j,true)
    for(let i=0;i<5*hz;i++){c.look(j,380/hz,4*Math.sin(2*Math.PI*i/hz));c.advance(j,1/hz,0,0);sample()}
    c.orbit_grab(j,false)
   }
  }
  return {stops,triangles:rows.length,visited,frames,intercepted,blocks,longest,records,examples,worst:worst.sort((a,b)=>b.span-a.span).slice(0,15)}
 },{n:+process.env.RUNS||270,hz:+process.env.HZ||30,man:!!process.env.ORBIT,keys:!!process.env.KEYS})
 writeFileSync(resolve(studio,'target',`${process.env.TAKE||'sight'}.json`),JSON.stringify(result,null,2))
 const {records,worst,examples,stops,...report}=result
 console.log(report,records,'obstructed stops',stops.length)
 assert.equal(stops.length,0,'occluded after releasing the keys: '+JSON.stringify(stops[0]))
 assert(result.triangles>1000,'missing apartment surfaces')
 if(!process.env.ORBIT){
   // Crossing a stem briefly is fine. A fixed view through the palm or
   // the back of a cupboard would prevent the visitor seeing a turn.
   assert(result.longest<.34*(+process.env.HZ||30),'sustained occlusion: '+JSON.stringify(worst[0]))
   assert(result.blocks/result.frames<.003,'too much of the walk is obstructed')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
