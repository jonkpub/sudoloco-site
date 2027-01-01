import {open,address,visit} from './qa/browser.mjs'
import {writeFileSync, mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const b=await open()
const dir='target/inspect'
mkdirSync(dir,{recursive:true})
const paths=[]
try{
 const p=await b.newPage({viewport:{width:1380,height:1110},reducedMotion:'reduce'})
 p.setDefaultTimeout(75000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.stack.slice(0,400))})
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,280))})
 await p.goto(address)
 await p.waitForFunction(()=>document.querySelector('#load').hidden||document.querySelector('#load').textContent.includes('unavailable'))
 assert(await p.evaluate(()=>document.querySelector('#load').hidden),'Scene load')
 const mode=id=>p.waitForFunction(id=>document.querySelector('#viewport').dataset.mode===id,id)
 await mode('laptop')
 const snap=async(id)=>{
   const path=dir+'/'+id+'.jpg'
   await p.locator('#viewport').screenshot({path,quality:90})
   paths.push(path)
 }
 console.log('rendering', await p.evaluate(()=>{
   const scene=walker.root.parent
   const tick=window.tickObjects
   window.tickObjects=dt=>window.propsFrame=tick(dt)
   window.stat={}
   for(const group of scene.children)group.traverse(o=>{
     if(!o.isMesh&&!o.isLine)return
     const k=group.name
     const counts=stat[k]??={draw:0,shadow:0,tris:0}
     const before=o.onBeforeRender
     const shadow=o.onBeforeShadow
     o.onBeforeRender=function(r,s,c,g,m,grp){counts.draw++;counts.tris+=Math.round((grp?.count||g.index?.count||g.attributes.position.count)/3);return before.apply(this,arguments)}
     o.onBeforeShadow=function(){counts.shadow++;return shadow.apply(this,arguments)}
   })
   const orig=window.shoot
   window.shoot=(...args)=>{
     for(const c of Object.values(stat))c.draw=c.shadow=c.tris=0
     orig(...args)
   }
   return window.renderOpt
 }))
 const stats=async name=>console.log(name,await p.evaluate(()=>Object.fromEntries(Object.entries(stat).filter(([k,c])=>c.draw+c.shadow>0).sort((a,b)=>b[1].draw+b[1].shadow-a[1].draw-a[1].shadow).slice(0,7).map(([k,c])=>[k,[c.draw,c.shadow,c.tris]]))))
 await snap('laptop');await stats('laptop')
 for(const id of ['sink','kitchen','book','mobile','art']){
   await visit(p,id)
   await mode(id)
   const xy=await p.evaluate(id=>{
     const r=document.querySelector('#viewport').getBoundingClientRect()
     const hits=[]
     for(let y=80;y<r.height;y+=12)for(let x=4;x<r.width;x+=12){
       const h=window.roomHit(x,y)
       if(h?.id===id&&h.activate)hits.push({x,y})
     }
     return hits[Math.floor(hits.length/2)]
   },id)
   assert(xy,'No visible surface for '+id)
   const index={sink:0,art:12,book:13,kitchen:11,mobile:3}[id]
   const before=await p.evaluate(n=>propsFrame[n],index)
   await snap(id)
   await p.mouse.click(xy.x,xy.y)
   await p.waitForFunction(([n,v])=>propsFrame[n]!==v,[index,before])
   await snap(id+'-on')
   if(id!=='mobile'){
     await p.keyboard.press('e')
     await p.waitForFunction(([n,v])=>propsFrame[n]===v,[index,before])
   }
   console.log('Object',id,'changed via projected surface')
 }
 for(const id of ['couch','floor','window']){
   await visit(p,id)
   await mode(id==='floor'?'walking':id)
   await snap(id);await stats(id)
 }
 assert.deepEqual(errors,[])
 console.log('Five objects, E, device and three room stops passed.')
}finally{
 await b.close()
 if(paths.length)execFileSync('magick',['montage','-font','/System/Library/Fonts/Supplemental/Arial.ttf',...paths,'-tile','3x','-geometry','416x312+2+2',dir+'/sheet.jpg'])
}
