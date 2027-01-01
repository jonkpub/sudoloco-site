import {wardrobe} from './wardrobe.js'
import {stitching} from './stitching.js'
import * as T from 'three'

const smooth=T.MathUtils.smoothstep
const bell=x=>Math.exp(-x*x)
const tuck=x=>bell(x)-.67*bell((x-1.35)*1.2)
const vec=(...a)=>new T.Vector3(...a)
function tint(mesh,shade){
 const color=new Float32Array(shade.length*3)
 for(let i=0;i<shade.length;i++)color.set([shade[i],shade[i]*.978,shade[i]*.945],3*i)
 mesh.geometry.setAttribute('color',new T.BufferAttribute(color,3))
 for(const m of [mesh.material].flat())m.vertexColors=true
}

// The sleeve is exported with its 21 original pattern rings first, then
// subdivision vertices. Fit both the shell and the drawn seams to this curve.
function sections(rest){
 return Array.from({length:21},(_,i)=>{
  const center=vec()
  for(let j=0;j<32;j++)center.add(vec().fromArray(rest,(i*32+j)*3))
  return center.divideScalar(32)
 })
}
function station(p,curve){
 let best=Infinity,u=0,axis
 for(let j=0;j<curve.length-1;j++){
  const a=curve[j],d=curve[j+1].clone().sub(a)
  const t=T.MathUtils.clamp(p.clone().sub(a).dot(d)/d.lengthSq(),0,1)
  const v=p.clone().sub(a).addScaledVector(d,-t)
  if(v.lengthSq()<best){best=v.lengthSq();u=j+t;axis=v}
 }
 return [u,axis.normalize()]
}
function cutSleeve(part,mesh,curve){
 const {rest,side}=part,dir=side==='L'?1:-1
 const n=rest.length/3,tone=new Float32Array(n)
 const follow=part.weights=new Float32Array(n)
 const elbow=new Float32Array(n),gather=new Float32Array(rest.length)
 for(let j=0;j<n;j++){
  const i=3*j,p=vec().fromArray(rest,i)
  const [u,axis]=station(p,curve)
  const phase=dir*axis.x+.52*axis.z
  const fold=  .006*tuck((u-4.85-.68*phase)/.64)
             +.005*tuck((u-7.4+.62*phase)/.72)
             +.008*tuck((u-10.2-.65*phase)/.84)
             +.007*tuck((u-12.8+.76*axis.y)/.76)
             +.005*tuck((u-15.35-.38*axis.y)/.51)
  const cuff=smooth(u,3,5),bend=bell((u-11)/4)
  const relief=cuff*(fold-.005*bell((u-15)/2)-.002*axis.z*bend)
  const cap=smooth(u,15,19)
  p.z+=.007*cap
  p.x-=dir*.012*smooth(u,13,18)
  p.y+=.009*cap
  p.addScaledVector(axis,relief-.004*cap).toArray(rest,i)
  tone[j]=.94+Math.min(0,fold)*31-.10*bend-.09*(1-cuff)
  follow[j]=1-smooth(u,3.35,13.6)
  elbow[j]=(1-follow[j])*(1-smooth(u,13,18.8))
  axis.multiplyScalar(cuff*(.55*bend+.45*bell((u-6)/3))*Math.sin(u*1.88-phase)).toArray(gather,i)
 }
 if(part.name.startsWith('Sleeve')){mesh.material.color.setHex(0xb5a691);tint(mesh,tone)}
 part.elbow=elbow
 part.gather=gather
}

// The seated trouser seams follow the knee and ankle folds.
function cutBody(mesh){
 const a=mesh.geometry.attributes.position,base=a.array.slice()
 const contour=mesh.children[0]?.geometry.attributes.position
 const ink=contour?.array.slice()
 const tone=new Float32Array(a.count)
 for(let j=0;j<a.count;j++){
  const i=j*3,x=base[i],y=base[i+1],z=base[i+2]
  const side=Math.abs(x)

   const shin=smooth(-y,.27,.4)
   const ankle=tuck((z-.222+.09*x-.14*(y+.43))/.018)
   const knee=tuck((z-.385-.16*x+.24*(y+.43))/.021)
   const relief=shin*(.005*ankle+.006*knee)
   base[i]+=relief*Math.tanh((side-.145)*23)*Math.sign(x)
   base[i+1]+=relief*Math.tanh((y+.43)*25)
  tone[j]=.96+Math.min(0,relief)*15-.09*bell((z-.585)/.055)
  if(ink)for(let k=i;k<i+3;k++)ink[k]+=base[k]-a.array[k]
 }
 if(/^(Canvas • open|Fleece • body|High-top • Cropped trousers)/.test(mesh.name))tint(mesh,tone)
 a.array.set(base);a.needsUpdate=true
 if(ink){contour.array.set(ink);contour.needsUpdate=true}
 mesh.geometry.computeVertexNormals()
}

export function tailor(model,moving){
 const panels=[]
 for(const side of ['L','R']){
  const curve=sections(moving.find(p=>p.name==='Sleeve.'+side).rest)
  for(const part of moving){
   if(part.side!==side||!/^Sleeve|^Drape/.test(part.name))continue
   cutSleeve(part,model.getObjectByName(part.name),curve)
  }
 }
 let coat=false
 for(const mesh of model.children){
  if(mesh.name==='Fleece • body')coat=true
  if(mesh.name.startsWith('High-top'))coat=false
  if(/^(Shoulder • sleeve head|Back sweep)/.test(mesh.name)){mesh.visible=false;continue}
  if(coat){mesh.visible=false;continue}
  if(mesh.name.startsWith('High-top • Cropped')){
   cutBody(mesh)
  }
 }
 panels.push(wardrobe(model))
 const stitch=stitching(model)
 return {stitch,move(hands,t){
  const breath=Math.sin(1.53*t+.18*Math.sin(.74*t))
  for(const h of Object.values(hands)){
   const {wrist:w,lag}=h
   h.pull=(lag.y+.369)*.095
   h.roll=(w.y-lag.y)*.13+.0012*Math.sin(2.9*t)+.002*Math.tanh((lag.y+.369)*18)
   h.dx=.36*(lag.x-Math.sign(lag.x)*.102)
   h.dy=.53*(lag.y+.369)
   h.dz=.2*(lag.z-.819)+.002*breath
  }
  const swing=.002*Math.sin(2.6*t)+.14*(hands.L.pull-hands.R.pull)
  for(const animate of panels)animate(breath,hands.L.pull,hands.R.pull,swing)
 }
}
}
