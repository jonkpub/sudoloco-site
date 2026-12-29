// Drive the shipping release and renderer clock, including the change from
// the walking palette to the seated rig. No symlinks or parallel viewer.
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {open,studio,address,controlClock} from '../../qa/browser.mjs'
import {fixtures} from './fixtures.mjs'
const root=resolve(studio,'target/actor')
mkdirSync(root,{recursive:true})
const b=await open(),errors=[]
try{
 const p=await b.newPage({viewport:{width:1360,height:1050},reducedMotion:'no-preference'})
 p.setDefaultTimeout(90000)
 p.on('pageerror',e=>errors.push(e.message))
 await controlClock(p)
 await p.goto(address)
 await p.waitForFunction(()=>window.take&&window.nextFrame)
 await p.evaluate(()=>{
    window.now=performance.now()
    window.step=()=>nextFrame(now+=1000/30)
    step()
    walker.root.parent.updateMatrixWorld(true)
 })
 await p.evaluate(fixtures)
 const report=await p.evaluate(()=>{
   const scene=walker.root.parent,get=n=>scene.getObjectByName(n)
   const {c,j,choose,state,pose}=take
   const seat=get('ChairSwivel'),chair=get('Desk chair'),hinge=get('Display hinge')
   const seated=get('Rowan seated'),phone=get('Phone'),base=get('Five star base')
   const root=walker.root,initial=chair.position.z
   const issue=new Set(),images={}
   const stats={frames:0,slide:0,swivel:0,floor:0,yaw:0,walk:0,supports:0,opens:0}
   const vec=()=>root.position.clone().set(0,0,0)
   const tip=vec(),wrist=vec(),last=vec(),old=vec(),pos=vec()
   const shoot=window.shoot
   let clock=0,seen=false
   window.shoot=(...args)=>{
     clock=args[7]
     window.sampleSeat(clock)
     if(root.visible)root.updateMatrixWorld(true)
     chair.updateMatrixWorld(true)
     hinge.updateWorldMatrix(true,false)
   }
   function capture(name,eye,target,fov=40){
     if(images[name])return
     const [x,y,z]=eye,[tx,ty,tz]=target
     const a=Math.atan2(x-tx,z-tz),b=Math.atan2(ty-y,Math.hypot(x-tx,z-tz))
     roomVisibility([x,y,z,b,a,pose[5],fov],state[0])
     shoot(x,y,z,b,a,pose[5],fov,clock)
     images[name]=document.querySelector('#viewport>canvas').toDataURL('image/jpeg',.94).split(',')[1]
   }
   function inspect(){
     stats.frames++
     const [time,,,,,sit,lid,lean,,glass,moving,,,,sofa]=state
     if(!state.every(Number.isFinite)||!pose.every(Number.isFinite))issue.add('non-finite pose')
     if(time<6.5)return
     if(root.visible===seated.visible&&glass<.745)issue.add('missing or doubled actor')
     if(!phone.visible||walker.card.visible)issue.add('unexpected carried object')
     if(get('Rear pocket')||get('Pocket handset'))issue.add('rigid pocket')
     if(!base||Math.abs(chair.rotation.y)>1e-7||base.rotation.y!==0)issue.add('base turned with seat')
     if(Math.abs(hinge.rotation.x+1.69*lid)>1e-7)issue.add('hinge desynced')
     if(seated.visible!==(c.first_person(lean,glass)===1))issue.add('early handoff')
     stats.slide=Math.max(stats.slide,chair.position.z-initial)
     stats.swivel=Math.max(stats.swivel,seat.rotation.y)
     if(root.visible&&sit===0&&sofa===0&&moving){
       stats.walk++
       const delta=Math.abs(root.position.y-actorMotion.actor_floor(root.position.x,root.position.z))
       stats.floor=Math.max(stats.floor,delta)
       if(time>7.6&&time<8.2){
         const {x,y,z}=root.position,a=root.rotation.y
         capture('seams',[x-1.3*Math.sin(a),y+1.35,z-1.3*Math.cos(a)],[x,y+1.30,z],32)
       }
     }
     if(root.visible&&(sit>.06&&lid<1||sit>0&&sit<1||sofa>.06)){
       window.support(sofa>0,sit===1||sofa===1)
       stats.supports++
     }
     if(sit>.01&&sit<.99){
       if(sit>.23&&sit<.32)capture('approach',[-2.9,.6,4.48],[-.39,-.08,2.82],54)
       if(sit>.45&&sit<.51)capture('turn',[-1.96,.47,5.29],[0,-.02,2.86],56)
       if(sit>.77&&sit<.84)capture('chair',[2.91,.68,3.64],[0,-.02,2.43],51)
     }
     if(sit===1&&lid<1){
       stats.opens++
       if(lid===0)capture('rim',[.94,.34,2.38],[.12,.10,1.955],31)
       if(lid>.43&&lid<.54)capture('lift',[1.1,.37,2.06],[.11,.23,1.93],37)
       if(lid>.81&&lid<.86)capture('release',[1.04,.4,2.10],[.11,.3,1.89],42)
       if(lid>.96)capture('before',[2.47,.43,3.18],[0,.02,2.14],45)
     }
     if(root.visible){
       wrist.set(-.264,-.062,.845).applyMatrix4(walker.bones[27].matrixWorld)
       if(seen){
         const dyaw=root.rotation.y-stats.yaw
         stats.peakTurn=Math.max(stats.peakTurn||0,Math.abs(Math.atan2(Math.sin(dyaw),Math.cos(dyaw))))
         stats.peakStep=Math.max(stats.peakStep||0,root.position.distanceTo(old))
         stats.peakWrist=Math.max(stats.peakWrist||0,wrist.distanceTo(last))
       }
       last.copy(wrist);old.copy(root.position);stats.yaw=root.rotation.y
     }
     seen=root.visible
     if(root.visible&&sit===1&&lid===1&&lean===0)capture('after',[2.47,.43,3.18],[0,.02,2.14],45)
     if(sofa===1){
       capture('sofa',[-3.25,.50,7.52],[-4.98,-.23,5.85],58)
       capture('lap',[-3.56,.34,5.95],[-4.69,-.17,5.805],48)
     }
   }
   function to(name,mode){
      if(name)choose(name)
      let count=900
      do{step();inspect()}while(--count>0&&c.room_mode(j)!==mode)
      if(!count)throw Error('Stuck at '+name)
   }
   try{
     to(null,1)
     to('Rowan',4)
     to('couch',5)
     to('window',3)
     to('laptop',1)
     take.reset(false);step()
     if(!root.visible||seated.visible)issue.add('replay')
     take.reset(true);step();inspect()
     if(!seated.visible||root.visible)issue.add('skip')
   }finally{window.shoot=shoot}
   return {stats,issues:[...issue],supports:window.supportMetrics,images}
 })
 const {images,stats,supports,issues}=report
 for(const [name,data] of Object.entries(images))writeFileSync(resolve(root,name+'.jpg'),Buffer.from(data,'base64'))
 delete report.images
 writeFileSync(resolve(root,'contacts.json'),JSON.stringify(report,null,2))
 console.log('Rendered actor and real seats',JSON.stringify(report,(k,x)=>typeof x==='number'?+x.toFixed(5):x))
 assert.deepEqual(errors,[])
 assert.deepEqual(issues,[])
 assert(stats.walk>100&&stats.opens>20&&stats.supports>60)
 assert(stats.slide>.33&&stats.swivel>1.55&&stats.floor<.002)
 assert(supports.layers.every(n=>n>0))
 assert(supports.back<.008,'backrest hit')
 assert(supports.seatGap<=.004&&supports.couchGap<=.004,'floating seat')
 assert(supports.chair<.024&&supports.sofa<.024,'excessive compression')
}finally{await b.close()}
