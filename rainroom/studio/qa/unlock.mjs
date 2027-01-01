// Follow a real pull through the phone mesh. The wallpaper stays stationary,
// including when a pull is too short, reverses, or loses pointer capture.
import {address,open,glass,mode,session,controlClock,studio} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const folder=resolve(studio,'target',process.env.TAKE||'unlock')
mkdirSync(folder,{recursive:true})
const b=await open()
try{
 const errors=[]
 const p=await b.newPage({viewport:{width:1390,height:975},reducedMotion:'reduce'})
 p.setDefaultTimeout(50000)
 p.on('pageerror',e=>errors.push(e.message))
 await controlClock(p)
 await p.goto(address+'#phone',{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.nextFrame&&window.take&&document.querySelector('#viewport').dataset.session==='9')
 await p.evaluate(()=>{
    window.simTime=performance.now()
    performance.now=()=>window.simTime
    nextFrame(simTime)
    window.innerScreen=document.querySelector('#phone canvas')
    window.shown=document.querySelector('#viewport')
    // Sample composited pixels, including the browser's rasterised text and
    // image layers. The centre band contains only the fixed illustration.
    const seen=new Map()
    window.record=name=>{
      const ctx=innerScreen.getContext('2d')
      const {data,width,height}=ctx.getImageData(0,0,innerScreen.width,innerScreen.height)
      const previous=seen.get('last')||data,base=seen.get('rest')||data
      let full=0,paper=0,diff=0
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const i=(y*width+x)*4
        for(let k=i;k<i+3;k++){
          full+=Math.abs(data[k]-previous[k])
          const v=Math.abs(data[k]-base[k])
          diff+=v
          if(y>=305&&y<416&&x>=25&&x<362)paper=Math.max(paper,v)
        }
      }
      if(name==='rest')seen.set(name,data)
      seen.set('last',data)
      return {name,previous:full/(width*height*3),rest:diff/(width*height*3),paper,
         png:innerScreen.toDataURL('image/png').split(',')[1]}
    }
    window.sample=()=>{
      const {height,width}=innerScreen,ctx=innerScreen.getContext('2d',{willReadFrequently:true})
      const data=ctx.getImageData(0,0,width,height).data
      // The lower band became black when the whole phone moved up.
      let total=0,dark=0
      for(let y=height*.70|0;y<height*.98;y+=4)for(let x=width*.08|0;x<width*.92;x+=4){
        let i=(y*width+x)*4
        total++
        if(data[i]+data[i+1]+data[i+2]<66)dark++
      }
      return {page:Number(shown.dataset.page),dark:dark/total}
    }
 })
 await mode(p,'phone');await session(p,9)
 const step=(ms=25)=>p.evaluate(async ms=>{
   nextFrame(window.simTime+=ms)
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   return sample()
 },ms)
 const records=[]
 const snap=async name=>{
   const {png,...stats}=await p.evaluate(n=>record(n),name)
   records.push(stats)
   writeFileSync(resolve(folder,name+'.png'),Buffer.from(png,'base64'))
   return stats
 }
 const point=y=>glass(p,'phone',.54,y/827)
 const move=async y=>p.mouse.move(...await point(y))
 const start=async()=>{await move(705);await p.mouse.down();await step()}
 const pause=async n=>{for(let i=0;i<n;i++)await step()}
 await step(500)
 await p.emulateMedia({reducedMotion:'no-preference'})
 await pause(3)
 await snap('rest')
 await start();await move(676)
 assert.equal((await step()).page,0)
 await snap('short')
 await p.mouse.up()
 await step(63);await snap('return')
 // Re-grab a partially returned clock before the snap-back has finished.
 await move(670);await p.mouse.down();await step(0)
 const grabbed=await snap('regrab')
 assert(grabbed.previous<.4,'re-grab jumped back to the stationary clock')
 await move(647);await step()
 await p.mouse.up();await step(0)
 await step(350)
 const settled=await snap('settled')
 assert(settled.rest<.6,'a released short swipe did not return to Lock')
 assert.equal((await step(330)).page,0)
 await start();await move(519);await step();await snap('caught')
 await p.mouse.move(15,20)
 await p.mouse.up()
 await step()
 assert.equal((await step(370)).page,0)
 await start()
 const values=[]
 for(const y of [683,635,568,528,499,446,475,549,602,660,683]){
   await move(y)
   const seen=await step(38)
   values.push(seen.dark)
   assert.equal(seen.page,0)
   assert(seen.dark<.06,'Black glass under moving clock at '+y)
   await snap('at-'+y)
 }
 await p.mouse.up()
 assert.equal((await step(360)).page,0)
 await start();await move(540);await step(50)
 await snap('before')
 await p.mouse.up()
 await step(0);await snap('after')
 for(const n of [25,50,100,200]){
   const seen=await step(n)
   assert.equal(seen.page,1)
   await snap('open-'+n)
 }
 await p.keyboard.press('Escape');await step(480)
 await p.emulateMedia({reducedMotion:'reduce'})
 await start();await move(438);await step(55);await snap('reduced')
 await p.mouse.up()
 assert.equal((await step()).page,1)
 const lookup=name=>records.find(row=>row.name===name)
 const paper=Math.max(...records.map(row=>row.paper))
 assert(paper<=24,'wallpaper shifted under Lock or Home: '+paper)
 assert(lookup('at-446').rest>24,'home icons missing on a deep pull')
 assert(lookup('at-660').rest<8,'pull failed to reverse')
 assert(lookup('before').rest>6&&lookup('before').rest<20,'missing partial reveal')
 assert(lookup('after').previous<.4,'jump at committed release')
 assert(lookup('open-25').previous>1&&lookup('open-25').previous<15,'opening frame')
 assert(lookup('open-200').rest>27&&lookup('open-200').previous<3,'Home did not settle')
 assert(lookup('reduced').rest<.6,'Home leaked under reduced motion')
 writeFileSync(resolve(folder,'pixels.json'),JSON.stringify(records,null,2))
 console.log('Peak wallpaper channel change',paper,'release mean delta',lookup('after').previous,'re-grab mean delta',grabbed.previous)
 assert.deepEqual(errors,[])
 console.log('Lock pull, short pull, cancellation, reversal, Home and reduced motion; peak dark fraction',Math.max(...values))
}finally{await b.close()}
