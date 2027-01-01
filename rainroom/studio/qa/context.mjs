// Simulate a recoverable GPU reset, first during the walk, then with both
// devices running. Do not substitute a frame, session or interaction.
import assert from 'node:assert/strict'
import {open,address,session,mode,restingPhone} from './browser.mjs'

const browser=await open()
try{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:3})
  p.setDefaultTimeout(75000)
  const faults=[]
  p.on('pageerror',e=>faults.push(e.name))
  p.on('crash',()=>faults.push('crash'))
  await p.goto(address,{waitUntil:'domcontentloaded'})
  await mode(p,'walking')
  await p.waitForSelector('#load',{state:'hidden'})
  async function reset(view){
    const result=await p.evaluate(async()=>{
      const canvas=document.querySelector('#viewport>canvas')
      const gl=canvas.getContext('webgl2')
      const ext=gl.getExtension('WEBGL_lose_context')
      if(!ext)throw Error('Need WEBGL_lose_context to exercise restoration')
      const linux=()=>document.getElementById('computer').contentWindow.KW?.vm
      const phone=()=>document.getElementById('handset').contentDocument
      const vm=linux(),rune=phone()
      const next=()=>new Promise(requestAnimationFrame)
      function once(type){
        return new Promise((done,reject)=>{
          const id=setTimeout(()=>reject(Error(type+' timed out')),15000)
          canvas.addEventListener(type,()=>{clearTimeout(id);done()},{once:true})
        })
      }
      const render=window.shoot
      let calls=0,restored=false,pixels=false
      window.shoot=(...args)=>{
        render(...args)
        calls++
        // Read inside the same drawing task: mobile WebGL may discard
        // the buffer as soon as the browser has presented the frame.
        if(restored&&!pixels){
          const sample=new Uint8Array(16*16*4)
          gl.readPixels(canvas.width>>1,canvas.height>>1,16,16,gl.RGBA,gl.UNSIGNED_BYTE,sample)
          pixels=sample.some((byte,i)=>byte>0&&i%4!==3)
        }
      }
      try{
        const lost=once('webglcontextlost')
        ext.loseContext()
        await lost
        const atLoss=calls
        for(let i=0;i<12;i++)await next()
        const skipped=calls-atLoss
        const back=once('webglcontextrestored')
        ext.restoreContext()
        await back
        restored=true
        for(let i=0;i<15&&!pixels;i++)await next()
        return {skipped,pixels,intact:vm===linux()&&rune===phone(),visible:document.getElementById('load').hidden}
      }finally{window.shoot=render}
    })
    assert.deepEqual(result,{skipped:0,pixels:true,intact:true,visible:true},view)
    await mode(p,view)
    console.log(view,'WebGL restored, clock paused during loss, device identities retained')
  }
  await reset('walking')
  await mode(p,'laptop')
  await session(p,9)
  await reset('laptop')
  await session(p,9)
  await p.keyboard.press('Shift+Escape')
  await mode(p,'Rowan')
  const point=await restingPhone(p)
  assert(point)
  await p.touchscreen.tap(...point)
  await mode(p,'phone')
  assert.deepEqual(faults,[])
}finally{await browser.close()}
