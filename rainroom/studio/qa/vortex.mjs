// The browser samples a Bloodshot score. Pause only the CSS animation
// clocks, so the normal vector and WebGL players see the same exposure.
import {open,origin,studio} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {resolve} from 'node:path'
const dir=resolve(studio,'target',process.env.TAKE||'vortex')
mkdirSync(dir,{recursive:true})
const b=await open()
const errors=[]
async function audience(width,height,player){
 const disabled=player==='disabled'
 const quiet=player==='quiet',css=player==='print'||disabled
 const page=await b.newPage({viewport:{width,height},javaScriptEnabled:!css,
   reducedMotion:quiet?'reduce':'no-preference'})
 page.setDefaultTimeout(13000)
 const requests=new Set()
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,128))})
 page.on('request',r=>requests.add(new URL(r.url()).pathname))
 if(player==='fallback')await page.addInitScript(()=>{
   Object.defineProperty(HTMLCanvasElement.prototype,'transferControlToOffscreen',{value:undefined})
 })
 if(player==='invalid')await page.route('**/guide/field/pour.json',r=>r.fulfill({json:{rows:0,steps:0,samples:[]}}))
 const retired=player==='invalid'&&page.waitForEvent('worker').then(w=>w.waitForEvent('close'))
 const worker=()=>page.workers().find(w=>w.url().endsWith('/guide/field/pour.js'))
 await page.goto(origin)
 await page.evaluate(()=>document.fonts.ready)
 assert(![...requests].some(s=>/pour\.(js|json)|\/(guest|phone|computer)\//.test(s)))
 await page.evaluate(disabled=>{
   const css=document.createElement('style')
   const behavior=disabled?'animation:none!important':'animation-play-state:paused!important'
   css.textContent='*,*::before,*::after{'+behavior+';transition-duration:0s!important}'
   document.head.append(css)
 },disabled)
 const shot=key=>page.screenshot({path:resolve(dir,`${player}-${width}-${key}.jpg`),quality:95})
 const seek=ms=>page.evaluate(async ([ms,css])=>{
   for(const a of document.getAnimations()){
     if(a instanceof CSSAnimation)a.currentTime=ms
   }
   // With script execution disabled, WebKit/Chromium suppress page rAF.
   // Flush CSS now; the screenshot itself waits for the compositor.
   if(css)void document.body.offsetWidth
   else await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 },[ms,css])
 // Optional release check: scan the browser composite, including the cut
 // from paper to train and the second trip into the request. The browser
 // renders real samples at exact times, independent of capture speed.
 const scan=process.env.BLOODSHOT_QA&&['gpu','print'].includes(player)
 const framesDir=scan&&mkdtempSync(resolve(dir,`${player}-${width}-`))
 const fps=60
 const hoverFrames=width>=1024?fps:0
 let index=0
 async function exposure(ms){
   await seek(ms)
   await page.screenshot({path:resolve(framesDir,`${String(index++).padStart(4,'0')}.png`)})
 }
 if(scan){
   await seek(6000)
   await page.locator('.at-desk .sign').scrollIntoViewIfNeeded()
   await exposure(6000)
   if(hoverFrames){
     // Include the lettering before the cut. A clean vortex alone can
     // miss a flash formed by the last echo and the first dark exposure.
     await page.locator('.at-desk .sign').hover()
     assert(await page.evaluate(()=>document.getAnimations().some(a=>a.animationName==='bs-echo')))
     for(let f=0;f<hoverFrames;f++)await exposure(f*1000/fps)
   }
 }
 const frames=player==='gpu'?[110,320,650,930,1120,1410,1570,1740,1919]:[320,650,1120,1410]
 const take=async (name,link,destination)=>{
   await page.locator(link).click()
   await page.waitForURL(origin+'#'+destination)
   const portal=page.locator('.iris.'+name)
   if(quiet||disabled){
     assert.equal(await portal.isVisible(),false)
     assert(await page.locator('.moving-glass').isHidden())
     assert.equal(await page.evaluate(()=>document.getAnimations().filter(a=>a.animationName==='bs-gate').length),0)
   }else{
     assert.equal(await portal.locator('.arm .bottle').count(),28)
     if(player==='gpu'){
       await portal.locator('canvas').waitFor()
       assert(await portal.locator('.spiral').isHidden())
       assert(worker(),'missing offscreen renderer')
       if(name==='entry')await worker().evaluate(()=>{
         const gl=WebGL2RenderingContext.prototype
         const draw=gl.drawArraysInstanced
         self.pours=[]
         gl.drawArraysInstanced=function(...args){
           draw.apply(this,args)
           const program=this.getParameter(this.CURRENT_PROGRAM)
           if(!this.getProgramParameter(program,this.LINK_STATUS)||this.getError()!==this.NO_ERROR)
             throw Error('WebGL failure during pour')
           self.pours.push(args.at(-1))
           self.lose=()=>this.getExtension('WEBGL_lose_context').loseContext()
         }
       })
     }else{
       assert.equal(await portal.locator('canvas').count(),0)
       assert(await portal.locator('.spiral').isVisible())
     }
     const inspect=async t=>{
       if(name==='entry'&&t===320){
         const glass=await page.locator('.moving-glass').evaluate(el=>{
           const r=el.getBoundingClientRect(),style=getComputedStyle(el)
           const film=document.querySelector('.iris.entry')
           const over=getComputedStyle(film)
           return [r.width,Number(style.zIndex)>Number(over.zIndex),Number(style.opacity),style.visibility]
         })
         assert(glass[0]>160&&glass[0]<width*.9&&glass[1]&&glass[2]>.95&&glass[3]==='visible',
           'the folding navigation should still be legible above the swirl: '+glass)
       }
       if(t===1120){
         const opacity=await portal.locator(player==='gpu'?'canvas':'.spiral').evaluate(el=>Number(getComputedStyle(el).opacity))
         assert(opacity>=.8&&opacity<=.9,'the glints should peak on the held pour')
         assert(await portal.evaluate(el=>{
           const r=document.querySelector('.take:target .take-bar').getBoundingClientRect()
           const covered=(x,y)=>el.contains(document.elementFromPoint(x,y))
           return covered(innerWidth/2,innerHeight/2)&&covered(r.x+r.width/2,r.y+r.height/2)
         }),'tap passes through a moving film')
       }
     }
     // Sample in chronological order. A CSS animation with no fill drops
     // out of getAnimations() when it ends, and cannot be rewound later.
     if(scan){
       await page.mouse.move(width-1,height-1)
       await page.evaluate(()=>Promise.all([...document.images].filter(i=>i.offsetWidth).map(i=>i.decode())))
       for(let f=0;f<144;f++){
         await exposure(f*1000/fps)
         if(f===19)await inspect(320)
         if(f===67)await inspect(1120)
       }
       assert(await portal.isHidden())
     }else{
       for(const t of frames){
         await seek(t)
         await inspect(t)
         await shot(name+'-'+t)
       }
     }
     if(player==='gpu')assert(await worker().evaluate(()=>pours.length>0&&pours.every(n=>n===28)))
     if(!scan&&player==='gpu'&&name==='through'){
       // Resize a paused gate in both directions. One canvas follows the
       // current pose; a resize or lost context must not restart the film.
       await seek(950)
       const size=await portal.locator('canvas').evaluate(el=>el.width)
       await page.setViewportSize({width:width-30,height})
       await page.waitForFunction(size=>document.querySelector('.iris.through canvas')?.width!==size,size)
       await page.setViewportSize({width,height})
       await page.waitForFunction(size=>document.querySelector('.iris.through canvas')?.width===size,size)
       await worker().evaluate(()=>lose())
       await portal.locator('.spiral').waitFor()
       // A recovery should inherit the same film time, even if the browser
       // had the WebGL layer for almost a second. A restart empties the arms.
       const poses=await portal.locator('.spiral').evaluate(el=>
         el.getAnimations({subtree:true}).map(a=>a.currentTime))
       assert.equal(poses.length,56)
       assert(poses.every(t=>Math.abs(t-950)<1),`pose after loss: ${poses[0]}`)
       await shot('recovered')
     }
     await seek(2000)
     assert(await portal.isHidden())
   }
   await shot(destination)
 }
 await take('entry','.at-desk .sign','train')
 assert(await page.locator('.rider').isVisible())
 await take('through','#train .ring','incoming')
 if(scan){
   const result=spawnSync(process.env.BLOODSHOT_QA,[
     '--frames',framesDir,'--fps',String(fps),'--max-flashes','2','--strict-small-patch',
     '--flash-map',framesDir+'.png','--json'
   ],{encoding:'utf8'})
   if(result.error)throw result.error
   writeFileSync(framesDir+'.json',result.stdout)
   const {picture}=JSON.parse(result.stdout)
   assert.equal(picture.frames,289+hoverFrames)
   const {peak_general_flashes_per_s:general,peak_red_flashes_per_s:red}=picture
   console.log(framesDir,'peak general/red per second:',general,red)
   assert.equal(result.status,0,`Bloodshot QA failed. See ${framesDir}.json`)
   assert.equal(picture.flash_warnings,0)
   assert(Math.max(general,red)<=3)
 }
 if(player==='invalid'){
   assert(requests.has('/guide/field/pour.json'))
   await retired
   assert(!worker(),'incorrect film data should have retired the graphics worker')
 }
 if(player==='fallback')assert(!requests.has('/guide/field/pour.json'))
 if(css||quiet)assert(![...requests].some(s=>/pour\.(js|json)/.test(s)))
 if(player==='gpu')assert(requests.has('/guide/field/pour.json'))
 assert(![...requests].some(s=>/^\/(?:linux|computer|guest|phone)\//.test(s)))
 for(const route of ['.accept','.decline','.reply','.command']){
   const link=page.locator('#incoming '+route)
   const hit=await link.evaluate(el=>{
     const r=el.getBoundingClientRect(),front=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
     return el===front||el.contains(front)
   })
   assert(hit,`${width} ${route} covered`)
 }
 await page.locator('#incoming .accept').click()
 await page.waitForURL(origin+'#confirm')
 await page.locator('#confirm a[href="#approved"]').click()
 await page.waitForURL(origin+'#approved')
 await page.locator('#approved a[href="#guide"]').click()
 await page.waitForURL(origin+'#guide')
 await page.close()
 console.log(width,player,'two gates and sample passed')
}
// Press Tab before the reveal ends. The hashchange handler must not
// steal the first link back from the visitor, even on a cold first use.
async function keyboard(enabled){
 const p=await b.newPage({viewport:{width:1280,height:800},reducedMotion:'no-preference',javaScriptEnabled:enabled})
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(13000)
 try{
   await p.goto(origin)
   await p.evaluate(()=>document.fonts.ready)
   for(const [source,route,film] of [['.at-desk .sign','train','entry'],['#train .ring','incoming','through']]){
     await p.locator(source).focus()
     await p.keyboard.press('Enter')
     await p.waitForURL(origin+'#'+route)
     const iris=p.locator('.iris.'+film)
     await iris.waitFor()
     await p.keyboard.press('Tab')
     await iris.waitFor({state:'hidden',timeout:1000})
     const link=p.locator('#'+route+' .take-bar a').first()
     assert(await link.evaluate(el=>el.matches(':focus-visible')&&Number(getComputedStyle(el.parentNode).opacity)>.99))
     await p.keyboard.press('Tab')
     assert(await iris.isHidden())
   }
   await p.locator('#incoming .reply').focus()
   await p.keyboard.press('Enter')
   await p.waitForURL(origin+'#draft')
   await p.locator('#draft .reply').focus()
   await p.keyboard.press('Enter')
   await p.waitForURL(origin+'#replied')
   await p.locator('#replied .take-bar a').first().click()
   await p.waitForURL(origin+'#guide')
   if(enabled){
     await p.keyboard.press('Enter')
     await p.waitForURL(origin+'#train')
     await p.keyboard.press('Escape')
     await p.waitForURL(origin+'#guide')
     await p.locator('.sign').click()
     await p.locator('.iris.entry canvas').waitFor()
     await p.emulateMedia({reducedMotion:'reduce'})
     await p.locator('.iris.entry').waitFor({state:'hidden'})
     await p.locator('#train .rider').click()
     await p.waitForURL(origin+'#incoming')
     assert(await p.locator('.iris.through').isHidden())
     await p.locator('#incoming .decline').click()
     await p.waitForURL(origin+'#declined')
     await p.keyboard.press('Escape')
     await p.waitForURL(origin+'#guide')
     assert.equal(await p.locator('.iris canvas').count(),0)
   }
   console.log('Keyboard interruption and reply passed, scripts',enabled?'enabled':'disabled')
 }finally{await p.close()}
}
try{
 const players=(process.env.PLAYERS||'gpu,print,quiet,fallback,invalid,disabled').split(',')
 for(const player of players){
   for(const [w,h] of [[1280,800],[390,844]])await audience(w,h,player)
 }
 if(!process.env.BLOODSHOT_QA){
   if(players.includes('gpu'))await keyboard(true)
   if(players.includes('print'))await keyboard(false)
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
