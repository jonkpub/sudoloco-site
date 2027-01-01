// Exercise real mobile startup at high device scale. Count allocations, not
// heap estimates: browsers can retain canvases long after the JS drops them.
import assert from 'node:assert/strict'
import {open,origin,address,session,mode,glass,restingPhone} from './browser.mjs'
const browser=await open()
try{
  for(const [width,height,reducedMotion] of [[390,844,'no-preference'],[844,390,'reduce']]){
    const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:3,reducedMotion})
    const faults=[]
    p.setDefaultTimeout(85000)
    p.on('pageerror',e=>faults.push(e.name))
    p.on('crash',()=>faults.push('crash'))
    p.on('response',r=>{if(r.status()>=400)faults.push(r.status())})
    await p.addInitScript(()=>{
      if(top!==window||!location.pathname.startsWith('/demo/'))return
      const s=window.allocations={canvas:0,storage:0,max:0,first:0,walking:0,losses:0}
      const seen=new WeakSet()
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        const result=get.call(this,kind,...args)
        if(result&&!seen.has(this)){
          seen.add(this)
          if(kind==='2d')s.canvas+=this.width*this.height*4
          if(kind==='webgl2')this.addEventListener('webglcontextlost',()=>s.losses++)
        }
        return result
      }
      const storage=WebGL2RenderingContext.prototype.texStorage2D
      WebGL2RenderingContext.prototype.texStorage2D=function(target,levels,format,w,h){
        // Four bytes/texel for the room's colour and depth attachments.
        s.storage+=w*h*4*(levels>1?4/3:1)
        return storage.apply(this,arguments)
      }
      requestAnimationFrame(function observe(){
        const vp=document.getElementById('viewport')
        const canvas=vp?.querySelector('canvas')
        if(canvas&&document.getElementById('load')?.hidden){
          if(!s.first)s.first=performance.now()
          if(vp.dataset.mode==='walking')s.walking++
          s.max=Math.max(s.max,canvas.width*canvas.height)
        }
        requestAnimationFrame(observe)
      })
    })
    if(reducedMotion==='reduce')await p.goto(address+'#phone',{waitUntil:'domcontentloaded'})
    else{
      await p.goto(origin)
      await p.locator('.launch').tap()
      await mode(p,'walking')
    }
    await mode(p,reducedMotion==='reduce'?'phone':'laptop')
    await session(p,9)
    const guest=p.frames().find(f=>f.url().includes('/computer/'))
    const boot=await guest.evaluate(async()=>{
      if(KW.config.net||KW.config.data||!KW.config.worker||KW.config.cpus!==1)throw Error('Expected an offline guest worker')
      const result=await KW.vm.exec('/bin/sh',['-c','test -x /usr/local/bin/loco && uname -s'])
      return {memory:KW.config.memMiB,linux:result.exitCode===0&&result.stdout.trim()==='Linux'}
    })
    const usage=await p.evaluate(()=>{
      const guest=performance.getEntriesByType('resource').find(e=>new URL(e.name).pathname==='/computer/')
      const sizes=['laptop','phone'].map(id=>{const el=document.getElementById(id);return [el.width,el.height]})
      return {...window.allocations,guest:guest?.startTime,sizes}
    })
    const mib=bytes=>Math.round(bytes/1048576)
    console.log({width,canvas:mib(usage.canvas),textures:mib(usage.storage),pixels:usage.max,walking:usage.walking,
      first:Math.round(usage.first),guest:Math.round(usage.guest),...boot})
    assert(usage.canvas>0&&usage.canvas<=128*1024**2,'mobile canvas budget')
    assert(usage.storage>0&&usage.storage<=120*1024**2,'mobile texture budget')
    assert(usage.max>0&&usage.max<=800000,'mobile drawing buffer')
    assert.equal(usage.losses,0)
    assert.deepEqual(usage.sizes,[[1120,700],[390,827]])
    assert(boot.linux&&boot.memory===128)
    const handset=p.frames().find(f=>f.url().includes('/phone/'))
    assert.equal(await handset.evaluate(()=>globalThis.RUNE_CPU_GL),false)
    assert.equal(await p.evaluate(()=>document.querySelector('#viewport>canvas').getContext('webgl2').getContextAttributes().preserveDrawingBuffer),false)
    if(reducedMotion!=='reduce'){
      assert(usage.walking>1&&usage.guest>=usage.first+3800,'let the hallway render before starting the guest')
      await p.keyboard.press('Shift+Escape')
      await mode(p,'Rowan')
      const point=await restingPhone(p)
      assert(point,'phone on desk')
      await p.touchscreen.tap(...point)
      await mode(p,'phone')
    }
    await p.touchscreen.tap(...await glass(p,'phone',.2,.894))
    await p.waitForSelector('#viewport[data-torch]')
    // A moving address bar can change 100dvh several dozen times. The
    // display ray must follow the CSS size without rebuilding every buffer.
    const resizes=await p.evaluate(async()=>{
      const viewport=document.getElementById('viewport')
      let allocations=0
      const observer=new MutationObserver(list=>{allocations+=list.length})
      observer.observe(viewport.querySelector('canvas'),{attributeFilter:['width']})
      try{
        for(let i=1;i<=20;i++){
          viewport.style.height=(innerHeight-i*3)+'px'
          await new Promise(requestAnimationFrame)
          if(window.displayHit(innerWidth/2,viewport.clientHeight/2)?.id!=='phone')throw Error('Lost the glass during resize')
        }
      }finally{
        viewport.style.height=''
        observer.disconnect()
      }
      return allocations
    })
    assert(resizes<=2,'wait for the final height before reallocating the room')
    await p.setViewportSize({width:height,height:width})
    await p.waitForFunction(()=>{const c=document.querySelector('#viewport>canvas');return Math.abs(c.width/c.height-innerWidth/innerHeight)<.01})
    await p.touchscreen.tap(...await glass(p,'phone',.2,.894))
    await p.waitForSelector('#viewport:not([data-torch])')
    await session(p,9)
    assert.equal(await p.evaluate(()=>allocations.losses),0)
    assert.deepEqual(faults,[])
    await p.close()
  }
}finally{await browser.close()}
