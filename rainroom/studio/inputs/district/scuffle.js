import {T,flat,group,paint,panel,rod,top,ink} from './kit.js'
import {streetActor} from './streetcast.js'
import cast from './art/streetcast.json' with {type:'json'}

const V=(...a)=>new T.Vector3(...a)
const smooth=T.MathUtils.smoothstep

// Street-Motion's two weights per vertex, applied to the shoulders and elbows
// in a second pass. Keep the original faces, clothing, wrist grips and gait.
function arm(actor,id,side){
 const source=actor.mesh.geometry.attributes.position.array.slice()
 const weights=Uint8Array.from(atob(cast[id].weight),c=>c.charCodeAt(0))
 const upper=side<0?6:10
 const indices=[]
 for(let j=0;j<weights.length;j+=3){
  const a=weights[j]-upper,b=weights[j+1]-upper
  if((a>=0&&a<=2)||(b>=0&&b<=2))indices.push(j)
 }
 const shoulder=id===11?V(0,.667,.117*side):V(0,.611,.094*side)
 const elbow=id===11?V(-.042,.548,.149*side):side>0?V(0,.510,.147):V(-.033,.502,-.120)
 const grip=side>0?actor.hand.clone():id===11?V(.011,.378,-.156):V(.01,.348,-.125)
 const upperDir=elbow.clone().sub(shoulder),lowerDir=grip.clone().sub(elbow)
 const a=upperDir.length(),b=lowerDir.length()
 upperDir.normalize();lowerDir.normalize()
 const p=V(),q=V(),U=new T.Quaternion(),L=new T.Quaternion()
 return (pivot,target)=>{
  const dir=target.clone().sub(pivot)
  const d=T.MathUtils.clamp(dir.length(),Math.abs(a-b)+.01,a+b-.001)
  dir.normalize()
  const bend=V(-.45,-1,.55*side)
  bend.addScaledVector(dir,-bend.dot(dir)).normalize()
  const along=(a*a-b*b+d*d)/(2*d)
  const joint=pivot.clone().addScaledVector(dir,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)))
  const end=pivot.clone().addScaledVector(dir,d)
  U.setFromUnitVectors(upperDir,joint.clone().sub(pivot).normalize())
  L.setFromUnitVectors(lowerDir,end.clone().sub(joint).normalize())
  const out=actor.mesh.geometry.attributes.position.array
  function transform(v,j,k){
   if(k<upper||k>upper+2)return v.fromArray(out,j)
   if(k===upper)return v.fromArray(source,j).sub(shoulder).applyQuaternion(U).add(pivot)
   return v.fromArray(source,j).sub(elbow).applyQuaternion(L).add(joint)
  }
  for(const j of indices){
   transform(p,j,weights[j])
   if(weights[j+2]<255)p.lerp(transform(q,j,weights[j+1]),1-weights[j+2]/255)
   p.toArray(out,j)
  }
  return end
 }
}

function player(stage,id,dir){
 const actor=streetActor(stage,id,'Back room '+id)
 const arms=[arm(actor,id,-1),arm(actor,id,1)]
 actor.root.rotation.y=dir===1?0:Math.PI
 const shade=top(actor.root,0,.009,0,.57,.42,paint(64,64,(q,w,h)=>{
  const g=q.createRadialGradient(32,32,3,32,32,32)
  g.addColorStop(0,'#00000dcc');g.addColorStop(1,'#00000d00')
  q.fillStyle=g;q.fillRect(0,0,w,h)
 },true),'Alley shoes '+id)
 shade.material.opacity=.87
 const attr=actor.mesh.geometry.attributes.position
 const rgb=actor.mesh.geometry.attributes.color
 // Warm edge from the overhead service lamp against cooler alley shadows.
 for(let i=0;i<rgb.count;i++){
  const rim=smooth(attr.getY(i),.36,.77)*(.5+dir*3*attr.getZ(i))
  rgb.setXYZ(i,rgb.getX(i)+.14*rim,rgb.getY(i)+.022*rim,rgb.getZ(i)+.013)
 }
 const y=id===11?.667:.611,z=id===11?.117:.094
 function pose(t,x,lean,duck,sidestep,left,right){
  actor.root.position.set(x,0,sidestep)
  actor.pose(.31*t+dir*.1,'idle')
  const pos=attr.array
  const dx=lean+.007*Math.sin(t*4+dir)
  // Bend above the hips, leaving the soles planted during a duck.
  for(let j=0;j<pos.length;j+=3){
   const h=pos[j+1]
   pos[j]+=dx*smooth(h,.29,.776)
   pos[j+1]-=duck*smooth(h,.09,.5)
  }
  return [left,right].map((target,i)=>{
   const pivot=V(dx*smooth(y,.29,.776),y-duck,(2*i-1)*z)
   const local=V((target[0]-x)*dir,target[1],(target[2]-sidestep)*dir)
   const hand=arms[i](pivot,local)
   return V(x+hand.x*dir,hand.y,sidestep+hand.z*dir)
  })
 }
 return {root:actor.root,pose}
}

