// The landing and the city share a renderer. Only static paintings can
// be uploaded before the first frame; guest displays own their textures.
import assert from 'node:assert/strict'
import {prepareCity} from '../web/prepare.js'

const painting=(name,id='')=>({name,material:{map:{isCanvasTexture:true,image:{id}}}})
const station=painting('夜猫線 • station')
const arcade=painting('Arcade 8 · OpenCode Browse')
const print=painting('After dark 0')
const live=painting('Market circuit 12','phone')
const target=painting('Arcade 1 · reflection')
target.material.map.isRenderTargetTexture=true
const sky=painting('Static • Skyline 4')
const office=painting('Offices 2')
const beacon=painting('Beacon 4')
const shop=painting('Automatic door 2')
const district=painting('Ward details')
const dome=painting('Typhoon sky')
const props=[station,station,arcade,print,live,target,{},painting('Unrelated'),
  sky,sky,painting('Neon • sign','laptop'),painting('Static • Side table'),
  office,beacon,shop,district,dome,office,painting('Offices 2','phone'),painting('Beacon • plasma')]
const scene={
  traverse:visit=>props.forEach(visit),
  getObjectByName:name=>name==='Rain'?null:name
}
for(const idle of [false,true])for(const inspect of [false,true])for(const stop of ['none','lost','open']){
  const queue=[],calls=[],uniforms=[],progress=[]
  globalThis.window=globalThis
  window.apartmentExterior=false
  globalThis.requestAnimationFrame=callback=>queue.push(callback)
  if(idle)globalThis.requestIdleCallback=callback=>queue.push(callback)
  else delete globalThis.requestIdleCallback
  const renderer={
    info:inspect?{programs:[]}:undefined,
    initTexture:map=>calls.push(map),
    compile(group,camera,lights){
      assert.equal(lights,scene)
      calls.push(group)
      this.info?.programs.push({}, {getUniforms:()=>uniforms.push(group)})
    },
    getContext:()=>({isContextLost:()=>stop==='lost'})
  }
  const camera={}
  const mask=(r,c)=>{
    assert.equal(r,renderer)
    assert.equal(c,camera)
    calls.push('depth')
  }
  const prime=await prepareCity(renderer,scene,camera,n=>progress.push(n),mask)
  const early=[station.material.map,arcade.material.map]
  assert.deepEqual(calls,early)
  assert.deepEqual(progress,[.965,.98])
  assert.equal(queue.length,0)
  prime()
  while(queue.length){
    assert.equal(queue.length,1)
    const prior=calls.length+uniforms.length
    if(stop==='open'&&calls.length>early.length)window.apartmentExterior=true
    queue.shift()()
    assert.equal(calls.length+uniforms.length,prior+(stop==='lost'||window.apartmentExterior?0:1))
  }
  const groups=['Skyline','Night district','SeatAnchor']
  const maps=[print,sky,office,beacon,shop,district,dome].map(mesh=>mesh.material.map)
  const deferred=stop==='none'?[...groups,...maps,'depth']:stop==='open'?['Skyline']:[]
  assert.deepEqual(calls,[...early,...deferred])
  assert.deepEqual(uniforms,inspect&&stop==='none'?groups:[])
}
console.log('Artwork: isolated uploads, depth pass, optional uniforms, skip and context loss passed')
