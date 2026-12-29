import {open,address,visit} from './qa/browser.mjs'
const b=await open()
try{
 const p=await b.newPage({viewport:{width:1360,height:1050},reducedMotion:'reduce'})
 p.on('pageerror',e=>console.error(e.message))
 await p.goto(address)
 await p.waitForFunction(()=>document.querySelector('#viewport').dataset.session==='9'&&document.querySelector('#viewport').dataset.mode==='laptop',null,{timeout:60000})
 await visit(p,'floor')
 await p.keyboard.down('d')
 console.log(await p.evaluate(async()=>{
 const times=[],cpu=[],shoot=window.shoot
 window.shoot=(...args)=>{const now=performance.now();times.push(now);shoot(...args);cpu.push(performance.now()-now)}
 await new Promise(resolve=>setTimeout(resolve,5000))
 window.shoot=shoot
 const ms=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
 return {fps:1000*ms.length/(times.at(-1)-times[0]),p95:ms[Math.floor(ms.length*.95)],cpu:cpu.reduce((a,b)=>a+b,0)/cpu.length,res:document.querySelector('#viewport>canvas').width}
 }))
}finally{await b.close()}