function parcel(stage){
 const bag=group(stage,'Alley • paper bag')
 flat(bag,0,-.108,0,.159,.14,.072,ink)
 flat(bag,0,-.108,0,.151,.131,.078,0xb07f4c)
 flat(bag,0,-.051,0,.165,.016,.079,0x704434)
 for(const side of [-1,1])rod(bag,[.015*side,0,0],[.049*side,-.045,0],.006,ink)
 flat(bag,0,0,0,.038,.012,.011,ink)
 panel(bag,0,-.11,.04,.087,.082,paint(96,96,q=>{
  q.fillStyle='#843429';q.beginPath();q.arc(48,48,46,0,7);q.fill()
  q.font='900 66px sans-serif';q.textAlign='center';q.fillStyle='#f3c380';q.fillText('¥',48,72)
 },true))
 return bag
}

export function scuffle(road,live,pulse){
 const stage=group(road,'Back room • exchange',6.54,.114,-11.14)
 stage.rotation.y=-.48
 const seller=player(stage,11,1),buyer=player(stage,13,-1)
 const bag=parcel(stage)
 const hands=[V(),V()]
 live(seller.root,t=>{
  // Start every loop in the same stance. Stagger the feint, counter and
  // release deterministically so scrubbing never depends on previous frames.
  const round=Math.floor(t/12),u=t-12*round
  const delay=.34*Math.sin(round*2.3)
  const step=(a,b)=>smooth(u,a,b)
  const beat=(a,b,c)=>step(a,b)-step(b,c)
  const meet=step(.41,1.59)-step(2.17,2.91)
  const close=step(.24,1.32)-step(2.55,3.3)
  const snatch=beat(2.32,2.69,3.12)
  const guard=step(2.31,3.15)-step(7.12,7.95)
  const punch=beat(3.49+delay,3.76+delay,4.13+delay)
  const dodge=beat(3.57+delay,3.85+delay,4.42+delay)
  const counter=beat(4.8,5.04,5.54)
  const slip=beat(4.91,5.21,5.8)
  const jab=beat(6.03-delay,6.24-delay,6.58-delay)
  const recoil=beat(6.2-delay,6.49-delay,7.33-delay)
  const toss=beat(8,8.68,9.4)
  const grab=beat(8.58,9.17,10.11)
  const approach=step(3.07,3.52)-step(6.38,7.36)
  const x=-.302+.083*close+.095*approach-.043*slip+.08*grab+.03*beat(2.52,2.69,2.77)-.045*beat(2.69,2.98,3.18)
  const b=.298-.078*close-.098*approach+.067*recoil-.072*toss-.058*snatch-.033*jab
  const left=seller.pose(t,x,.068*punch+.039*jab-.087*snatch-.056*slip,.115*slip+.048*guard,-.035*slip,
   [x+.048+.11*guard+.13*jab,.395+.18*guard+.053*jab,-.14+.1*jab],
   [(x+.064+.083*guard+.155*punch)*(1-meet)+.055*grab,.382+.127*meet+.213*guard+.043*punch+.19*grab,.134-.032*meet-.13*punch])
  const right=buyer.pose(t,b,.055*counter+.039*snatch-.088*recoil,.15*dodge+.05*guard,.06*dodge,
   [(b-.051)*(1-meet)-.065*toss,.363+.146*meet+.236*toss,.145-.043*meet+.037*guard],
   [b-.039-.105*guard-.19*snatch-.162*counter,.373+.215*guard+.15*snatch+.064*counter,-.126+.114*snatch+.081*counter])
  hands[0].copy(left[1]);hands[1].copy(right[0])
  const flight=T.MathUtils.clamp((u-8.68)/.49,0,1)
  bag.position.lerpVectors(hands[0],hands[1],step(1.64,2.12)-flight)
  if(flight>0&&flight<1)bag.position.set(.11-.213*flight,.599-.027*flight,.145-.011*flight)
  bag.position.y+=.61*flight*(1-flight)
  bag.rotation.z=.15*Math.sin(t*4.6)+.47*snatch-.4*toss+.41*grab
 })
 // The coordinated pose is evaluated once. Include both dependent transforms
 // in the exported tracks as well as the driver.
 live(buyer.root,()=>{})
 live(bag,()=>{})
}
