import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as T from 'three'
import {fitMount,seatBracelet,shapeThumb,thumbFold,armSkin,sleeveCurve} from './anatomy.js'
const dir='rowan/runtime/'
const read=file=>fs.readFileSync(dir+file)
const rig=read('rig.bin'),motion=read('motion.bin')
const delta=new Int16Array(motion.buffer,motion.byteOffset,motion.length/2)
const mounts=JSON.parse(read('wrist.json'))
let offset=rig.byteOffset,stride=0,hand,start,folds=0
const armParts={}
for(const [name,key,n,nt,animated] of JSON.parse(read('rig.json'))){
 const rest=new Float32Array(rig.buffer,offset,n*3);offset+=12*n
 const idx=new Uint32Array(rig.buffer,offset,nt*3);offset+=12*nt
 if(/^(Sleeve|Drape)/.test(name))armParts[name]=rest
 if(name.startsWith('Hand • skin')){
  shapeThumb(rest)
  if(name.endsWith('.L')){
   hand=rest;start=stride
   seatBracelet(rest,mounts[0])
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(new T.BufferAttribute(idx,1))
  geo.setAttribute('position',new T.BufferAttribute(rest,3))
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}))
  thumbFold(mesh,name.slice(-1))()
  assert.ok(mesh.children[0].geometry.attributes.position.array.every(Number.isFinite))
  folds++
 }
 if(animated)stride+=3*n
}
assert.equal(folds,2)
const p=new T.Vector3()
const gaps=mounts.map((mount,f)=>{
 const inv=fitMount(mount).invert(),k=start+stride*f
 let high=-Infinity
 for(let i=0;i<hand.length;i+=3){
  p.fromArray(hand,i)
  for(let j=0;j<3;j++)p.setComponent(j,p.getComponent(j)+delta[k+i+j]*.00001)
  p.applyMatrix4(inv).multiplyScalar(1000)
  if(Math.abs(p.x)<15&&Math.abs(p.z)<21)high=Math.max(high,p.y)
 }
 return 20.57-high
})
console.log({poses:gaps.length,minGap:Math.min(...gaps),maxGap:Math.max(...gaps)})
// The fitted caseback should graze the wrist within a millimetre.
assert.equal(gaps.length,72)
assert.ok(gaps.every(gap=>gap>=0&&gap<1))

// If the Blood-built table exists, every sleeve and drape weight must match
// the standalone Three.js skin bit for bit.
const weightsFile='studio/rig/target/weights.json'
if(fs.existsSync(weightsFile)){
 const compiled=JSON.parse(fs.readFileSync(weightsFile,'utf8'))
 const curves={L:sleeveCurve(armParts['Sleeve.L']),R:sleeveCurve(armParts['Sleeve.R'])}
 let exact=0,total=0,checked=0
 for(const [name,rest] of Object.entries(armParts)){
  const side=name.startsWith('Sleeve.')?name.slice(-1):(rest[0]>0?'L':'R')
  const ref=armSkin(rest,curves[side]),got=compiled.parts[name]
  assert.ok(got,'missing compiled skin '+name)
  const w=new Float32Array(got.weights),l=new Float32Array(got.lag)
  assert.equal(w.length,ref.weights.length)
  assert.equal(l.length,ref.lag.length)
  for(let i=0;i<w.length;i++){
   assert.ok(Object.is(w[i],ref.weights[i]),name+' weight '+i)
   assert.ok(Object.is(l[i],ref.lag[i]),name+' lag '+i)
   if(Object.is(w[i],ref.weights[i])&&Object.is(l[i],ref.lag[i]))exact++
   total++
  }
  checked++
 }
 assert.equal(checked,16)
 console.log({weights:'bit-exact',parts:checked,vertices:total,exact})
}
