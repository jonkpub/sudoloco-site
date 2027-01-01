// Measure the first presented frame, the longest main-thread stall, and
// the time when both disposable computers report ready. No synthetic clock.
import {open,studio,address} from './browser.mjs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
const b=await open()
const reports=[]
try{
 for(let i=0;i<+(process.env.RUNS||3);i++){
   const p=await b.newPage({viewport:{width:1360,height:960},reducedMotion:process.env.REDUCED?'reduce':'no-preference'})
   const faults=[]
   p.on('pageerror',e=>faults.push(e.message))
   p.setDefaultTimeout(100000)
   const lag=Number(process.env.LAG||0)
   if(lag){
     const dev=await p.context().newCDPSession(p)
     await dev.send('Network.enable')
     await dev.send('Network.emulateNetworkConditions',{offline:false,latency:lag,downloadThroughput:8*1024**2,uploadThroughput:1024**2})
   }
   await p.addInitScript(()=>{
     if(window!==top)return
     const stalls=window.stalls=[]
     if(PerformanceObserver.supportedEntryTypes?.includes('longtask'))
       new PerformanceObserver(list=>{for(const e of list.getEntries())stalls.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:true})
     const observe=new MutationObserver(()=>{
       const load=document.querySelector('#load')
       if(!load?.hidden)return
       observe.disconnect()
       window.presented=performance.now()
     })
     observe.observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']})
   })
   await p.goto(address+(process.env.SHOT||''),{waitUntil:'domcontentloaded'})
   await p.waitForFunction(()=>window.presented&&document.querySelector('#viewport').dataset.session==='9')
   const data=await p.evaluate(()=>{
     const resources={}
     for(const e of performance.getEntriesByType('resource')){
       if(!e.name.startsWith(location.origin+'/'))continue
       const name=new URL(e.name).pathname
       ;(resources[name]??=[]).push([Math.round(e.startTime),Math.round(e.responseEnd),e.encodedBodySize])
     }
     const worst=stalls.sort((a,b)=>b[1]-a[1])
     const report={first:Math.round(presented),both:Math.round(performance.now()),stall:Math.round(worst[0]?.[1]||0),
       after:Math.round(worst.find(s=>s[0]>=presented)?.[1]||0),
       main:Math.round(stalls.reduce((t,[start,d])=>t+Math.max(0,d-50),0)),
       camera:resources['/camera.wasm']?.[0]?.[0],geometry:resources['/geometry.bin.gz']?.[0]?.[0],
       bytes:Object.values(resources).flat(1).reduce((n,r)=>n+r[2],0)}
     return {report,stalls:worst.slice(0,12),resources}
   })
   console.log(data.report)
   reports.push(data)
   assert.deepEqual(faults,[])
   for(const file of ['/camera.wasm','/geometry.bin.gz','/rig.bin.gz','/scene.js.gz','/session.wasm','/motion-L.bin.gz']){
     const seen=data.resources[file]
     assert.equal(seen?.length,1,`${file} requested ${seen?.length||0} times`)
   }
   await p.close()
 }
}finally{
 writeFileSync(resolve(studio,'target',`${process.env.TAKE||'startup'}.json`),JSON.stringify(reports,null,2))
 await b.close()
}
