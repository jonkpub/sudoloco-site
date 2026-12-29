// Refusal and expiry must leave zero peers. Only a fresh card can recover;
// the later text reply must never grant forwarding or unlock Quick Shell.
import {address,open,mode,session,visit,glass,studio} from './browser.mjs'
import {handset,desktop,command,commandPoint,phonePage,appPage,appTap,panel,tap,showCode,install,scan,request,approveHost} from './setup.mjs'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const b=await open()
const out=resolve(studio,'target',process.env.TAKE||'retry')
mkdirSync(out,{recursive:true})
try{
 const p=await b.newPage({viewport:{width:1380,height:936},reducedMotion:'reduce'})
 p.setDefaultTimeout(60000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 const shot=name=>p.screenshot({path:resolve(out,name+'.jpg'),quality:92})
 // Advance only the parent's deadline. The guest, Rune and animations
 // keep their own clocks, so timeout still has to close a live exchange.
 await p.addInitScript(()=>{
   if(window!==window.top)return
   const now=performance.now.bind(performance)
   window.shiftMs=0
   performance.now=()=>now()+window.shiftMs
 })
 const el=id=>desktop(p).locator('#loco-'+id)
 const verify=async peers=>{
    const result=await desktop(p).evaluate(async()=>{
      const r=await KW.vm.exec('/bin/sh',['-c','sudo loco status'])
      return [r.exitCode,Number(r.stdout.match(/^paired peers *: (\d+)$/m)?.[1]),r.stdout.includes('forward=false')]
    })
    assert.deepEqual(result,[0,peers,true])
    assert(await p.isDisabled('#shell'))
 }
 const back=async()=>{
   await command(p,'read');await mode(p,'phone')
 }
 const renew=async()=>{
   await command(p,'new');await panel(p,'qr')
   await back();await phonePage(p,15)
   await tap(p,200,550);await phonePage(p,8);await appPage(p,'pair')
   await scan(p,{camera:false})
 }
 await p.goto(address,{waitUntil:'domcontentloaded'})
 await mode(p,'laptop');await session(p,9)
 await visit(p,'phone');await install(p,{typed:false})
 await appTap(p,'Paste');await phonePage(p,24)
 await tap(p,190,449);await phonePage(p,8)
 assert.equal(await handset(p).getByRole('button',{name:'Connect',exact:true}).count(),0)
 await appTap(p,'Pair via QR Code');await phonePage(p,9)
 await tap(p,190,449);await phonePage(p,10)
 await shot('scanner-empty')
 await tap(p,343,85);await phonePage(p,8)
 await appTap(p,'Pair via QR Code');await phonePage(p,10)
 await tap(p,178,733);await mode(p,'laptop')
 await showCode(p)
 await back()
 await phonePage(p,8);await appPage(p,'enroll')
 await appTap(p,'Scan a different QR');await appPage(p,'pair')
 await p.waitForFunction(()=>document.querySelector('#viewport').dataset.pairing==='0')
 await appTap(p,'Paste');await phonePage(p,24)
 await tap(p,193,498);await phonePage(p,8)
 await verify(0)
 await scan(p,{camera:false})
 await appTap(p,'Create passkey');await phonePage(p,11)
 await tap(p,340,369);await phonePage(p,8)
 await session(p,9);await verify(0)
 await request(p)
 console.log('Empty paste, scanner exit and return, QR recognition, passkey cancellation')
 const hostCode=await el('code').textContent()
 assert.match(hostCode,/^(?:[A-F0-9]{4} ){3}[A-F0-9]{4}/)
 await command(p,'decline');await panel(p,'retry')
 await verify(0)
 assert.match(await el('title').textContent(),/declined/i)
 await shot('declined')
 await renew()
 await request(p)
 assert.notEqual(await el('code').textContent(),hostCode)
 const ok=await commandPoint(p,'accept')
 await p.mouse.move(...ok);await p.mouse.down()
 await p.evaluate(()=>window.shiftMs+=51000)
 await p.mouse.up()
 await panel(p,'retry');await session(p,9)
 await verify(0)
 assert.match(await el('title').textContent(),/expired/i)
 await shot('expired')
 console.log('Declined host confirmation and an expired press both left zero peers')
 await renew()
 await request(p)
 await approveHost(p,{alerts:false})
 await verify(1)
 const field=handset(p).getByRole('textbox',{name:'Message to agent (optional)'})
 const uv=await field.evaluate(el=>{
    const r=el.getBoundingClientRect()
    return [(r.x+r.width/2)/innerWidth,(50+(r.y+r.height/2)*752/innerHeight)/827]
 })
 await p.mouse.click(...await glass(p,'phone',...uv))
 await handset(p).waitForFunction(()=>document.activeElement.tagName==='TEXTAREA')
 await p.keyboard.type('Please ask me later.',{delay:25})
 const reply=handset(p).getByRole('button',{name:'Reply',exact:true})
 await reply.waitFor()
 assert.notEqual(await reply.getAttribute('aria-disabled'),'true')
 await appTap(p,'Reply');await session(p,6)
 await verify(1);await appPage(p,'declined')
 await shot('replied')
 assert.deepEqual(errors,[])
 console.log('A fresh code paired one peer; Reply kept forwarding off and shell closed')
}finally{await b.close()}
