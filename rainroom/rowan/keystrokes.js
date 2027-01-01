import {T} from '../kit.js'
import {controls} from '../deliverables/controls.mjs'
import {armSkin,sleeveCurve} from './anatomy.js'

// One-based source poses from the ten independently curled digits.
const fingers=[
 ['L','pinky',45,'Escape Backquote Digit1 Tab CapsLock KeyQ KeyA KeyZ ShiftLeft Fn ControlLeft F1'],
 ['L','ring',15,'Digit2 KeyW KeyS KeyX F2'],
 ['L','middle',35,'Digit3 KeyE KeyD KeyC F3'],
 ['L','index',5,'Digit4 Digit5 KeyR KeyT KeyF KeyG KeyV KeyB F4 F5 F6'],
 ['L','thumb',25,'AltLeft MetaLeft Space'],
 ['R','thumb',50,'AltRight MetaRight'],
 ['R','index',20,'Digit6 Digit7 KeyY KeyU KeyH KeyJ KeyN KeyM F7 F8 ArrowLeft'],
 ['R','middle',10,'Digit8 KeyI KeyK Comma F9 ArrowUp ArrowDown'],
 ['R','ring',40,'Digit9 KeyO KeyL Period F10 ArrowRight'],
 ['R','pinky',30,'Digit0 Minus Equal Backspace KeyP BracketLeft BracketRight Backslash Semicolon Quote Enter Slash ShiftRight F11 F12 Power']
]
const phrase='sudoloco status'
const demo=[...phrase].map(c=>c===' '?'Space':'Key'+c.toUpperCase()).concat('Enter')
const smooth=t=>t<=0?0:t>=1?1:t*t*t*(10+t*(-15+6*t))
const v3=(...a)=>new T.Vector3(...a)
const mod=(a,n)=>(a%n+n)%n
const axis=v3(0,0,1)

