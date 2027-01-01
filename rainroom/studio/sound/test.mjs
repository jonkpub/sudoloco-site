import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
const mod=new WebAssembly.Module(readFileSync(new URL(process.env.RELEASE?'../dist/sound.wasm':'target/sound.wasm',import.meta.url)))
assert.deepEqual(WebAssembly.Module.imports(mod),[])
for(const rate of [32000,44100,48000,96000,192000]){
 const m=new WebAssembly.Instance(mod).exports
 m.__wasm_call_ctors?.()
 const alloc=n=>m.blood_alloc(n,8)
 const s=alloc(m.room_size()),data=alloc(16*8),left=alloc(4096*4),right=alloc(4096*4)
 const pose=new Float64Array(m.memory.buffer,data,16)
 const l=new Float32Array(m.memory.buffer,left,4096),r=new Float32Array(m.memory.buffer,right,4096)
 assert(!m.room_init(s,NaN))
 assert(m.room_init(s,rate))
 const block=n=>assert(m.room_render(s,left,n,right,n))
 const listen=()=>assert(m.room_listen(s,data,16))
 for(const n of [0,1,64,128,256,4096])block(n)
 assert(l.every(x=>x===0)&&r.every(x=>x===0))
 assert(!m.room_render(s,left,128,right,129))
 pose[0]=NaN
 assert(!m.room_listen(s,data,16))
 pose[0]=10
 function render(seconds,keys=false){
   let l2=0,r2=0,lr=0,mu=0,peak=0,n=0
   let t=performance.now()
   for(let i=0;i<Math.ceil(rate*seconds/128);i++){
     if(keys&&i%19===0)m.room_key(s,(i%4-2)/3,1)
     block(128)
     for(let k=0;k<128;k++){
       if(i*128<rate*.4)continue
       n++
       mu+=l[k]+r[k]
       l2+=l[k]**2;r2+=r[k]**2;lr+=l[k]*r[k]
       peak=Math.max(peak,Math.abs(l[k]),Math.abs(r[k]))
     }
   }
   const elapsed=performance.now()-t
   assert(peak<.81&&peak>.01&&Math.abs(mu/n)<.002)
   return {rms:Math.sqrt((l2+r2)/(n*2)),ratio:r2/l2,corr:lr/Math.sqrt(l2*r2),peak,elapsed}
 }
 pose[6]=8.38
 listen()
 const desk=render(1.35)
 pose[6]=-1.73
 listen()
 const glass=render(1.35)
 pose[6]=8.30
 pose[5]=.54
 pose[8]=1
 listen()
 const basin=render(1.35)
 pose[7]=Math.PI
 listen()
 const reverse=render(1.35)
 const keys=render(1.35,true)
 assert(glass.rms>desk.rms*1.95&&glass.rms<.061)
 assert(desk.rms>.004&&desk.rms<.033&&Math.abs(desk.corr)<.8)
 assert(basin.ratio>2&&reverse.ratio<.5)
 assert(keys.peak>desk.peak*1.3)
 assert.equal(l.buffer,m.memory.buffer)
 console.log(rate,'Hz, RMS desk/window/sink, peak mixed, stereo rotation, ms/wall second incl. checks',
   [desk.rms,glass.rms,basin.rms,keys.peak,basin.ratio,reverse.ratio,keys.elapsed/1.35].map(n=>+n.toFixed(5)))
}
