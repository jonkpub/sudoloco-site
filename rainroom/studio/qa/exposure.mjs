// Drive the built camera through the real presentation loop. The glass uses
// one GPU copy of the current frame during travel, and none at either stop.
import {open,address,controlClock} from './browser.mjs'
import assert from 'node:assert/strict'

const browser=await open(),errors=[]
try{
  const p=await browser.newPage({viewport:{width:1360,height:960},reducedMotion:'no-preference'})
  p.setDefaultTimeout(65000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{
    if(m.type()==='error'||/GL_INVALID|INVALID_OPERATION|shader error|program not valid/i.test(m.text()))errors.push(m.text().slice(0,220))
  })
  await controlClock(p)
  await p.goto(address,{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.take&&window.nextFrame)
  await p.evaluate(()=>{
    const {c,j,reset,choose}=take
    const canvas=document.querySelector('#viewport>canvas')
    const gl=canvas.getContext('webgl2'),copy=gl.copyTexSubImage2D
    let watch,lcd,desk
    let now=performance.now(),copies=0,lit=0,clear=0
    gl.copyTexSubImage2D=function(...args){
      if(args[6]!==canvas.width||args[7]!==canvas.height)throw Error('Stale exposure after resize')
      copies++
      return copy.apply(this,args)
    }
    window.advanceShot=(steps,goal)=>{
      if(goal==='skip'||goal==='replay')reset(goal==='skip')
      else if(goal)choose(goal)
      let light
      for(let i=0;i<steps;i++){
        copies=0
        nextFrame(now+=1000/30)
        light=[0,1,2,3].map(k=>c.exposure(j,k))
        if(!light.every(x=>x>=0&&x<=1))throw Error('Invalid exposure')
        if(!watch){
          const scene=walker.root.parent
          const wrist=scene.getObjectByName('Rowan seated').getObjectByName('WristMount')
          const speakers=scene.getObjectByName('Notebook').getObjectsByProperty('name','Speaker grille')
          if(speakers.length!==2)throw Error('Both speaker insets must survive batching')
          for(const mesh of speakers){
            const q=mesh.material.map.image.getContext('2d')
            const [metal,,,alpha]=q.getImageData(0,0,1,1).data
            const [hole]=q.getImageData(8,7,1,1).data
            if(alpha!==255||metal<100||metal>145||hole>=metal/2)throw Error('Unshaded speaker grille')
          }
          watch=['Screen_Watch','Fixed hardware','Dial print'].map(n=>wrist.getObjectByName(n).material)
          lcd=watch[0].map
          desk=watch.map(m=>m.color.clone())
        }
        // Check both ends and the moving material, including interruptions.
        // The LCD keeps refreshing the same drawing throughout the move.
        if(!lcd||watch[0].map!==lcd)throw Error('Lost the live watch texture')
        for(const [index,material] of watch.entries()){
          const color=material.color,base=desk[index]
          if(light[3]===0&&!color.equals(base))throw Error('The desk watch failed to recover')
          if(light[3]>.001){
            const loss=(1-color.r/base.r)/light[3]
            if(!(loss>.82&&loss<.9))throw Error('Wrist exposure out of range')
          }
          if(!Number.isFinite(color.r)||color.r<=0||color.r>base.r)throw Error('Invalid metal or LCD level')
        }
        const visible=Math.max(light[0],light[1])>.001
        if(copies!==Number(visible))throw Error(`Expected ${+visible} GPU copies, got ${copies}`)
        if(visible)lit++
        else clear++
      }
      return {light,mode:c.room_mode(j),time:c.value(j,0),lean:c.value(j,7),phone:c.value(j,8),
        view:document.querySelector('#viewport').dataset.mode,lit,clear,ratio:canvas.width/canvas.height}
    }
  })
  const step=(n,dest)=>p.evaluate(([n,d])=>advanceShot(n,d),[n,dest])
  const settled=(s,mode)=>{
    assert.equal(s.mode,mode)
    assert.deepEqual(s.light,mode===2?[0,0,1,1]:[0,0,0,0])
  }
  // Shader setup on the first draw must not spend part of the first step.
  assert.equal((await step(2)).time,0)
  const walking=await step(2)
  assert(walking.time>0&&walking.time<.07)
  assert.equal(walking.light[0],1)
  settled(await step(2,'skip'),1)
  assert.equal((await step(14,'phone')).light[1],1)
  const back=await step(2,'laptop')
  assert(back.light[1]>.9)
  settled(await step(20),1)
  // Interrupt at the exact handoff between the two takes. The screen
  // should become a typing target only after the last moving exposure.
  const shade=await step(4,'Rowan')
  assert(shade.light[1]>.45&&shade.lean>.99)
  settled(await step(55),4)
  const crossing=await step(51,'phone')
  assert(crossing.lean===1&&crossing.phone===0&&crossing.light[1]===1)
  const redirect=await step(1,'laptop')
  assert.equal(redirect.mode,0)
  assert.notEqual(redirect.view,'laptop')
  const desk=await step(7)
  settled(desk,1)
  assert.equal(desk.view,'laptop')
  await step(20,'phone')
  await p.setViewportSize({width:390,height:844})
  // The synthetic frame clock can run ahead of the renderer’s resize
  // observer. Wait for layout to reach the same observer delivery.
  await p.evaluate(()=>new Promise(done=>{
    const observer=new ResizeObserver(([entry])=>{
      if(entry.contentRect.width!==390)return
      observer.disconnect()
      done()
    })
    observer.observe(document.querySelector('#viewport'))
  }))
  const resized=await step(6)
  assert(resized.ratio<.5&&resized.light[1]===1)
  settled(await step(33),2)
  // Escape resets the clock. The next draw still shows the held pose,
  // but must not hand input back to the phone on that frame.
  await p.keyboard.press('Escape')
  const release=await step(1)
  assert.equal(release.phone,1)
  assert.equal(release.mode,0)
  assert.equal(release.view,'walking')
  assert(await p.locator('#handset').evaluate(frame=>frame.inert))
  settled(await step(62),1)
  settled(await step(62,'phone'),2)
  assert.equal((await step(28,'Rowan')).light[1],1)
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  settled(await step(3),4)
  settled(await step(3,'phone'),2)
  const rainfall=()=>p.evaluate(()=>{
    const {c,pose}=take
    const sheets=walker.root.parent.getObjectByName('Rain').children
    return Array.from({length:8},(_,i)=>{
      const group=sheets.slice(5*i,5*i+5)
      if(!group.every(o=>o.material===group[0].material))throw Error('Split rain layer')
      const opacity=group[0].material.opacity
      if(opacity!==c.rain_opacity(i,pose[2]))throw Error('Rain at stale camera depth')
      return opacity
    })
  })
  settled(await step(3,'window'),3)
  const pane=await rainfall()
  settled(await step(3,'laptop'),1)
  const original=await rainfall()
  assert.equal(pane.length,8)
  assert(pane.every((x,i)=>x>0&&x<=.301&&x<original[i]))
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.waitForFunction(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches)
  assert.equal((await step(3,'replay')).light[0],1)
  const end=await step(3,'skip')
  settled(end,1)
  assert.deepEqual(errors,[])
  console.log('Exposure: %d moving frames, %d direct frames; watch, reversal, focus, resize, reduced motion, replay and skip passed',end.lit,end.clear)
}finally{await browser.close()}
