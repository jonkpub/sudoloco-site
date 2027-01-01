import {setup,appTap,appPage} from './setup.mjs'
// Measure the physical displays after real resize events, including mask,
// safe margin and pointer coverage. Markup alone cannot verify composition.
import {open,address,mode,session,visit,showNav,hideNav,studio,glass} from './browser.mjs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {mkdirSync,writeFileSync} from 'node:fs'
const home=resolve(studio,'target',process.env.FRAMES||'framing')
mkdirSync(home,{recursive:true})
const browser=await open()
const errors=[],bad=[],report=[]
const sizes=[[1360,1050],[1920,1080],[2560,1080],[1280,720],[1024,768],[768,1024],[390,844],[320,568],[844,390],[440,956],[960,900],[720,500],[356,750],[568,320],[288,568],[567,280]]
try{
 const page=await browser.newPage({viewport:{width:1360,height:1050},reducedMotion:'reduce'})
 page.setDefaultTimeout(65000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 await page.goto(address,{waitUntil:'domcontentloaded'})
 await mode(page,'laptop')
 await session(page,9)
 await setup(page)
 await visit(page,'laptop')
 const resize=async(width,height)=>{
   await page.setViewportSize({width,height})
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))))
 }
 async function shot(id,w,h){
   await page.screenshot({path:resolve(home,`${id}-${w}.jpg`),quality:88})
 }
 for(const id of ['laptop','phone']){
   if(id==='phone')await visit(page,id)
   await mode(page,id)
   for(const [w,h] of sizes){
     await resize(w,h)
     await page.mouse.move(w/2,4)
     await page.waitForSelector('body:not([data-immersive])')
     const sample=await page.evaluate(id=>{
       const viewport=document.querySelector('#viewport')
       const surface=viewport.querySelector(':scope>canvas')
       const hud=['.site-nav'].map(sel=>document.querySelector(sel)).filter(x=>x&&!x.hidden&&getComputedStyle(x).pointerEvents!=='none')
       const overlaps=[],layout=[]
       for(const item of hud){
         const r=item.getBoundingClientRect()
         const name=item.id||item.className
         if(r.x<0||r.y<0||r.right>innerWidth+.1||r.bottom>innerHeight+.1)layout.push(name)
         for(const x of [r.left+1,r.x+r.width/2,r.right-1])for(const y of [r.top+1,r.y+r.height/2,r.bottom-1]){
           const hit=displayHit(x,y)
           if(hit?.id===id)overlaps.push(`${name}:${hit.u.toFixed(2)},${hit.v.toFixed(2)}`)
         }
       }
       const rect=surface.getBoundingClientRect()
       const aspect=surface.width/surface.height
       if(Math.abs(aspect-rect.width/rect.height)>.012)layout.push('pixel aspect')
       if(document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight+1)layout.push('overflow')
       if(Math.abs(rect.width-innerWidth)>1||Math.abs(rect.height-innerHeight)>1)layout.push('gate')
       return {pixels:[surface.width,surface.height],layout,overlaps}
     },id)
     const miss=[]
     for(const [u,v] of [[.02,.035],[.98,.035],[.02,.965],[.98,.965],[.5,.5]]){
       try{await glass(page,id,u,v)}catch(e){miss.push(e.message.split('\n')[0])}
     }
     await shot(id,w,h)
     const row={id,w,h,...sample,miss}
     report.push(row)
     if(miss.length||row.overlaps.length||row.layout.length)bad.push(row)
   }
 }
 await resize(1360,1050)
 await appTap(page,'Approve')
 await session(page,5)
 await appPage(page,'approved')
 for(const [w,h] of sizes){
   await resize(w,h)
   const hit=await page.evaluate(()=>{
     if(document.querySelector('#receipt,#shell,.bar,#activities,#edges'))return 'Detached room UI'
     if(!document.body.hasAttribute('data-immersive'))return 'Navigation stayed up'
     return document.querySelector('#viewport').dataset.phone==='approved'?'':'Missing receipt inside Rune'
   })
   if(hit)bad.push({id:'approved',w,h,hit})
   await shot('approved',w,h)
 }
 await showNav(page)
 for(const [w,h] of sizes.slice(0,10)){
   await resize(w,h)
   await shot('pill',w,h)
   const over=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   if(over>0)bad.push({id:'pill',w,h,over})
 }
 await hideNav(page)
 writeFileSync(resolve(home,'report.json'),JSON.stringify({report,bad,errors},null,2))
 console.log(`${report.length} display fits; ${sizes.length} Rune receipts and ten pill sizes; ${bad.length} issues`,bad.map(r=>[r.id,r.w,r.miss?.length,r.overlaps?.length,r.layout,r.hit||r.over]))
 assert.deepEqual(errors,[])
 assert.equal(bad.length,0)
}finally{await browser.close()}
