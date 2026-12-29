// Interpose an analyser at the *output* of the real worklet, never on any
// browser media input. The headless browser has its output muted.
import {open,address,mode,session,visit,notes,leaveNotes} from './browser.mjs'
import assert from 'node:assert/strict'
const b=await open()
try{
 const p=await b.newPage({viewport:{width:1460,height:925},reducedMotion:'reduce'})
 p.setDefaultTimeout(43000)
 const errors=[]
 let audioFiles=0
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.on('request',r=>{if(r.url().endsWith('/sound.wasm'))audioFiles++})
 await p.addInitScript(()=>{
   if(window!==top)return
   window.sounds={ct:0,hits:0,frames:0,modules:0}
   // Worklet module loads have a separate request context in Chromium.
   const load=AudioWorklet.prototype.addModule
   AudioWorklet.prototype.addModule=function(url,...rest){
     if(String(url).endsWith('/apartment.js'))sounds.modules++
     return load.call(this,url,...rest)
   }
   const base=AudioNode.prototype.connect
   AudioNode.prototype.connect=function(dest,...args){
     if(dest===this.context.destination){
       sounds.ct++
       const ctx=sounds.ctx=this.context
       sounds.tap=ctx.createAnalyser()
       sounds.tap.fftSize=2048
       base.call(this,sounds.tap)
     }
     if(this instanceof AudioWorkletNode){
       const send=this.port.postMessage.bind(this.port)
       this.port.postMessage=(data,...a)=>{
         if(data.length===2)sounds.hits++
         else if(data.length===16){sounds.frames++;sounds.scene=Array.from(data)}
         send(data,...a)
       }
     }
     return base.call(this,dest,...args)
   }
   window.energy=()=>{
     const data=new Float32Array(sounds.tap.fftSize)
     sounds.tap.getFloatTimeDomainData(data)
     return Math.sqrt(data.reduce((sum,x)=>sum+x*x,0)/data.length)
   }
 })
 await p.goto(address)
 await mode(p,'laptop')
 await session(p,9)
 assert.equal(await p.evaluate(()=>sounds.ct),0)
 assert.equal(audioFiles,0)
 assert.equal(await p.evaluate(()=>sounds.modules),0)
 await notes(p)
 await p.click('#listen')
 await p.waitForFunction(()=>sounds.frames>=12&&energy()>.0005)
 assert.equal(audioFiles,1)
 assert.equal(await p.evaluate(()=>sounds.modules),1)
 assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'true')
 await leaveNotes(p)
 await p.keyboard.type('echo rain',{delay:120})
 await p.keyboard.press('Enter')
 await p.waitForFunction(()=>sounds.hits>=10)
 assert.equal(await p.evaluate(()=>sounds.hits),10)
 const sample=()=>p.evaluate(async ()=>{
   const count=sounds.frames
   await new Promise(res=>{
     const f=()=>sounds.frames-count>=15?res():requestAnimationFrame(f)
     f()
   })
   const values=[]
   while(values.length<18){
     await new Promise(requestAnimationFrame)
     values.push(energy())
   }
   return values.sort((a,b)=>a-b)[9]
 })
 const desk=await sample()
 await visit(p,'window')
 await mode(p,'window')
 const glass=await sample()
 await visit(p,'sink')
 await mode(p,'sink')
 const before=await sample()
 await p.keyboard.press('e')
 await p.waitForFunction(()=>sounds.scene[8]>.9)
 const after=await sample()
 console.log('Measured stereo output RMS: ',{desk,glass,before,after})
 assert(glass>desk*1.7&&after>before*1.6&&glass<.08&&after<.08)
 await notes(p)
 await p.click('#pause')
 await p.waitForFunction(()=>sounds.ctx.state==='suspended')
 await p.click('#pause')
 await p.waitForFunction(()=>sounds.ctx.state==='running')
 await p.click('#listen')
 await p.waitForFunction(()=>sounds.ctx.state==='suspended')
 await leaveNotes(p)
 await p.mouse.move(1200,12)
 await p.click('#sound')
 await p.waitForFunction(()=>sounds.ctx.state==='running')
 assert.equal(await p.evaluate(()=>sounds.ct),1)
 assert.equal(audioFiles,1)
 assert.equal(await p.evaluate(()=>sounds.modules),1)
 assert.deepEqual(errors,[])
 console.log('Opt-in, lazy load, 10 key contacts, window, tap, pause, mute and resume passed')
}finally{await b.close()}
