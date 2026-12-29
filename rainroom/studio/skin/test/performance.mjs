// Alternate matched runs to account for load and JIT warm-up. Use the same
// vertex data, trajectories, durations and zero-copy host for each build.
import assert from 'node:assert/strict'
import {basename} from 'node:path'
import {hands} from './hands.mjs'
const names=process.argv.slice(2)
if(!names.length)names.push('dist/skin.wasm')
const rigs=[]
for(const binary of names){
 const r=await hands({binary,profile:true})
 const first=()=>r.measured.surface_vectors.length
 assert(first()>0)
 const samples={}
 const begin=()=>{
    for(const times of Object.values(r.measured))times.length=0
    return performance.now()
 }
 const end=(label,t,n,record)=>{
    const time=performance.now()-t
    if(!record)return
    const append=(key,dt)=>{
       const bucket=samples[label]??={}
       ;(bucket[key]??=[]).push(dt/n)
    }
    append('frame',time)
    for(const [key,list] of Object.entries(r.measured)){
       if(list.length)append(key,list.reduce((s,x)=>s+x,0))
    }
 }
 const cycle=record=>{
    let t=begin()
    for(let i=0;i<16;i++)r.step(1/60,1-(i+1)/16)
    for(let i=1;i<=16;i++)r.step(1/60,i/16)
    end('pickup',t,32,record)
    for(const [label,x,y,n] of [['thumb',.69,.69,28],['index',.31,.31,46]]){
       assert(r.touch(1,x,y))
       t=begin()
       let writes=0
       for(let i=0;i<n;i++){
         if(i===4)r.touch(3,x,y)
         if(r.step(1/60))writes++
       }
       assert.equal(writes,n-3,'only the three settled dwell frames can skip rendering')
       end(label,t,writes,record)
       let count=0
       while(r.step(1/60))assert(++count<30)
       assert.deepEqual(r.dst,r.held)
    }
    t=begin()
    for(let i=0;i<600;i++)assert.equal(r.step(),0)
    end('idle',t,600,record)
 }
 rigs.push({name:basename(binary),r,cycle,samples})
}
const runs=Number(process.env.RUNS||5)
for(let i=0;i<runs+2;i++){
 for(const rig of i%2?rigs.slice().reverse():rigs)rig.cycle(i>=2)
}
function median(arr){return arr.slice().sort((a,b)=>a-b)[Math.floor(arr.length/2)]}
console.log('Median milliseconds per frame,',runs,'warm cycles at 60 Hz')
for(const rig of rigs){
 for(const [label,metrics] of Object.entries(rig.samples)){
   let line=''
   for(const [k,s] of Object.entries(metrics)){
      const m=median(s)
      if(m>.005||k==='frame')line+=' '+k+'='+m.toFixed(k==='frame'&&label==='idle'?5:3)
   }
   console.log(rig.name,label,line)
 }
}