export function keystrokes(model,laptop,moving,delta,stride,studioWeights){
 const {keys,press,surfaces}=controls(laptop,T)
 const screen=surfaces.Mac.material.map,ctx=screen.image.getContext('2d')
 const local=model.matrixWorld.clone().invert()
 const pads={},curves={}
 for(const part of moving){
  if(!/^(Hand • skin|Nail|Creases|Sleeve|Cuff|Drape)/.test(part.name))continue
  const {rest,name}=part
  part.side=rest[0]>0?'L':'R'
  if(name.startsWith('Hand • skin'))pads[part.side]=part
  if(!studioWeights&&name.startsWith('Sleeve.'))curves[part.side]=sleeveCurve(rest)
 }
 // Only the sleeve blends back to the seated shoulder. The whole hand,
 // cuff, ink and nail surfaces share the same rigid wrist transform.
 // Map the sleeve to anatomical stations: forearm rigid, elbow blend.
 // Studio may supply the same arrays compiled by studio/rig (Blood).
 for(const part of moving){
  if(!/^(Sleeve|Drape)/.test(part.name))continue
  let weights,lag
  if(studioWeights){
   const pre=studioWeights[part.name],n=part.rest.length/3
   if(!pre||!pre.weights||!pre.lag||pre.weights.length!==n||pre.lag.length!==n)throw Error('studioWeights: invalid skin for '+part.name)
   weights=new Float32Array(pre.weights);lag=new Float32Array(pre.lag)
   for(let i=0;i<n;i++)if(!Number.isFinite(weights[i])||!Number.isFinite(lag[i]))throw Error('studioWeights: non-finite skin for '+part.name)
  }else{
   const skin=armSkin(part.rest,curves[part.side])
   weights=skin.weights;lag=skin.lag
  }
  part.anatomicalWeights=part.weights=weights
  part.anatomicalLag=lag
 }
 const home={L:v3(.102,-.369,.819),R:v3(-.102,-.369,.819)}
 // Remove the original clip's wrist travel before solving the new reach.
 // Average a patch at the heel of the hand, away from moving fingers.
 function sample(side,frame){
  const {rest,k}=pads[side],base=k+frame*stride
  const wrist=home[side].clone(),offset=v3()
  let count=0,tip=-1,z=Infinity
  const at=i=>rest[i]+delta[base+i]*.00001
  for(let i=0;i<rest.length;i+=3){
   if(rest[i+1]>-.36&&rest[i+1]<-.34){
    offset.x+=delta[base+i]-delta[k+i]
    offset.y+=delta[base+i+1]-delta[k+i+1]
    offset.z+=delta[base+i+2]-delta[k+i+2]
    count++
   }
   if(at(i+1)<-.405&&at(i+2)<z){tip=i;z=at(i+2)}
  }
  wrist.addScaledVector(offset,.00001/count)
  // Sample the inner silhouette for several wrist angles. The chord between
  // samples bounds every rotated vertex because we use the tangent of yaw.
  const edge=Array(13).fill(Infinity),sign=side==='L'?1:-1
  for(let i=0;i<rest.length;i+=3){
   const x=sign*(at(i)-wrist.x),y=sign*(at(i+1)-wrist.y)
   for(let j=0;j<13;j++)edge[j]=Math.min(edge[j],x-y*(j-6)*.075)
  }
  return {frame,wrist,edge,pad:v3(at(tip),at(tip+1),z).sub(wrist),tip}
 }
 const neutral={L:sample('L',0),R:sample('R',0)}
 const targets=new Map()
 for(const [side,finger,peak,codes] of fingers){
  const poses=[0,1,2].map(d=>sample(side,peak-1-d))
  for(const code of codes.split(' ')){
   const key=keys.get(code),parent=key.parent
   const point=key.getObjectByName('Legend_'+code).getWorldPosition(v3()).applyMatrix4(local)
   const depth=parent.localToWorld(v3(0,key.userData.travel,0)).applyMatrix4(local)
    .distanceTo(parent.localToWorld(v3()).applyMatrix4(local))
   point.z-=depth
   if(code==='Space')point.x=.026
   if(code==='Power')point.z+=.0014*depth/key.userData.travel
   // Turn the palm along the hinge so longer unpressed fingers stay clear.
   const hingeAngle={pinky:-.39,ring:-.17,middle:0,index:.19}
   const yaw=key.position.z<-.2?hingeAngle[finger]*(side==='L'?1:-1):T.MathUtils.clamp((point.x-home[side].x-poses[0].pad.x)*4.4,-.28,.28)
   const wrist=point.clone().sub(poses[0].pad.clone().applyAxisAngle(axis,yaw))
   targets.set(code,{code,side,finger,poses,point,depth,yaw,wrist})
  }
 }
 const codes=[...keys.keys()]
 if(codes.some(code=>!targets.has(code)))throw Error('Incomplete keyboard mapping')
 // Return to a relaxed position between distant notes and arc over the keys.
 function track(side,events,period){
  const notes=events.filter(e=>e.side===side)
  const rest=neutral[side],origin=home[side]
  return Array.from({length:period},(_,tick)=>{
   if(!notes.length)return {pose:rest,wrist:origin.clone(),yaw:0,depth:0,d:Infinity}
   const j=notes.findIndex(e=>e.frame>=tick)
   const a=j<=0?notes.at(-1):notes[j-1],b=j<0?notes[0]:notes[j]
   const before=mod(tick-a.frame,period),after=mod(b.frame-tick,period)
   const note=before<after?a:b,d=Math.min(before,after)
   const pose=note.poses[Math.max(0,d-1)]||rest
   const depth=d===0?1:d===1?.24:0
   const t=smooth((before-1)/Math.max(1,before+after-2))
   const wrist=a.wrist.clone().lerp(b.wrist,t)
   const relax=smooth((Math.min(before,after)-3)/10)
   wrist.lerp(origin,relax)
   const yaw=T.MathUtils.lerp(a.yaw,b.yaw,t)*(1-relax)
   const lift=smooth((d-1)/3)
   wrist.z=T.MathUtils.lerp(note.wrist.z,origin.z,lift)+lift*(.002+.004*Math.sin(Math.PI*t))
   if(d<=1){
    wrist.copy(note.point).sub(pose.pad.clone().applyAxisAngle(axis,yaw))
    wrist.z+=(1-depth)*note.depth
   }
   return {pose,wrist,yaw,depth,note,d}
  })
 }
 let events,period,tracks,count,preview
 function eventsNear(a,b){
  const left=targets.get(a),right=targets.get(b)
  return left.side!==right.side&&Math.abs(left.wrist.x-right.wrist.x)<.187
 }
 function play(sequence=demo){
  if(!Array.isArray(sequence)||!sequence.length||sequence.some(code=>!targets.has(code)))throw Error('Expected a nonempty list of keyboard codes')
  for(const key of codes)press(key,0)
  preview=sequence!==demo
  count=-1
  const last={}
  period=0
  events=sequence.map((code,i)=>{
   const note=targets.get(code),prev=last[note.side]
   const reach=prev?Math.ceil(prev.wrist.distanceTo(note.wrist)*95):0
   const gap=prev?prev.frame+Math.max(7,reach+4)-period:0
   period+=Math.max(i&&eventsNear(sequence[i-1],code)?11:0,gap,code==='Enter'?10:6+[0,-1,1,0,1][i%5])
   const event={...note,frame:period}
   last[note.side]=event
   return event
  })
  period+=28
  tracks={L:track('L',events,period),R:track('R',events,period)}
  // Predict both silhouettes, then let the free hand yield ahead of time.
  // The elbow follows the wrist. Never reshape a thumb to make space.
  function edge(h,sign){
   const a=6+Math.tan(h.yaw)/.075,i=Math.floor(a)
   return sign*h.wrist.x+Math.cos(h.yaw)*T.MathUtils.lerp(h.pose.edge[i],h.pose.edge[i+1],a-i)
  }
  const offset={L:new Float32Array(period),R:new Float32Array(period)}
  for(let i=0;i<period;i++){
   const l=tracks.L[i],r=tracks.R[i]
   const needed=.006-edge(l,1)-edge(r,-1)
   if(needed<=0)continue
   const free=smooth((l.d-1)/4)+smooth((r.d-1)/4)
   for(const side of ['L','R']){
    if(tracks[side][i].d<=1)continue
    for(let j=-8;j<=8;j++){
     const f=mod(i+j,period)
     offset[side][f]=Math.max(offset[side][f],needed/free*smooth(1-Math.abs(j)/9))
    }
   }
  }
  for(const side of ['L','R'])tracks[side].forEach((h,i)=>{
   h.wrist.x+=(side==='L'?1:-1)*offset[side][i]*smooth((h.d-1)/4)
  })
 }
 function run(tick){
  const live=window.studioKeys?.(codes)
  if(live&&live.code&&events[0]?.code!==live.code)play([live.code])
  const frame=live?mod(events[0].frame+live.offset,period):mod(tick,period)
  const hands={L:tracks.L[frame],R:tracks.R[frame]}
  for(const side of ['L','R']){
   const path=tracks[side],h=hands[side]
   h.lag=path[mod(frame-2,period)].wrist.clone().lerp(path[mod(frame-1,period)].wrist,.6)
  }
  for(const code of codes)press(code,0)
  for(const h of Object.values(hands)){
   if(h.depth)press(h.note.code,h.depth)
   const c=Math.cos(h.yaw),s=Math.sin(h.yaw),p=h.pose.wrist
   h.frame=h.pose.frame
   h.c=c;h.s=s
   h.x=h.wrist.x-c*p.x+s*p.y
   h.y=h.wrist.y-s*p.x-c*p.y
   h.z=h.wrist.z-p.z
  }
  const n=events.filter(e=>e.frame<=frame).length
  if(!live&&n!==count){
   count=n
   ctx.fillStyle='#111921';ctx.fillRect(413,755,465,42)
   ctx.fillStyle='#f8fbfc';ctx.font='25px monospace'
   const e=events[n-1]
   const text=preview?(e?e.code+'  '+e.side+' '+e.finger:'▍'):phrase.slice(0,n)+(n===events.length?'  ↵':'▍')
   ctx.fillText(text,420,783)
   screen.needsUpdate=true
  }
  return hands
 }
 play()
 return {run,play,codes,get events(){return events},get period(){return period}}
}
