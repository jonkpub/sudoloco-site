import {open,controlClock,studio,address} from './browser.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const out=resolve(studio,'target',process.env.ALBUM||'album')
mkdirSync(out,{recursive:true})
const b=await open()
try{
 const p=await b.newPage({viewport:{width:1360,height:875},reducedMotion:'no-preference'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.setDefaultTimeout(45000)
 await controlClock(p)
 await p.goto(address)
 await p.waitForFunction(()=>window.take&&window.nextFrame)
 await p.evaluate(()=>{
   const t=window.take
   window.now=performance.now()
   window.jump=(id,frames=2)=>{
     if(id){t.choose(id);t.c.settle(t.j)}
     for(let i=0;i<frames;i++)nextFrame(now+=1000/30)
   }
   const orig=tickObjects
   window.tickObjects=dt=>window.propsFrame=orig(dt)
   t.reset(true);nextFrame(now);jump('book')
 })
 const advance=frames=>p.evaluate(n=>jump(null,n),frames)
 const stock=()=>p.evaluate(()=>walker.root.parent.getObjectByName('Diptych • Ebb and Flow').children.filter(o=>o.name==='Screenprint').map(o=>o.material.map.image.src.split('/').pop()))
 async function shot(name){
   const {pixels,state,title,mesh}=await p.evaluate(()=>{
     jump(null,1)
     const get=n=>walker.root.parent.getObjectByName(n)
     const mesh=['Frontispiece','Night shift','Turning • recto','Turning • verso'].map(n=>{
       const m=get(n);return [m.visible,m.material?.map?.image?.src.split('/').pop()]
     })
     return {pixels:document.querySelector('#viewport>canvas').toDataURL('image/jpeg',.95).split(',')[1],
       state:[...propsFrame].slice(38),title:document.querySelector('#title').textContent,mesh}
   })
   writeFileSync(resolve(out,name+'.jpg'),Buffer.from(pixels,'base64'))
   return {state,title,mesh}
 }
 async function clickPage(side=0){
   const hit=await p.evaluate(side=>{
     const r=document.querySelector('#viewport>canvas').getBoundingClientRect()
     for(let i=0;i<28;i++){
       const x=r.x+r.width*(.5+(side||1)*(.13+i*.009)),y=r.y+r.height*.51
       const h=window.roomHit(x,y)
       if(h?.id==='book'&&(!side||h.edition===side))return {x,y}
     }
     for(let y=r.top+15;y<r.bottom;y+=15)for(let x=r.left+15;x<r.right;x+=15){
       const h=window.roomHit(x,y)
       if(h?.id==='book'&&(!side||h.edition===side))return {x,y}
     }
   },side)
   assert(hit,'Page is not reachable from the lens')
   await p.mouse.click(hit.x,hit.y)
 }
 await shot('cover')
 await clickPage()
 await advance(32)
 assert.match((await shot('guide')).title,/Night shift/)
 await clickPage(1)
 await advance(5)
 await shot('rising')
 await advance(4)
 const mid=await shot('spine')
 assert.equal(mid.state[3],1)
 assert(mid.mesh[2][0]&&mid.mesh[3][0])
 await advance(32)
 const pair1=await shot('first')
 assert.match(pair1.title,/Hold the Line.*Hanging Moons/)
 assert.equal(pair1.mesh[0][1],'spread-1.webp')
 await p.keyboard.press('ArrowRight')
 await advance(42)
 const pair2=await shot('second')
 assert.match(pair2.title,/Stitch.*Teacup/)
 assert.deepEqual(await stock(),['stitch.webp','kettle.webp'])
 await p.mouse.move(890,422)
 await p.mouse.down()
 await p.mouse.move(594,448,{steps:7})
 await p.mouse.up()
 await advance(42)
 const pair3=await shot('third')
 assert.match(pair3.title,/Laundry.*First Ferry/)
 assert.deepEqual(await stock(),['laundry.webp','ferry.webp'])
 await clickPage(-1)
 await advance(42)
 assert.match((await shot('back')).title,/Stitch/)
 await p.keyboard.press('Escape')
 await advance(36)
 assert.equal(await p.evaluate(()=>propsFrame[13]),0)
 await p.evaluate(()=>jump('art'))
 assert.deepEqual(await stock(),['stitch.webp','kettle.webp'])
 await shot('wall')
 await p.keyboard.press('e')
 await advance(36)
 const seen=[]
 for(let i=0;i<6;i++){
   const {state,title}=await shot('print-'+i)
   seen.push(title)
   assert.equal(state[1],i%2?1:-1)
   assert.equal(state[0],(1+Math.floor(i/2))%3)
   await p.keyboard.press('ArrowRight')
   await advance(36)
 }
 assert.equal(new Set(seen).size,6)
 await p.keyboard.press('ArrowLeft')
 await advance(36)
 assert.match((await shot('cycle')).title,/Hanging Moons/)
 assert.deepEqual(errors,[])
 console.log('Cover, spread picks, page curl, arrow, swipe, previous, wall pair and six framed prints passed:',seen.join(' · '))
}finally{await b.close()}
