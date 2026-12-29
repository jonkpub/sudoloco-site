// Exercise the guest binaries over the actual loopback QUIC transport.
// These are aggregate outcomes. Never return the invitation or key material.
import {open,address,session} from './browser.mjs'
import assert from 'node:assert/strict'
const app=await open()
try{
 const page=await app.newPage({viewport:{width:1200,height:850},reducedMotion:'reduce'})
 page.setDefaultTimeout(90000)
 await page.goto(address,{waitUntil:'domcontentloaded'})
 await session(page,9)
 const guest=page.frames().find(f=>f.url().includes('/computer/'))
 await guest.evaluate(async()=>{
   if(KW.config.net||KW.config.data)throw Error('Expected the offline guest')
   const m=KW.vm,root={user:'root'},host='/usr/local/bin/host'
   window.call=(n,input)=>m.exec(host,[n],{...root,input})
   window.srv=await m.spawn(host,['listen'],root)
   window.local=async()=>{
     const result=await m.exec('/bin/sh',['-c',`cat /proc/net/udp /proc/net/udp6 2>/dev/null | awk 'NR>1 && $2 ~ /:/ { print $2 }'`],root)
     const sockets=result.stdout.trim().split('\n').filter(Boolean)
     return {udp:sockets.length,loopback:sockets.every(value=>value.startsWith('0100007F:'))}
   }
 })
 for(const decision of ['reject','accept']){
   const card=await guest.evaluate(async()=>{
     const r=await call('card')
     const [label,bits]=r.stdout.trim().split(' ')
     return {status:r.exitCode,valid:/^ROOM:[A-F0-9]{12}:[A-F0-9]{16}$/.test(label),size:Math.sqrt(bits?.length??0)}
   })
   assert.deepEqual(card,{status:0,valid:true,size:25})
   const comparison=await guest.evaluate(async()=>{
     const started=performance.now()
     window.ack=call('request')
     const result=await Promise.race([ack.then(()=>null),call('compare')])
     const [a,b]=result?.stdout?.trim().split('\n')??[]
     window.publicMatch=b
     return {elapsed:Math.round(performance.now()-started),ok:result?.exitCode===0&&a?.length===64&&a===b}
   })
   assert(comparison.ok)
   const outcome=await guest.evaluate(async decision=>{
     const stale=await call('accept','0'.repeat(64)+'\n')
     const overwrite=await call('card')
     const decisionResult=await call(decision,publicMatch+'\n')
     const done=await ack
     const proof=await call('linked')
     const check=await KW.vm.exec('/bin/sh',['-c',"sudo loco status | grep -E '^paired peers |forward='"])
     return {stale:stale.exitCode,overwrite:overwrite.exitCode,decision:decisionResult.exitCode,
       ok:done.exitCode===0&&done.stdout.trim()==='paired',receipt:proof.stdout.trim()==='paired armed'&&proof.exitCode===0,
       peers:Number(check.stdout.match(/paired peers *: (\d+)/)?.[1]),forward:check.stdout.includes('forward=true'),
       ...await local()}
   },decision)
   console.log(decision,comparison.elapsed+' ms',outcome)
   assert.equal(outcome.stale,18)
   assert.equal(outcome.overwrite,11)
   assert.equal(outcome.decision,0)
   assert.equal(outcome.ok,decision==='accept')
   assert.equal(outcome.receipt,decision==='accept')
   assert.equal(outcome.peers,decision==='accept'?1:0)
   assert.equal(outcome.forward,false)
   assert.equal(outcome.udp,1)
   assert(outcome.loopback)
 }
}finally{await app.close()}
