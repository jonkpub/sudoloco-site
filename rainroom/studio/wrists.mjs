import {open,address,controlClock} from './qa/browser.mjs'
// Exercise the release build at fixed timesteps. A real laptop test in
// controls.mjs checks that Unkernel keydown events reach these same caps.
import {mkdirSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const b=await open()
const root='target/wrists'
mkdirSync(root,{recursive:true})
const shots=[],errors=[]
try{
 const p=await b.newPage({viewport:{width:1360,height:1050},reducedMotion:'reduce'})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 p.setDefaultTimeout(90000)
 await controlClock(p)
 await p.goto(address)
 await p.waitForFunction(()=>window.nextFrame&&document.querySelector('#viewport').dataset.session==='9')
 const sequence=['Escape','Space','KeyB','KeyY','KeyG','KeyJ','Enter','ArrowRight','Power','Backspace']
 await p.evaluate(codes=>{
   window.now=performance.now()
   nextFrame(now)
   const scene=walker.root.parent
   const caps=scene.getObjectByName('Keyboard').children.filter(k=>k.name.startsWith('Cap_'))
   const watch=scene.getObjectByName('WristMount')
   const sleeve=scene.getObjectByName('Sleeve.L')
   const hand=scene.getObjectByName('Hand • skin.L')
   const shoot=window.shoot
   if(!watch.visible||!sleeve.visible||!hand.visible||caps.length!==78)throw Error('Incomplete first person arms')
   window.detail=false
   window.shoot=(...args)=>{
     if(detail)args.splice(0,7,.012,.755,2.045,-1.055,0,-1.69,42)
     shoot(...args)
   }
   const v=watch.position.clone()
   const right=scene.getObjectByName('Hand • skin.R')
   const leftPosition=hand.geometry.attributes.position
   const rightPosition=right.geometry.attributes.position
   const wristPoints=[]
   for(let i=0;i<leftPosition.count;i++){
     if(leftPosition.getY(i)>-.36&&leftPosition.getY(i)<-.34)wristPoints.push(i)
   }
   if(!wristPoints.length)throw Error('Missing wrist ring')
   const ring=()=>{const u=v.clone().set(0,0,0)
     for(const i of wristPoints)u.add(v.fromBufferAttribute(leftPosition,i))
     return u.divideScalar(wristPoints.length).toArray()
   }
   window.run=()=>{
     window.nextFrame(now+=1000/60)
     const down=caps.filter(k=>k.position.y===0)
     if(down.length>1)throw Error('Multiple caps at full travel')
     return {active:rowanTyping.active(),pressed:down[0]?.name?.slice(4),
       watch:v.setFromMatrixPosition(watch.matrix).toArray(),wrist:ring(),
       hand:leftPosition.version,right:rightPosition.version,
       sleeve:sleeve.geometry.attributes.position.version}
   }
   for(const code of codes)window.strokeKey(code)
 },sequence)
 const pressed=[]
 let last,peak=0,maxStep=0,left=0,right=0
 for(let i=0;i<260;i++){
   const sample=await p.evaluate(()=>window.run())
   if(last){
     const dist=Math.hypot(...sample.watch.map((v,j)=>v-last.watch[j]))
     maxStep=Math.max(maxStep,dist)
     const delta=Math.hypot(...sample.wrist.map((x,j)=>x-last.wrist[j]))
     // A left hand holding its home pose should retain its uploaded buffer
     // during a right-hand stroke. Check the observed movement itself.
     if(dist>.0001||delta>.0001)assert(sample.hand>last.hand,'stalled left wrist')
     assert(Math.abs(delta-dist)<.004,'watch detached from wrist')
     if(sample.active)assert(sample.sleeve>last.sleeve,'stalled forearm')
     if(sample.hand>last.hand)left++
     if(sample.right>last.right)right++
   }
   last=sample
   if(sample.pressed)pressed.push(sample.pressed)
   if(sample.pressed||i===0||i===5||!sample.active){
     const tag=sample.pressed??(i===0?'start':i===5?'reach':'rest')
     const file=root+'/'+String(i).padStart(3,'0')+'-'+tag+'.jpg'
     const bytes=await p.evaluate(()=>document.querySelector('#viewport>canvas').toDataURL('image/jpeg',.94))
     writeFileSync(file,Buffer.from(bytes.split(',')[1],'base64'))
     shots.push(file)
   }
   if(i===6)await p.evaluate(()=>{window.detail=true})
   if(!sample.active){peak=i+1;break}
 }
 assert.deepEqual(pressed,sequence)
 assert(peak>0&&maxStep<.042)
 assert(left>0&&right>0)
 const idle=await p.evaluate(()=>{for(let n=0;n<4;n++)run();return run()})
 assert.equal(idle.hand,last.hand,'unnecessary left-hand upload at rest')
 assert.equal(idle.right,last.right,'unnecessary right-hand upload at rest')
 assert.deepEqual(errors,[])
 console.log('Release renderer:',peak,'frames,',pressed.length,'ordered contacts. Peak watch step (mm):',(1000*maxStep).toFixed(2))
}finally{await b.close()}
execFileSync('magick',['montage','-font',process.env.QA_FONT||'/System/Library/Fonts/Supplemental/Arial.ttf',...shots,'-tile','3x','-geometry','420x315+2+2','-background','#f7f2e7',root+'/sheet.jpg'])