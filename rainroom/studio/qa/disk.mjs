// The GUI imports the Alpine disk before constructing KW.ui. A slow disk
// response must not prevent startup. Missing disks and incompatible browsers
// should leave the room usable without installing any guest programs.
import assert from 'node:assert/strict'
import {open,address,mode} from './browser.mjs'

assert(['127.0.0.1','localhost','[::1]'].includes(new URL(address).hostname),'Use a local build')
const browser=await open()
try{
  for(const kind of ['slow','missing','unsupported']){
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
      deviceScaleFactor:3,reducedMotion:'reduce'})
    p.setDefaultTimeout(60000)
    const faults=[]
    p.on('pageerror',e=>faults.push(e.message==='Incomplete Alpine disk'?'missing disk':e.name))
    p.on('crash',()=>faults.push('crash'))
    let disks=0,programs=0
    p.on('request',request=>{
      if(new URL(request.url()).pathname==='/guest/loco.gz')programs++
    })
    if(kind==='unsupported')await p.addInitScript(()=>{
      if(location.pathname.startsWith('/computer/'))delete WebAssembly.Suspending
    })
    await p.route('**/guest/alpine.erofs',async route=>{
      disks++
      if(kind==='missing')return route.fulfill({status:404,body:''})
      const response=await route.fetch()
      if(kind==='slow'){
        // Deliver the genuine disk after the standalone eight-second check.
        await route.request().frame().waitForFunction(()=>performance.now()>=9500)
      }
      await route.fulfill({response})
    })
    await p.goto(address+'#laptop',{waitUntil:'domcontentloaded'})
    await mode(p,'laptop')
    await p.waitForFunction(()=>['7','9'].includes(document.getElementById('viewport').dataset.session))
    const result=await p.evaluate(async()=>{
      const kw=document.getElementById('computer').contentWindow.KW
      const vm=kw.vm
      const linux=vm&&await vm.exec('/bin/sh',['-c','test -x /usr/local/bin/loco && uname -s'])
      return {session:document.getElementById('viewport').dataset.session,
        linux:linux?.exitCode===0&&linux.stdout.trim()==='Linux',
        failed:kw.errors.filter(e=>e.fatal).map(e=>e.kind),
        message:document.getElementById('system').textContent}
    })
    assert.equal(disks,1)
    // A missing module dependency raises the GUI’s own disk exception.
    assert.deepEqual(faults,kind==='missing'?['missing disk']:[])
    if(kind==='slow'){
      assert.deepEqual(result.failed,[])
      assert.equal(result.session,'9')
      assert(result.linux)
      assert.equal(programs,1)
    }else{
      assert.deepEqual(result.failed,kind==='missing'?['exception']:['preflight'])
      assert.equal(result.session,'7')
      assert(!result.linux)
      assert.equal(programs,0)
      if(kind==='missing')assert.match(result.message,/Unable to start Unkernel/)
      else assert.match(result.message,/browser can’t run the Linux laptop/)
    }
    await p.keyboard.press('Shift+Escape')
    await mode(p,'Rowan')
    console.log(kind,'disk reads',disks,'Linux ready',result.linux,'room responsive')
    await p.close()
  }
}finally{await browser.close()}
