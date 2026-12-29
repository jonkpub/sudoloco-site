// Real input, wall time and release scheduler. Observe press feedback, mesh
// contact and the first rendered frame with the next page on the phone.
// This probe never changes the scene clock or sets a device state.
import {open,studio,address,mode,session} from './browser.mjs'
import {tap,phonePage,appPage,appTap} from './setup.mjs'
import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const b=await open()
const errors=[]
const output=[]
try{
 const p=await b.newPage({viewport:{width:1500,height:990},hasTouch:true,reducedMotion:'no-preference'})
 p.setDefaultTimeout(75000)
 p.on('pageerror',e=>errors.push(e.message))
 if(process.env.FALLBACK)await p.addInitScript(()=>{delete CanvasRenderingContext2D.prototype.drawElementImage})
 await p.goto(address+'#phone',{waitUntil:'domcontentloaded'})
 await mode(p,'phone');await session(p,9)
 await p.waitForFunction(()=>window.rowanTouch&&window.rowanAirborne&&window.holding===1)
 assert.equal(await p.locator('#phone').getAttribute('data-render'),process.env.FALLBACK?'canvas':'html')
 await p.keyboard.press('ArrowUp')
 await phonePage(p,1)
 await p.evaluate(()=>{
   const shoot=window.shoot,texture=window.refreshDisplay,input=window.rowanTouch
   const viewport=document.querySelector('#viewport')
   const page=()=>`${viewport.dataset.page}/${viewport.dataset.phone||''}`
   let turn
   let last=performance.now()
   window.rowanTouch=(kind,u,v)=>{
     const now=performance.now(),ok=input(kind,u,v)
     if(ok&&kind===1){
       turn=window.turn={at:now,from:page(),u,v,hand:u<.5?'index':'thumb',frames:[],uploads:[]}
     }else if(ok&&kind===3&&turn)turn.up=now-turn.at
     return ok
   }
   window.refreshDisplay=id=>{
     texture(id)
     if(turn&&id==='phone')turn.uploads.push({at:performance.now()-turn.at,id:page(),landing:viewport.dataset.landing||''})
   }
   window.shoot=(...args)=>{
     const t=performance.now()
     shoot(...args)
     const end=performance.now()
     if(turn){
       const air=window.rowanAirborne(0)
       turn.frames.push({t:end-turn.at,work:end-t,gap:t-last,air,published:turn.uploads.length})
       if(turn.up!=null&&!air&&turn.contact==null)turn.contact=end-turn.at
     }
     last=t
   }
   window.finishTap=()=>{turn=null}
 })
 async function steady(ms){
   await p.evaluate(ms=>new Promise(resolve=>{
     const start=performance.now()
     const frame=t=>{if(t-start>=ms)resolve();else requestAnimationFrame(frame)}
     requestAnimationFrame(frame)
   }),ms)
 }
 const take=async(label,action,id,app=null)=>{
   await steady(550)
   await action()
   await phonePage(p,id)
   if(app)await appPage(p,app)
   await p.waitForFunction(()=>turn?.contact!=null&&turn.frames.at(-1).t>=turn.contact+140)
   const t=await p.evaluate(()=>{finishTap();return window.turn})
   const display=t.frames.find(f=>f.published&&t.uploads[f.published-1].id!==t.from)
   const start=t.frames.find(f=>f.published)
   const peak=Math.max(...t.frames.map(f=>f.gap))
   const render=Math.max(...t.frames.map(f=>f.work))
   const row={label,hand:t.hand,up:t.up,feedback:start?.t,pad:t.contact,screen:display?.t,delta:display?.t-t.contact,peak,render}
   output.push({row,...t})
   console.log(label,t.hand,Object.entries(row).slice(2).map(([k,v])=>`${k}=${Math.round(v)}`).join(' '))
   assert(display&&start&&t.up!=null,'missing presentation: '+label)
 }
 const hit=(name,x,y,id,app,touch=false)=>take(name,()=>tap(p,x,y,touch),id,app)
 await hit('Safari',203,759,2)
 await hit('SudoLoco',60,181,4,'install')
 await hit('Menu',111,762,5)
 await hit('Share',194,321,6,null,true)
 await hit('Add to Home Screen',180,671,7,null,true)
 await hit('Add',342,94,1)
 await hit('Launch',324,761,8,'unpaired')
 await take('Pair a computer',()=>appTap(p,'Pair a computer'),8,'pair')
 await take('QR',()=>appTap(p,'Pair via QR Code'),9)
 await hit('Cancel',190,501,8)
 assert.deepEqual(errors,[])
 const median=list=>list.slice().sort((a,b)=>a-b)[Math.floor(list.length/2)]
 console.log('median frame interval',median(output.flatMap(t=>t.frames.map(f=>f.gap))).toFixed(2),
   'ms; median absolute pad/screen difference',median(output.map(t=>Math.abs(t.row.delta))).toFixed(2),'ms')
 assert(output.every(t=>t.row.delta>=-60&&t.row.delta<140&&t.row.feedback<160),'handheld feedback slipped')
}finally{
 writeFileSync(resolve(studio,'target',`${process.env.TAKE||'latency'}.json`),JSON.stringify(output,null,2))
 await b.close()
}
