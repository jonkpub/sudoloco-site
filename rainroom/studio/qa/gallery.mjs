import {open,address,studio,controlClock} from './browser.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const out=resolve(studio,'target',process.env.GALLERY||'gallery')
mkdirSync(out,{recursive:true})
const b=await open(),errors=[]
try{
 const p=await b.newPage({viewport:{width:1420,height:1150},reducedMotion:'reduce'})
 p.setDefaultTimeout(60000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
 await controlClock(p)
 await p.goto(address)
 await p.waitForFunction(()=>window.take&&window.nextFrame)
 const stock=await p.evaluate(()=>{
   window.now=performance.now()
   window.render=(duration=.033)=>{
     for(let i=0;i<Math.ceil(duration*30);i++)nextFrame(now+=1000/30)
   }
   render()
   window.take.choose('art')
   render(.2)
   const g=walker.root.parent.getObjectByName('Diptych • Ebb and Flow')
   return g.children.filter(v=>v.name==='Screenprint').map(o=>{
     const t=o.material.map
     return [o.userData.edition,t.image.width,t.image.height,t.colorSpace,t.image.src.split('/').at(-1)]
   })
 })
 assert.deepEqual(stock,[[-1,1100,1500,'srgb','left.webp'],[1,1100,1500,'srgb','right.webp']])
 const inspect=async(name,expected)=>{
   const {bytes,pose,label}=await p.evaluate(d=>{
     render(d)
     const bytes=document.querySelector('#viewport>canvas').toDataURL('image/jpeg',.975).split(',')[1]
     return {bytes,pose:[...take.pose],label:document.getElementById('use').textContent}
   },name==='both'?0.05:1.26)
   writeFileSync(resolve(out,name+'.jpg'),Buffer.from(bytes,'base64'))
   assert(pose.every(Number.isFinite))
   if(expected){
     assert(Math.abs(pose[2]-(3.41+1.05*expected))<.001,`off-centre: ${name} ${pose}`)
     assert.match(label,/Step back/)
   }else assert.match(label,/closer/)
   return pose.map(x=>+x.toFixed(3))
 }
 const both=await inspect('both',0)
 async function select(side){
   const result=await p.evaluate(side=>{
     const r=document.querySelector('#viewport>canvas').getBoundingClientRect()
     for(let t=.18;t<.89;t+=.02){
       const x=r.left+t*r.width,y=r.top+.52*r.height
       const hit=window.roomHit(x,y)
       if(hit?.id==='art'&&hit.edition===side)return {x,y}
     }
   },side)
   assert(result,'frame pick failed')
   await p.mouse.click(result.x,result.y)
 }
 await select(-1)
 const left=await inspect('left',-1)
 await p.keyboard.press('ArrowRight')
 const right=await inspect('right',1)
 await p.keyboard.press('e')
 const back=await inspect('back',0)
 assert(Math.hypot(...back.slice(0,3).map((x,i)=>x-both[i]))<.01,'camera did not return')
 await select(1)
 await inspect('picked-right',1)
 await p.keyboard.press('ArrowLeft')
 await inspect('key-left',-1)
 await p.keyboard.press('e')
 await inspect('return',0)
 assert.deepEqual(errors,[])
 console.log('Framed illustrations, two ray picks, both arrows, E and framing passed.',{stock,both,left,right})
}finally{await b.close()}
