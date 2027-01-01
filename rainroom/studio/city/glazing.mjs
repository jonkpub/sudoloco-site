import {city as source} from '../sources.mjs'
// Check native Uint8ClampedArray rounding, edge replication and transparent
// fringes against the original reflection builder on a known pixel field.
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {makeCityMotion} from './adapter.mjs'
import assert from 'node:assert/strict'
const dir=fileURLToPath(new URL('.',import.meta.url))
const src=readFileSync(source+'/reflections.js','utf8')
const ref=new Function('paint',src.slice(src.indexOf('function soft('),src.indexOf('export function glazing'))+';return soft')
const {instance:{exports:M}}=await WebAssembly.instantiate(readFileSync(process.argv[2]||dir+'../dist/city.wasm'))
M.__wasm_call_ctors?.()
const city=makeCityMotion(M)
const row=city.fleet(71).slice()
let seed=8171,bytes=0,blood=0,js=0
for(const [w,h,r] of [[1,1,6],[3,7,9],[83,61,4],[320,352,6],[440,280,5],[512,88,6],[256,256,4]]){
 const data=new Uint8ClampedArray(w*h*4)
 for(let i=0;i<data.length;i++)data[i]=(seed=Math.imul(seed,1664525)+1013904223)>>>24
 const pixels={data:data.slice()}
 const run=ref((x,y,fn)=>fn({getImageData:()=>({data}),putImageData(){}}))
 let t=performance.now()
 run(w,h,()=>{},r)
 js+=performance.now()-t
 t=performance.now()
 city.glazing(pixels,w,h,r)
 blood+=performance.now()-t
 assert.equal(Buffer.compare(Buffer.from(pixels.data.buffer),Buffer.from(data.buffer)),0,`reflection ${w}×${h}`)
 bytes+=data.length
}
assert.deepEqual(row,city.fleet(71),'growing the scratch buffer changed traffic')
console.log(`${bytes} reflection bytes match; reference ${js.toFixed(1)} ms, Blood ${blood.toFixed(1)} ms`)
