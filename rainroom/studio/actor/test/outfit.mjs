import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {open,studio,address,controlClock} from '../../qa/browser.mjs'
const dir=resolve(studio,'target',process.env.FITTING||'fitting')
mkdirSync(dir,{recursive:true})
const browser=await open(),errors=[]
try{
 const page=await browser.newPage({viewport:{width:1400,height:1050},reducedMotion:'no-preference'})
 page.setDefaultTimeout(90000)
 await controlClock(page)
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(address)
 await page.waitForFunction(()=>window.take&&window.nextFrame)
 const pictures=await page.evaluate(()=>{
   const {state}=take
   take.reset(false)
   nextFrame(performance.now())
   const img={}
   function record(name,target,eye,fov=48){
     const [x,y,z]=eye,[tx,ty,tz]=target
     const yaw=Math.atan2(x-tx,z-tz),pitch=Math.atan2(ty-y,Math.hypot(x-tx,z-tz))
     const lens=[x,y,z,pitch,yaw,-1.69,fov]
     roomVisibility(lens,state[0])
     shoot(...lens,4)
     img[name]=document.querySelector('#viewport>canvas').toDataURL('image/jpeg',.94).split(',')[1]
   }
   const x=-1.82,z=4.18,yaw=Math.PI
   let time=18
   function frame(stride,walk){
     state.set([time+=1/60,x,z,yaw,stride,0,1,0,0,0,+walk,0,0,0,0])
     stageActor(state)
     walker.root.updateMatrixWorld(true)
   }
   for(let k=0;k<90;k++)frame(0,false)
   record('full',[x,.18,z],[x-.1,.65,z+3.86],45)
   record('front',[x,.59,z],[x,.74,z+1.72],41)
   record('zip',[x,.49,z],[x-.47,.49,z+1.31],35)
   record('cuff',[x+.39,.19,z+.08],[x+1.24,.38,z+.71],33)
   record('neck',[x,1.02,z+.12],[x+.43,1.42,z+.88],40)
   record('hem',[x,.21,z+.09],[x+.37,-.08,z+1.13],33)
   record('hood',[x,.963,z-.12],[x+.42,1.22,z-1.01],40)
   record('yoke',[x,.93,z-.07],[x-.04,1.03,z-1.27],37)
   record('above',[x,1.023,z],[x+.16,1.814,z+.42],53)
   record('elbow',[x-.366,.47,z+.02],[x-.86,.62,z+.89],39)
   record('jeans',[x,-.37,z],[x-.53,-.27,z-1.75],45)
   record('back',[x,.51,z-.09],[x+.51,.56,z-1.7],46)
   record('seat',[x,.1,z-.07],[x-.97,.09,z-1.34],37)
   record('side',[x,.63,z],[x+1.55,.79,z+.42],45)
   // Inspect the actual mesh cut, not a second render model. Keep the
   // trousers, portrait, hands and shoes throughout the fitting.
   const mesh=walker.mesh,g=mesh.geometry
   const {pattern,color}=g.attributes,idx=g.index,original=color.array.slice()
   const editIndex=hide=>{
     const selected=[]
     for(let i=0;i<idx.count;i+=3){
       if(!hide.has(pattern.getX(idx.array[i]))&&!hide.has(pattern.getX(idx.array[i+1]))&&!hide.has(pattern.getX(idx.array[i+2])))selected.push(idx.array[i],idx.array[i+1],idx.array[i+2])
     }
     g.setIndex(selected)
   }
   function layered(name,hide){
     editIndex(new Set(hide))
     record(name,[x,.64,z],[x-.63,.82,z+1.78],45)
     record(name+'-back',[x,.64,z],[x-.63,1.03,z-1.72],46)
   }
   layered('sweatshirt',[4,7])
   layered('tee',[4,7,3,6,8,9])
   const palette=[[.39,.38,.35],[1,0,1],[0,.6,1],[.98,1,.1],[0,.56,.67],[1,.05,.44],[1,.6,.05],[0,.82,.62],[.19,.09,.36],[1,.75,.01],[.02,.2,.5]]
   g.setIndex(idx)
   for(let i=0;i<pattern.count;i++)color.setXYZ(i,...palette[pattern.getX(i)])
   color.needsUpdate=true
   record('zones-front',[x,.4,z],[x,.49,z+1.98],52)
   record('zones-rear',[x,.4,z],[x-.33,.92,z-1.85],53)
   record('zones-above',[x,1.01,z],[x+.54,1.72,z+.36],57)
   color.array.set(original)
   color.needsUpdate=true
   record('watch',[x+.432,.25,z+.04],[x+1.066,.44,z+.097],23)
   record('shoulder',[x+.31,.96,z+.05],[x+1.21,1.52,z+.47],33)
   for(let k=0;k<94;k++)frame(k/48,true)
   record('stride',[x,.4,z],[x-.93,.6,z+1.78],43)
   for(const t of [1,3.06,4.41,5.88,6.12,6.36,6.5,6.62,6.75]){
     state.set([t,-1.544,7.276-(t-6.50)*1.57,.0949,.765+(t-6.5)*1.12,0,0,0,0,0,1,1,0,0,0])
     stageActor(state)
     const {x,z}=walker.root.position
     record('entry-'+t,[x,.21,z],[x+2.18,.46,z+(t>5?-.49:1.31)],70)
   }
   return img
 })
 for(const [name,data] of Object.entries(pictures))writeFileSync(resolve(dir,`${name}.jpg`),Buffer.from(data,'base64'))
 assert.deepEqual(errors,[])
 console.log('Inspected',dir.split('/').at(-1),Object.keys(pictures).length)
}finally{await browser.close()}
