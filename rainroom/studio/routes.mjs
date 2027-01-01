import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const c=new WebAssembly.Instance(new WebAssembly.Module(readFileSync('dist/camera.wasm'))).exports
const j=c.blood_alloc(c.journey_size(),8),s=c.blood_alloc(c.camera_state_size(),8)
const state=new Float64Array(c.memory.buffer,j,6)
c.camera_init(s)
let seed=52
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const samples=[],failed=[]
let frames=0,minLens=100
import {obstacles as blocks} from './floor.mjs'
const eps=1e-6
function inspect(){
  const [,x,z]=state
  assert(!blocks.some(([l,r,t,b])=>x>l+eps&&x<r-eps&&z>t+eps&&z<b-eps),`through furniture ${x} ${z}`)
  if(c.value(j,5)||c.value(j,7)||c.value(j,9)||c.value(j,14))return
  c.compose(s,j,x,z)
  const a=c.camera_get(s,0),h=c.camera_get(s,1),b=c.camera_get(s,2)
  const clearance=Math.hypot(a-x,Math.max(0,h-1.68),b-z)
  minLens=Math.min(minLens,clearance)
  if(clearance<.5||h>3.3||h<.62||a< -6.29||a>6.29||b< -2.1||b>8.72||a>.12&&b>7.77)
    if(samples.length<5)samples.push({x,z,lens:[a,h,b],clearance})
  frames++
}
for(let loop=0;loop<480;loop++){
  c.begin(j,true)
  for(let step=0;step<4;step++){
    const start=[state[1],state[2]]
    c.destination(j,0,rnd()*12.08-6.04,rnd()*10.28-1.80)
    c.look(j,(rnd()-.5)*1600,(rnd()-.5)*500)
    for(let i=0;i<270;i++){
      c.advance(j,.073,0,0)
      inspect()
      if(Math.hypot(state[1]-state[4],state[2]-state[5])<.001)break
    }
    if(Math.hypot(state[1]-state[4],state[2]-state[5])>.001)failed.push({start,state:[...state]})
  }
}
console.log('Routes',1920,'walking frames',frames,'minimum lens clearance',minLens,'clipping samples',samples,'failed routes',failed.length,failed.slice(0,4))
assert.equal(failed.length,0)
assert.equal(samples.length,0)