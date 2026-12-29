import {district} from '../sources.mjs'
// Pixel parity with the source artist's loops on synthetic strips. This
// covers the actual dimensions, edges, ties and the subsequent scene seed.
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {studio} from '../qa/browser.mjs'
import {makeCityMotion} from './adapter.mjs'
const read=name=>readFileSync(resolve(district,name+'.js'),'utf8')
const block=(source,anchor,end)=>{
  const a=source.indexOf(anchor),b=source.indexOf(end,a+anchor.length)
  assert(a>=0&&b>a,anchor)
  return source.slice(a,b)
}
const grain=new Function('data','rnd',block(read('city'),'for(let i=0;i<data.data.length;i+=4){let n=rnd()', 'q.putImageData(data,0,0)'))
const plate=new Function('p','mask','w','x','y','face','blue','clamp',
  block(read('giant'),'for(let i=0;i<p.length;i+=4){','  c.putImageData(im,0,0)'))
const {instance:{exports:M}}=await WebAssembly.instantiate(readFileSync(resolve(studio,process.argv[2]||'dist/city.wasm')))
M.__wasm_call_ctors?.()
const motion=makeCityMotion(M)
const fleet=motion.fleet(45).slice()
let initial=0x22ab9
function sample(n){
  const data=new Uint8ClampedArray(n)
  for(let i=0;i<n;i++)data[i]=(initial=Math.imul(initial,1664525)+1013904223)>>>24
  return data
}
let checked=0,reference=0,wasm=0
function equalPixels(data,ref){
  assert.equal(Buffer.compare(Buffer.from(ref.buffer),Buffer.from(data.buffer)),0,'Channel mismatch')
  checked+=data.length
}
for(const n of [7,440*280,2048*1024]){
  const ref=sample(n*4),data=ref.slice()
  let seed=9827411
  const start=performance.now()
  grain({data:ref},()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296))
  const middle=performance.now()
  const end=motion.grain({data},9827411)
  reference+=middle-start;wasm+=performance.now()-middle
  assert.equal(end,seed)
  equalPixels(data,ref)
}
for(const [x,y,w,h,mode] of [[218,480,610,630,0],[360,165,326,420,1],[360,165,326,420,2]]){
  const ref=sample(w*h*4),mask=sample(w*h*4),data=ref.slice()
  const start=performance.now()
  plate(ref,mask,w,x,y,mode!==0,mode===2,x=>Math.min(1,Math.max(0,x)))
  const middle=performance.now()
  motion.plate({data},mask,x,y,w,mode)
  reference+=middle-start;wasm+=performance.now()-middle
  equalPixels(data,ref)
}
assert.deepEqual(fleet,motion.fleet(45))
assert.throws(()=>motion.grain({data:sample(7)},0),/texel/)
assert.throws(()=>motion.plate({data:sample(40)},sample(40),3,4,3,1),/Malformed/)
console.log(`${checked} channel bytes, final sky seed and fleet match. Source ${reference.toFixed(2)} ms, Blood ${wasm.toFixed(2)} ms`)
