// Replacing a laptop card invalidates a pending paste in the actual Rune
// editor. A result delivered while locked must not unlock the handset.
import {address,open,mode,session,visit} from './browser.mjs'
import {handset,desktop,command,showCode,phonePage,appPage,appTap,panel,tap,install,request} from './setup.mjs'
import assert from 'node:assert/strict'
const b=await open()
try{
 const p=await b.newPage({viewport:{width:1380,height:936},reducedMotion:'reduce'})
 p.setDefaultTimeout(45000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.name))
 await p.addInitScript(()=>{
   if(window!==top)return
   const now=performance.now.bind(performance)
   window.advance=0
   performance.now=()=>now()+window.advance
 })
 const verify=async n=>{
   const result=await desktop(p).evaluate(async()=>{
     const r=await KW.vm.exec('/bin/sh',['-c','sudo loco status'])
     return [r.exitCode,Number(r.stdout.match(/^paired peers *: (\d+)$/m)?.[1]),r.stdout.includes('forward=false')]
   })
   assert.deepEqual(result,[0,n,true])
   assert(await p.isDisabled('#shell'))
 }
 const pick=async()=>{await command(p,'read');await mode(p,'phone')}
 const button=()=>handset(p).getByRole('button',{name:'Connect',exact:true})
 const paste=async()=>{
   await appTap(p,'Paste');await phonePage(p,24)
   await tap(p,191,447);await phonePage(p,8)
   await button().waitFor({state:'visible'})
 }
 await p.goto(address,{waitUntil:'domcontentloaded'})
 await mode(p,'laptop');await session(p,9)
 await showCode(p);await command(p,'copy')
 await pick();await install(p,{typed:false});await paste()
 await visit(p,'laptop');await mode(p,'laptop')
 await p.evaluate(()=>window.advance+=301000)
 await command(p,'copy');await panel(p,'retry')
 await button().waitFor({state:'detached'})
 await command(p,'new');await panel(p,'qr')
 await command(p,'copy')
 await pick();await phonePage(p,8);await appPage(p,'pair')
 assert.equal(await button().count(),0)
 await appTap(p,'Paste');await phonePage(p,24)
 await tap(p,193,498);await phonePage(p,8)
 assert.equal(await button().count(),0)
 await session(p,9);await verify(0)
 console.log('A new laptop card requires a fresh, permitted paste; expired text retired')
 await paste();await appTap(p,'Connect');await appPage(p,'enroll')
 await request(p)
 await visit(p,'phone');await mode(p,'phone')
 await p.keyboard.press('Home');await phonePage(p,1)
 await p.keyboard.press('Escape');await phonePage(p,0)
 await visit(p,'laptop');await mode(p,'laptop')
 await command(p,'accept');await panel(p,'paired');await session(p,10)
 await phonePage(p,0);await verify(1)
 await pick();await phonePage(p,0)
 await p.keyboard.press('ArrowUp');await phonePage(p,1)
 await tap(p,325,763);await phonePage(p,16)
 await tap(p,192,553);await phonePage(p,8);await appPage(p,'alerts')
 await p.keyboard.press('Home');await phonePage(p,1)
 await tap(p,325,763);await phonePage(p,8);await appPage(p,'alerts')
 await verify(1)
 assert.deepEqual(errors,[])
 console.log('PairAck respected the locked screen; reopening resumed alerts with forwarding disabled')
}finally{await b.close()}
