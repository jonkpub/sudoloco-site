import {open,address,labs,city,controlClock} from './qa/browser.mjs'
// Sweep the lens through the actual release scene. Only scheduling changes:
// the WASM director and actor host see a repeatable clock; the mesh buffers,
// transforms, visibility and skin palettes all come from the browser build.
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {build}=labs('esbuild')
const probe=await build({stdin:{contents:`import {Vector3,Triangle,Box3,Ray} from 'three'
globalThis.math3={Vector3,Triangle,Box3,Ray}`,resolveDir:city},bundle:true,write:false,minify:true})
const browser=await open()
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1360,height:1050},reducedMotion:'no-preference'})
 p.setDefaultTimeout(90000)
 p.on('pageerror',e=>errors.push(e.message))
 await controlClock(p)
 await p.goto(address)
 await p.addScriptTag({content:probe.outputFiles[0].text})
 await p.waitForFunction(()=>window.take&&window.nextFrame)
 const report=await p.evaluate(({hz,orbits,dense})=>{
   const {Vector3,Triangle,Box3,Ray}=math3
   const {c,j,state,pose}=take
   const real=performance.now.bind(performance)
   let now=real()
   let last=null,scene,stage='',frames=0,live=0,sleeveUpdates=0
   const lo=new Vector3(),hi=new Vector3(),eye=new Vector3(),near=new Vector3(),tmp=new Vector3()
   const box=new Box3(),travel=new Box3(),triangle=new Triangle(),line=new Ray()
   const groups=[],issues=[],min={},speed={},seen=new Set(),threshold=.026
   const path=o=>{
     let parts=[]
     for(let n=o;n&&n!==scene;n=n.parent)if(n.name)parts.push(n.name)
     return parts.reverse().join('/')
   }
   function measure(o){
     if(!o.isMesh||o.layers.mask===0||o.material?.visible===false||o.material?.opacity===0||o.name==='Contact shadow')return
     const g=o.geometry,attr=g?.attributes?.position
     if(!attr)return
     // The dynamic skinned walker can move far outside its bind-space box.
     if(o.isSkinnedMesh){
       if(eye.distanceTo(walker.root.position)>3.1)return
       o.computeBoundingBox()
       box.copy(o.boundingBox)
     }else{
       if(!g.boundingBox||attr.version!==g.userData.sampleVersion){
        g.computeBoundingBox()
        g.userData.sampleVersion=attr.version
       }
       box.copy(g.boundingBox)
     }
     box.applyMatrix4(o.matrixWorld)
     if(!travel.intersectsBox(box))return
     const verts=g.index?.array,n=verts?.length??attr.count
     const vertex=(i,v)=>o.getVertexPosition(verts?verts[i]:i,v).applyMatrix4(o.matrixWorld)
     const dist=last?eye.distanceTo(last):0
     let best=.156
     for(let i=0;i+2<n;i+=3){
       vertex(i,triangle.a);vertex(i+1,triangle.b);vertex(i+2,triangle.c)
       // Discard triangles outside the swept box before doing the exact test.
       lo.copy(triangle.a).min(triangle.b).min(triangle.c)
       hi.copy(triangle.a).max(triangle.b).max(triangle.c)
       if(hi.x<travel.min.x||hi.y<travel.min.y||hi.z<travel.min.z||
          lo.x>travel.max.x||lo.y>travel.max.y||lo.z>travel.max.z)continue
       triangle.closestPointToPoint(eye,near)
       best=Math.min(best,near.distanceTo(eye))
       if(dist&&line.intersectTriangle(triangle.a,triangle.b,triangle.c,false,tmp)&&tmp.distanceTo(last)<=dist){best=0;break}
     }
     if(best>=.156)return
     const name=path(o)
     if(!min[stage]||best<min[stage].distance)min[stage]={name,distance:best,frame:frames}
     if(best<threshold&&!seen.has(stage+name)){
       issues.push({stage,name,frame:frames,distance:best,eye:eye.toArray(),pose:[...state]})
       seen.add(stage+name)
     }
   }
   const shoot=window.shoot
   // Draw the opening frame to initialize the original apartment graph.
   // Skip rasterization on subsequent steps. Run the same seated WASM pass
   // before updating world matrices, including the detailed sleeves and palms.
   window.shoot=(...args)=>{
     if(!scene){
       shoot(...args)
       scene=walker.root.parent
       for(const o of scene.children)if(!['Skyline','Night district','Rain','Swift','Window • virtual interior','Apartment lighting'].includes(o.name))groups.push(o)
     }else{
       const sleeve=scene.getObjectByName('Sleeve.R').geometry.attributes.position
       const version=sleeve.version
       window.sampleSeat(args[7])
       if(sleeve.version!==version)sleeveUpdates++
       if(scene.getObjectByName('Rowan seated').visible)live++
     }
     for(const g of groups)if(g.visible)g.updateMatrixWorld(true)
     eye.fromArray(args)
     if(last){
       line.origin.copy(last)
       line.direction.subVectors(eye,last).normalize()
       speed[stage]=Math.max(speed[stage]||0,eye.distanceTo(last)*hz)
     }
     travel.makeEmpty().expandByPoint(eye).expandByPoint(last||eye).expandByScalar(.155)
     for(const g of groups)g.traverseVisible(measure)
     if(!last)last=new Vector3()
     last.copy(eye)
     frames++
   }
   performance.now=()=>now
   const step=()=>window.nextFrame(now+=1000/hz)
   try{
     for(const [id,goal] of [['entry',1],['phone',2],['couch',5],['window',3],['book',9],['sink',6],
       ['mobile',7],['art',8],['kitchen',10],['return',1]]){
       stage=id
       if(id!=='entry')take.choose(id==='return'?'laptop':id)
       let n=0
       do{step()}while(c.room_mode(j)!==goal&&++n<30*hz)
       if(n>=30*hz)throw Error('Did not arrive: '+id)
       if(goal===8||goal===9){window.useProp(id);for(let i=0;i<2*hz;i++)step()}
       if(goal===5||goal===3)for(let i=0;i<hz;i++)step()
     }
     if(orbits){
       const tight=[
         [-.25,8.44],[-.52,7.66],[-.45,7.05],[-1.33,7.43],[-1.60,6.24],
         [0,7.20],[.47,7.21],[1.2,7.33],[2.55,7.24],[3.99,7.28],[4.62,7.36],[5.96,7.33],
         [5.78,6.65],[4.96,6.38],[5.24,5.12],[4.67,4.5],[3.91,4.33],[2.73,4.41],[1.70,4.11],
         [.68,4.05],[.06,4.93],[.27,6.17],[.22,6.92],[-.19,5.11],[-1.86,3.88],
         [-2.26,4.75],[-2.22,5.94],[-2.39,6.14],[-2.99,6.22],[-3.83,6.20],[-4.09,6.46],
         [-4.12,6.97],[-4.22,7.29],[-5.68,7.84],[-4.21,2.60],[-4.16,1.73],[-4.07,.3],
         [-4.23,-1.47],[-3.52,-1.7],[-2.76,.61],[-1.69,-1.61],[3.75,-1.56],[5.96,.38]
       ]
       for(const [x,z] of dense?tight:[[-5.9,8.4],[5.92,7.5],[5.8,-1.65],[-5.9,-1.55],[-3.4,2.1],[0,4.4],[4.9,3.9],[-1,6.2]]){
         stage='walk '+[x,z]
         take.choose('floor',x,z)
         const a=c.walk_target(j,0),b=c.walk_target(j,1)
         for(let i=0;i<20*hz;i++){
           step()
           if(!state[5]&&!state[14]&&!state[10]&&Math.hypot(state[1]-a,state[2]-b)<.002)break
         }
         stage='orbit '+[x,z]
         const sweep=()=>{
           let covered=0
           for(let i=0;covered<2*Math.PI-.00001;i++){
             const pan=c.value(j,12)
             c.look(j,Math.PI*2/.004/(4*hz),dense?0:7*Math.cos(i/hz*Math.PI))
             step()
             const a=c.value(j,12)-pan
             covered+=Math.atan2(Math.sin(a),Math.cos(a))
             if(i>11*hz)throw Error('Orbit stalled: '+stage)
           }
         }
         if(!dense){sweep();continue}
         for(let i=0;i<hz;i++)step()
         for(const tilt of [0,.62,-.7]){
           c.look(j,0,(tilt-c.value(j,13))*250)
           // This reposition is instantaneous, outside the measured swing.
           last=null
           stage='orbit '+[x,z,tilt]
           sweep()
         }
       }
     }
   }finally{performance.now=real;window.shoot=shoot}
   return {frames,issues,min,speed,live,sleeveUpdates}
 },{hz:Number(process.env.CLEARANCE_HZ||24),orbits:process.env.ORBITS!=='0',dense:!!process.env.DENSE})
 writeFileSync('target/clearance.json',JSON.stringify(report,null,2))
 console.log('Swept',report.frames,'lens positions; close approaches',Object.keys(report.min).length,'violations',report.issues.length)
 for(const q of report.issues.slice(0,16))console.log(q.stage,q.frame,q.name,q.distance.toFixed(3),q.eye.map(x=>x.toFixed(2)).join(','))
 console.log('Seated samples',report.live,'sleeve updates',report.sleeveUpdates)
 assert(report.live>0&&report.sleeveUpdates>0)
 assert.deepEqual(errors,[])
 assert.equal(report.issues.length,0)
}finally{await browser.close()}
