// A browser can cancel streamed downloads before a cached page's pagehide.
// Interrupt the reads at the network boundary. Let Linux boot and the normal
// renderer, guest and phone report their own state.
import assert from 'node:assert/strict'
import {open,address,mode,session} from './browser.mjs'

assert(['127.0.0.1','localhost','[::1]'].includes(new URL(address).hostname),'Use a local build')
const browser=await open()
try{
  for(const condition of ['interrupted','suspended','offline','missing']){
    const touch=!!process.env.TOUCH
    const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1024,height:720},
      isMobile:touch,hasTouch:touch,reducedMotion:'reduce'})
    page.setDefaultTimeout(75000)
    const faults=[]
    page.on('pageerror',e=>faults.push(e.name))
    const key='/guest/loco.gz'
    const targets=condition==='interrupted'?[key,'/motion-L.bin.gz','/scene.js.gz','/city.wasm']:[key]
    await page.addInitScript(({condition,targets})=>{
      if(window!==top)return
      const fetch=window.fetch
      const counts=window.readAttempts={}
      window.fetch=async (path,...args)=>{
        const name=new URL(path,document.baseURI).pathname
        if(targets.includes(name)){
          const n=counts[name]=(counts[name]||0)+1
          if(condition==='suspended'&&n===1){
            return new Promise((_,reject)=>{
              const signal=args[0].signal
              signal.addEventListener('abort',()=>{
                window.oldReadAborted=true
                reject(signal.reason)
              },{once:true})
              dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
            })
          }
          if(condition==='missing')return new Response(null,{status:404})
          if(condition==='offline')throw new TypeError('Offline')
          if(n===1){
            if(name==='/city.wasm')throw new DOMException('Navigation','AbortError')
            // WebKit may deliver headers, then cancel the body while decoding.
            return new Response(new ReadableStream({start(c){c.error(new TypeError('Load failed'))}}))
          }
        }
        return fetch(path,...args)
      }
    },{condition,targets})
    await page.goto(address+'#laptop',{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>{
      const state=document.querySelector('#viewport').dataset.session
      return document.getElementById('load').dataset.error||state==='9'||state==='7'
    })
    assert.equal(await page.locator('#load').getAttribute('data-error'),null)
    const recovered=condition==='interrupted'||condition==='suspended'
    assert.equal(await page.locator('#viewport').getAttribute('data-session'),recovered?'9':'7')
    await mode(page,'laptop')
    if(recovered){
      for(const id of ['computer','handset']){
        const denied=await page.locator('#'+id).evaluate(frame=>
          !frame.contentDocument.featurePolicy.allowsFeature('bluetooth'))
        assert(denied,'The embedded devices must not access host Bluetooth')
      }
      const intact=await page.evaluate(async()=>{
        const handset=document.getElementById('handset')
        const machine=document.getElementById('computer').contentWindow.KW.vm
        const app=handset.contentDocument
        dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
        const result=await machine.exec('/bin/sh',['-c','test -x /usr/local/bin/loco && uname -s'])
        return result.exitCode===0&&result.stdout.trim()==='Linux'&&app===handset.contentDocument
      })
      assert(intact)
      if(condition==='suspended')assert(await page.evaluate(()=>window.oldReadAborted))
      await session(page,9)
    }else{
      assert.match(await page.locator('#viewport #system[role=status]').textContent(),/Unable to start Unkernel/)
    }
    const requests=await page.evaluate(()=>window.readAttempts)
    for(const name of targets)assert.equal(requests[name],condition==='missing'?1:2,name)
    assert.deepEqual(faults,[])
    console.log(condition,requests)
    await page.close()
  }
}finally{await browser.close()}
