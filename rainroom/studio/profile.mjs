import {open,address,visit} from './qa/browser.mjs'
const b=await open()
try{
 const p=await b.newPage({viewport:{width:1360,height:1050},reducedMotion:'reduce'})
 p.setDefaultTimeout(90000)
 p.on('pageerror',e=>console.error(e.message))
 await p.addInitScript(()=>{
   window.mark={gl:0,tris:0,calls:0,uploads:0}
   for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','bufferSubData']){
     const proto=WebGL2RenderingContext.prototype,orig=proto[name]
     proto[name]=function(...args){
       if(this.canvas.parentElement?.id==='viewport'){
         if(name==='bufferSubData')mark.uploads++
         else {
           mark.calls++
           mark.tris+=args[name.includes('Arrays')?2:1]/3
         }
       }
       return orig.apply(this,args)
     }
   }
 })
 const start=Date.now()
 await p.goto(address)
 await p.waitForFunction(()=>document.querySelector('#viewport').dataset.session==='9'&&document.querySelector('#viewport').dataset.mode==='laptop')
 console.log('ready ms',Date.now()-start)
 const sample=async(label)=>console.log(label,await p.evaluate(async()=>{
   const shoot=window.shoot,act=window.stageActor
   const frame=[],draw=[],anim=[]
   const frameTime=performance.now()
   mark.calls=mark.tris=mark.uploads=0
   window.stageActor=data=>{const t=performance.now(),o=act(data);anim.push(performance.now()-t);return o}
   window.shoot=(...args)=>{const t=performance.now();shoot(...args);draw.push(performance.now()-t);frame.push(t)}
   await new Promise(resolve=>setTimeout(resolve,3300))
   window.shoot=shoot;window.stageActor=act
   const interval=frame.slice(1).map((t,i)=>t-frame[i]).sort((a,b)=>a-b)
   const mean=a=>+(a.reduce((s,x)=>s+x,0)/a.length).toFixed(2)
   const avg=k=>Math.round(mark[k]/frame.length)
   return {fps:Math.round(1000/mean(interval)),p95ms:Math.round(interval[Math.floor(interval.length*.95)]),renderMs:mean(draw),actorMs:mean(anim),calls:avg('calls'),uploads:avg('uploads'),triangles:avg('tris'),exterior:window.apartmentExterior,street:window.streetLevel,res:document.querySelector('#viewport>canvas').width}
 }))
 await sample('laptop')
 await visit(p,'floor')
 await p.keyboard.down('d')
 await sample('walking')
 await p.keyboard.up('d')
 const r=await p.locator('#viewport').boundingBox()
 await p.mouse.move(r.x+20,r.y+100);await p.mouse.down();await p.mouse.move(r.x+802,r.y+100,{steps:6});await p.mouse.up()
 await sample('kitchen')
 await visit(p,'window')
 await sample('window')
}finally{await b.close()}