// Use the rendered apartment to discover a device. No URL changes, synthetic
// events, injected hits, or list of clickable destinations in the room.
import {open,address,mode,session,showNav,hideNav,glass,restingPhone,studio} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'

const out=resolve(studio,'target',process.env.TAKE||'discover')
mkdirSync(out,{recursive:true})
const browser=await open(),errors=[]
try{
 for(const [width,height] of [[1360,1050],[390,844]]){
   const p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'})
   p.setDefaultTimeout(55000)
   p.on('pageerror',e=>errors.push(e.message))
   const shot=name=>p.screenshot({path:resolve(out,name+'-'+width+'.jpg'),quality:95})
   const key=name=>p.keyboard.press(name)
   const focus=async object=>{
     const seen=[]
     for(let i=0;i<20;i++){
       await key(']')
       const tag=await p.evaluate(()=>{
         const el=document.getElementById('point')
         if(el.hidden)return null
         const r=el.getBoundingClientRect()
         const hit=roomHit(r.x+r.width*.5,r.y+r.height*.5)
         if(!hit||!document.getElementById('cue').textContent.trim())throw Error('No object at the focus ring')
         return hit.id
       })
       if(tag===object)return
       seen.push(tag)
     }
     throw Error(`${object} not reachable via the visible objects: ${seen.join(',')}`)
   }
   const view=p.locator('#viewport')
   await p.goto(address)
   await mode(p,'laptop')
   await session(p,9)
   await p.waitForSelector('body[data-immersive]')
   await shot('desk')
   await showNav(p)
   await shot('nav')
   await hideNav(p)
   await key('Shift+Escape')
   await mode(p,'Rowan')
   await shot('apartment')
   await focus('phone')
   await shot('focus')
   await key('Enter')
   await mode(p,'phone')
   assert(await p.locator('#point').isHidden())
   await key('Shift+Escape')
   await mode(p,'Rowan')
   await focus('laptop')
   await key('Enter')
   await mode(p,'laptop')
   await key('Shift+Escape')
   await mode(p,'Rowan')
   // A real tap on the resting glass, with no bubble or prior highlight.
   const xy=await restingPhone(p)
   assert(xy,'actual resting phone in view')
   await p.touchscreen.tap(...xy)
   await mode(p,'phone')
   await shot('handset')
   await p.touchscreen.tap(...await glass(p,'phone',.2,.894))
   await p.waitForSelector('#viewport[data-torch]')
   await p.touchscreen.tap(...await glass(p,'phone',.2,.894))
   await p.waitForSelector('#viewport:not([data-torch])')
   await key('Shift+Escape')
   await mode(p,'Rowan')
   await key('m')
   await p.waitForSelector('#viewport[data-audio]')
   await key('m')
   await p.waitForSelector('#viewport:not([data-audio])')
   // Four switches change immediately; the renderer fades the lamps over
   // several frames. Wait for the settled light before taking either still.
   const lighting=async on=>{
     await key('t')
     await p.waitForFunction(expected=>Object.values(roomLights.state).every(x=>!!x===expected),on)
     const start=await p.evaluate(()=>performance.now())
     await p.waitForFunction(t=>performance.now()>=t+750,start)
     await shot(on?'day':'night')
   }
   await lighting(false)
   await lighting(true)
   await key('Space')
   await p.waitForSelector('#viewport[data-paused]')
   await key('Space')
   await p.waitForSelector('#viewport:not([data-paused])')
   assert.equal(p.url(),address)
   assert.equal(await view.getAttribute('data-session'),'9')
   await p.close()
   console.log(width,'px: keyboard mesh focus, direct pickup, flashlight, sound, lights and pause passed')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
