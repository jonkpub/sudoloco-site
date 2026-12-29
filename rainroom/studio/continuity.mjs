import {open,address,controlClock} from './qa/browser.mjs'
// Seek the actual renderer at fixed intervals and keep an annotated contact
// sheet. The only replaced browser API is the studio RAF scheduling call.
import {execFileSync} from 'node:child_process'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await open()
const root='target/continuity'
mkdirSync(root,{recursive:true})
const shots=[],failures=[]
try{
 const p=await browser.newPage({viewport:{width:1360,height:1050},reducedMotion:'no-preference'})
 p.setDefaultTimeout(90000)
 p.on('pageerror',e=>failures.push(e.message))
 await controlClock(p)
 await p.goto(address)
 await p.waitForFunction(()=>window.take&&window.nextFrame)
 await p.evaluate(()=>{
   window.now=performance.now()
   window.step=()=>{
     window.nextFrame(now+=100)
     const {c,j,state,pose}=take
     return {mode:c.room_mode(j),state:[...state],pose:[...pose]}
   }
 })
 const reports=[]
 for(const [id,goal] of [['entry',1],['phone',2],['couch',5],['window',3],['book',9],['return',1]]){
   if(id!=='entry')await p.evaluate(id=>take.choose(id==='return'?'laptop':id),id)
   const data=[]
   for(let n=0;n<240;n++){
     const f=await p.evaluate(()=>step())
     const v=f.state
     data.push(f)
     const final=f.mode===goal
     const transition=[5,6,7,8,9,14].some(i=>v[i]>.001&&v[i]<.999)
     if(final||n%(transition?3:9)===0){
       const path=root+'/'+id+'-'+String(n).padStart(3,'0')+'.jpg'
       const bytes=await p.evaluate(()=>document.querySelector('#viewport>canvas').toDataURL('image/jpeg',.88))
       writeFileSync(path,Buffer.from(bytes.split(',')[1],'base64'))
       shots.push(path)
     }
     if(final)break
   }
   assert.equal(data.at(-1).mode,goal,id)
   const maxStep=Math.max(...data.slice(1).map((f,i)=>Math.hypot(...f.pose.slice(0,3).map((v,k)=>v-data[i].pose[k]))))
   console.log(id,data.length,'frames, max 100 ms step',maxStep.toFixed(3))
   reports.push({id,data})
 }
 writeFileSync(root+'/poses.json',JSON.stringify(reports))
 assert.deepEqual(failures,[])
}finally{
 await browser.close()
 for(let i=0;i<shots.length;i+=24){
   execFileSync('magick',['montage','-font','/System/Library/Fonts/Supplemental/Arial.ttf','-pointsize','13','-label','%t',...shots.slice(i,i+24),'-tile','4x','-geometry','342x256+2+3',root+'/sheet-'+(i/24)+'.jpg'])
 }
 console.log(shots.length,'images')
}