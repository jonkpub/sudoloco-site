import {nightlife} from './venues.js'
import {wreckage} from './wreckage.js'
import {patrons} from './patrons.js'
import {alleyLife} from './afterhours.js'
import {upstairs} from './shopfront.js'
import {arcade} from './arcade.js'
import {psychoscript} from './psychoscript.js'
import {neonWater} from './neon-water.js'
import {incident} from './incident.js'
import {shoggoth} from './shoggoth.js'
import {giant} from './giant.js'
import {pedestrians} from './pedestrians.js'
import {koiBeams} from './beams.js'
import {express} from './railway.js'
import {tequila} from './tequila.js'
import {T,scene,group,ball,flat,cyl,paint,rod,panel,top,add,ink} from './kit.js'
const tau=Math.PI*2
function halo(color){
 let m=paint(128,128,q=>{let a=q.createRadialGradient(64,64,0,64,64,64);a.addColorStop(0,color+'de');a.addColorStop(.3,color+'60');a.addColorStop(1,color+'00');q.fillStyle=a;q.fillRect(0,0,128,128)},true)
 m.blending=T.AdditiveBlending;return m
}
// Bake the halo, enamel rim and incandescent core into one mipmapped face.
// Blur is expressed in canvas pixels, whereas stroke width uses path units.
function neon(q,path,tint,core,width){
 const px=width*q.getTransform().a
 q.save()
 q.lineJoin='round';q.lineCap='round'
 q.shadowColor=tint
 for(const [diameter,blur,color] of [[1.5,5,tint+'8c'],[1.1,1.75,tint],[.95,.6,tint],[.44,0,core]]){
  q.shadowBlur=blur*px;q.strokeStyle=color;q.lineWidth=width*diameter
  q.stroke(path)
 }
 q.restore()
}
// Draw the condensed wordmark in sign coordinates so it needs no installed font.
function bloodFace(){
 return paint(864,320,q=>{

  neon(q,new Path2D('M198 279 H311 L332 253 L349 306 L375 243 L390 279 H576 L585 268 L599 285 L612 279 H763'),'#fa0630','#fff1cd',6)
  q.scale(2,2)
  q.translate(39,32)
  const mark=new Path2D(`
   M30 3 Q34 -3 38 3 L63 46 A34 34 0 1 1 5 46 Z
   M87 0 H111 Q136 0 136 23 Q136 39 124 43 Q137 46 137 68 Q137 96 113 96 H87 Z
   M107 15 V36 H111 Q116 36 116 30 V21 Q116 15 111 15 Z
   M107 51 V79 H111 Q117 79 117 72 V59 Q117 51 111 51 Z
   M143 0 H163 V80 H184 V96 H143 Z
   M305 0 H330 Q355 0 355 25 V71 Q355 96 330 96 H305 Z
   M325 17 V79 H329 Q334 79 334 72 V24 Q334 17 329 17 Z`)
  for(const x of [189,246]){
   mark.roundRect(x,-1,50,98,24)
   mark.roundRect(x+20,17,10,62,5)
  }
  q.fillStyle='#e40932aa';q.fill(mark,'evenodd')
  neon(q,mark,'#ff0031','#ffd0c7',4.6)
 },true)
}
function bakuFace(){
 return paint(1080,400,q=>{

  neon(q,new Path2D('M94 160 Q44 132 67 97 M115 111 Q55 54 119 25 M425 92 L454 20 L461 67 L509 47 M933 315 Q898 345 846 323 M763 329 L778 300 L794 328 L829 334 L801 351 L781 384 L767 353 L733 340 Z'),'#f833b8','#fff4de',7)
  q.translate(-20,50)
  const cream='#fff1d7'
  function light(path,color){
   q.fillStyle=color;q.fill(path)
  }
  function oval(x,y,w,h,color){
   const p=new Path2D()
   p.ellipse(x,y,w,h,0,0,tau)
   light(p,color)
  }
  const cap=new Path2D(`
   M135 151 C145 -20 387 -20 405 151 Q406 164 392 168
   Q373 171 373 194 V206 A8 8 0 0 1 357 206 V192
   Q357 168 333 168 H205 Q180 168 180 193 V224
   C180 239 190 241 190 253 C190 278 150 278 150 253
   C150 241 159 239 159 224 V193 Q159 174 144 167 Q133 163 135 151 Z`)
  neon(q,cap,'#ff159c','#ffddfc',9)
  neon(q,new Path2D('M240 185 H299 V207 Q299 229 315 246 C342 285 198 285 225 246 Q240 229 240 207 Z'),'#00f4d7','#d8fff9',9)
  q.save();q.clip(cap)
  for(const [x,y,w,h] of [[204,48,15,13],[271,31,10,8],[337,46,14,13],[172,98,12,14],[370,100,11,14],[145,142,8,9],[216,151,10,8],[314,152,10,8],[396,142,7,9]])oval(x,y,w,h,cream)
  q.restore()
  light(new Path2D('M191 100 C228 45 311 45 348 100 C311 157 228 157 191 100'),'#150b15')
  neon(q,new Path2D('M207 100 Q268 121 332 100'),'#ffcc62',cream,6)
  neon(q,new Path2D(`
   M473 70 H548 C592 70 604 125 569 147 C613 170 596 234 548 234 H479 Q473 234 473 228 Z
   M508 99 H538 C562 99 562 135 538 135 H508 Z
   M508 159 H537 C567 159 567 205 537 205 H508 Z
   M690 123 V117 H725 V228 Q725 234 719 234 H677 C580 254 578 88 690 123 Z
   M638 175 A25.5 27.5 0 1 0 689 175 A25.5 27.5 0 1 0 638 175 Z
   M736 70 H771 V162 L810 117 H853 L805 172 L851 225 Q856 234 846 234 H815 Q812 234 810 231 L781 198 L771 210 V229 Q771 234 766 234 C743 234 768 277 746 277 Q735 277 735 265 Z
   M867 117 H902 V180 C902 214 951 214 951 180 V117 H986 V244 C986 258 967 258 967 244 Q967 234 956 234 H943 C897 244 867 214 867 175 Z`),'#ffca79','#fffceb',8.4)
 },true)
}
function tube(p,points,r,c){
 const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
 return add(p,new T.Mesh(new T.TubeGeometry(path,16,r,6,false),c.isMaterial?c:new T.MeshBasicMaterial({color:c})))
}
function koi(city,live,pulse){
 // Each joint carries the sections behind it, including the split caudal fin.
 let root=group(city,'Koi • 錦鯉',0,0,0),j=root
 const glass=(color,opacity)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending})
 const ice=glass(0xb0eced,.24),coral=glass(0xd9acba,.17)
 const joints=[]
 for(let k=0;k<10;k++){
  j=group(j,'Koi joint '+k,k===0?0:-.152,0,0);joints.push(j)
  const r=[.145,.204,.235,.255,.242,.208,.17,.129,.093,.064][k]
  let tint=[0,1,5,6,9].includes(k)?coral:ice
  // Short, discontinuous scanlines trace a volume without an opaque core.
  for(let i=-3;i<4;i++){
    const y=i*.235*r,z=Math.sqrt(r*r-y*y)*.66
    for(const side of [-1,1]){
      if((k+i+side)%5===0)continue
      const length=k===0?.146:.112
      flat(j,0,y,z*side,length,.009,.007,(k+i)%4?ice:coral)
    }
  }
  const ring=add(j,new T.Mesh(new T.TorusGeometry(r,.007,5,26,4.5),tint))
  ring.rotation.y=Math.PI/2;ring.scale.x=.69
  for(let side of [-1,1]){
    if(k===0){ball(j,.054,.027,side*.096,.044,.044,.017,0x9a9a9d);ball(j,.064,.028,side*.111,.026,.026,.01,ink)
    tube(j,[[.18,-.06,side*.012],[.158,-.116,side*.1],[.064,-.161,side*.13]],.007,coral)}
    if(k>0)for(let row=0;row<=0;row++)tube(j,[[.07,(row-.47)*r*.48,side*r*.55],[-.048,row*r*.5,side*r*(row===0?.73:.62)],[.07,(row+.47)*r*.48,side*r*.55]],.006,tint)
    if(k===3||k===7)for(let u=0;u<6;u++)tube(j,[[0,-r*.4,side*.11],[-.13,-.183,side*(.13+.024*u)],[-.25-.022*u,-.23+.02*u,side*(.18+.04*u)]],.007,ice)
  }
  if(k===9)for(let side of [-1,1])for(let u=0;u<10;u++){
    let s=u*.1
    tube(j,[[0,0,0],[-.21,side*(.08+.11*s),.012],[-.38-.18*s,side*(.04+.33*s),.046]],.008,u%3===0?ice:coral)
  }
  live(j,t=>{joints[k].rotation.y=.15*Math.sin(4.4*t-k*.53);joints[k].rotation.z=.038*Math.sin(3*t-k*.7)})
 }
 let glow=panel(root,-.77,0,0,3.4,1.42,halo('#00efff'),'Koi phosphor')
 glow.material.opacity=.11
 for(let i=0;i<7;i++){
  let streak=flat(root,0,0,0,.22,.009,.009,i%3?ice:coral,'Koi trace '+i)
  live(streak,t=>{const u=(t*.61+i/7)%1;streak.position.set(-1.64-.99*u,.24*Math.sin(5*u+i*5),0);streak.scale.x=.24*(1-u)+.001})
 }
 live(root,t=>{root.position.set(9.88+1.15*Math.sin(t*.58),3.86+.32*Math.sin(1.45*t),-23.23-.58*Math.sin(t*.8));root.rotation.set(.1*Math.sin(t*1.3),.25*Math.sin(t*.76),.09*Math.cos(t*1.45));root.scale.setScalar(.62+.018*Math.sin(t*12))})
 koiBeams(city,root,live,pulse)
}
export function tokyo(){
 const sky=scene.getObjectByName('Skyline'),road=scene.getObjectByName('Night district')
 const moving=[],steps=[],lights=[]
 const live=(o,fn)=>{moving.push(o);steps.push(fn)}
 const pulse=(o,fn)=>{lights.push(o);steps.push(t=>o.material.color.setScalar(fn(t)))}
 const orrery=sky.getObjectByName('NOUS • orrery')
 live(orrery,t=>{orrery.rotation.y=.49*t;orrery.rotation.z=.25+.14*Math.sin(t*.51)})
 sky.traverse(o=>{
  const id=o.userData.tube
  if(id)pulse(o,t=>.96+.072*Math.sin(t*2+id)+.035*Math.cos(t*8+id*5))
 })
 koi(sky,live,pulse)
 giant(sky,live,pulse)
 shoggoth(sky,live)
 pedestrians(road,live,pulse)
 incident(road,live,pulse)
 // The glass catches occasional rivulets. A long translucent tail and a bright lip
 // stay close to the pane while the denser curtain falls at street depth.
 const drop=paint(48,384,(q,w,h)=>{
   const a=q.createLinearGradient(0,0,0,h)
   a.addColorStop(0,'#ffffff00');a.addColorStop(.87,'#ffffff51');a.addColorStop(1,'#ffffffcf')
   q.strokeStyle=a;q.lineWidth=3;q.beginPath();q.moveTo(22,0);q.bezierCurveTo(26,160,12,210,23,361);q.stroke()
   q.lineWidth=4;q.strokeStyle='#151c3045';q.beginPath();q.ellipse(24,358,11,17,.1,0,7);q.stroke()
   q.strokeStyle='#d9efffcf';q.beginPath();q.ellipse(24,358,10,16,.1,.15,2.7);q.stroke()
   q.fillStyle='white';q.beginPath();q.arc(20,353,4,0,7);q.fill()
 },true)
 for(let i=0;i<42;i++){
  const x=((i*31)%43)/43*5.5-2.75,phase=i*.713
  const o=panel(sky,x,1,-2.405,.022+.004*(i%4),.12+.065*(i%5),drop,'Glass drop '+i)
  live(o,t=>{
   const u=(phase+t*(.091+.022*(i%5)))%1
   o.position.y=2.91-3.95*u+.032*Math.sin(t*3.6+phase)
   o.position.x=x+.012*Math.sin(t*2+phase)
  })
 }
 let tags=0
 function sign(p,x,y,z,height,txt,color,w=height/(txt.length+.66),face){
 const k=tags++, tex=face?face():paint(192,192*txt.length+96,(q,W,H)=>{
 q.fillStyle='#0b101f';q.fillRect(0,0,W,H)
 q.shadowColor=color;q.shadowBlur=22;q.lineWidth=6;q.strokeStyle=color
 q.beginPath();q.roundRect(9,10,W-18,H-20,21);q.stroke();q.stroke()
 q.textAlign='center';q.textBaseline='middle';q.font='700 134px "Hiragino Sans", sans-serif'
 txt.split('').forEach((l,i)=>{q.fillStyle=color;for(let it=0;it<3;it++)q.fillText(l,96,145+192*i);q.fillStyle='#ffffffbb';q.fillText(l,96,145+192*i)})
 })
 if(face){
  for(const side of [-1,1])flat(p,x,y+side*.17,z-.07,w*.81,.06,.11,ink)
 }else flat(p,x,y,z-.051,w+.036,height+.036,.096,ink)
 if(p===sky){
  for(const u of [-1,1])flat(p,x+u*w*.34,y*.5-height*.25,z-.08,.018,Math.max(.1,y-height*.5),.018,0x121522)
 }
 let o=panel(p,x,y,z,w,height,tex,'Tokyo '+k+' '+txt)
 let aura=panel(p,x,y,z+.01,w*(face?1.65:4.8),height*1.63,halo(color),'Tokyo glow '+k)
 aura.material.opacity=face?.32:.15
 let f=face?t=>1.08+.065*Math.sin(t*3+k*2)+.021*Math.sin(t*23+k):t=>.47+.13*Math.sin(t*2+k)-((t*1.03+k*1.4)%5.73<.12?.34:0)
 pulse(o,f);pulse(aura,f)
 if(face){neonWater(p,o,pulse);o.renderOrder=1}
 return o
 }
 const donor=sign(road,-4.69,3.43,-9.86,.86,'BLOOD','#ff0037',2.322,bloodFace)
 sign(road,6.17,2.69,-10.26,1.24,'裏口','#ff461c')
 donor.rotation.z=-.052
 const dream=sign(road,-2.28,3.43,-9.86,.86,'Baku','#ed39af',2.322,bakuFace)
 // A terminal heartbeat and a sleepy dream eater share the same power circuit.
 const eye=panel(road,dream.position.x-290*2.322/1080,3.43+.86*50/400,-9.83,.307,.197,paint(288,184,q=>{
  q.scale(2,2)
  const socket=new Path2D('M9 46 Q72 -23 135 46 Q72 115 9 46Z')
  q.fillStyle='#230821';q.fill(socket);neon(q,socket,'#ffcb47','#fffaef',6)
  for(const [x,y,r,col] of [[72,46,31,'#ffd324'],[72,46,19,'#0d0a11'],[81,36,7,'#fffbe3']]){
   q.fillStyle=col;q.beginPath();q.arc(x,y,r,0,tau);q.fill()
  }
 },true),'Dream eater')
 eye.renderOrder=3
 live(eye,t=>eye.scale.y=.197*Math.max(.025,1-1.25*Math.pow(Math.max(0,Math.cos(t*1.42)),112)))
 const beat=paint(80,80,q=>{
  const g=q.createRadialGradient(40,40,0,40,40,40)
  g.addColorStop(0,'white');g.addColorStop(.21,'#ff635f');g.addColorStop(1,'#ff002000')
  q.fillStyle=g;q.fillRect(0,0,80,80)
 },true)
 const dot=panel(road,0,0,-9.83,.155,.155,beat,'Pulse trace')
 dot.renderOrder=3
 const trace=[[198,279],[311,279],[332,253],[349,306],[375,243],[390,279],[576,279],[585,268],[599,285],[612,279],[763,279]]
 live(dot,t=>{
  const x=198+565*((t*.69)%1),i=trace.findIndex(([u])=>u>x)
  const [a,b]=trace[i-1],[d,e]=trace[i],y=b+(x-a)*(e-b)/(d-a)
  dot.position.x=donor.position.x+2.322*(x/864-.5)
  dot.position.y=donor.position.y+.86*(.5-y/320)-.052*(dot.position.x-donor.position.x)
 })
 neonWater(road,psychoscript(road,live,pulse),pulse)
 arcade(road,pulse,halo)
 upstairs(road,live)
 alleyLife(road,live,pulse)
 patrons(road,live,pulse)
 wreckage(road,live,pulse)
 nightlife(road,live,pulse)
 const flicker=(t,i)=>{
  const u=t%5.63
  if((u>2.08&&u<2.16)||(u>2.25&&u<2.38))return .012
  const phase=(t+[.59,3.14,1.39,2.73,0,4.35,.25][i])%4.91
  const noise=Math.sin(Math.floor(t*24)*76.53+37.6*i)*398.5
  const v=noise-Math.floor(noise)
  if(phase<.63)return v<.62?.019:.34+.6*v
  if(phase<.95||i===4&&phase>3.86)return .032
  return (.86+.09*v)*(i===4?.71:1)
 }
 const spill=t=>Array.from({length:7},(_,i)=>flicker(t,i)).reduce((a,b)=>a+b)/7
 for(let i=0;i<7;i++)pulse(road.getObjectByName('anomoly circuit '+i),t=>flicker(t,i))
 for(const name of ['anomoly aura','anomoly spill'])pulse(road.getObjectByName(name),spill)
 const hinge=road.getObjectByName('anomoly hinge')
 live(hinge,t=>hinge.rotation.z=-.618+.013*Math.sin(2.2*t)+.005*Math.sin(4.7*t))
 pulse(sky.getObjectByName('anthropics • neon'),t=>.86+.135*Math.sin(t*1.37))
 pulse(road.getObjectByName('SpaceXAI wordmark'),t=>.86+.11*Math.sin(t*2.1))
 pulse(road.getObjectByName('Orbital • beacon'),t=>.26+.74*Math.pow(Math.max(0,Math.cos(t*Math.PI)),8))
 const train=group(sky,'Midnight express')
 let tex=paint(768,128,(q,w,h)=>{
 q.fillStyle='#131e2f';q.fillRect(0,0,w,h);q.fillStyle='#979aa6';q.fillRect(7,7,w-14,h-14)
 q.fillStyle='#99787d';q.fillRect(7,83,w-14,12);q.fillStyle='#2c3546';q.fillRect(7,100,w-14,18)
 for(let i=0;i<13;i++){let x=17+57*i;q.fillStyle='#121829';q.fillRect(x,15,51,61);q.fillStyle=i%4===0?'#c0b7a5':'#b5bdc2';q.fillRect(x+4,19,43,53)
 if(i%4===1){q.fillStyle='#111823';q.fillRect(x+12,56,20,16);q.beginPath();q.arc(x+22,49,9,0,tau);q.fill()}
 if(i%4===0){q.fillStyle='#1e2028';q.fillRect(x+24,15,3,98)}}
 })
 express(train,tex,live,halo)
 let count=0
 for(let a of [...sky.children]){
  if(!a.isGroup||a.name.startsWith('Old')||a.name.startsWith('Koi')||a===train)continue
  let lamp=a.children.find(n=>n.geometry?.type==='SphereGeometry')
  if(!lamp)continue
  let k=count++
  let light=panel(a,lamp.position.x,lamp.position.y,.09,.61,.61,halo('#d46468'),'Beacon '+k)
  live(light,t=>light.scale.setScalar(.045+.39*Math.pow(Math.max(0,Math.sin(2.98*t+k*.91)),12)))
  let face=a.children.find(n=>n.name==='Curtain wall')
  if(!face)continue
  let windows=paint(128,512,(q,w,h)=>{
   for(let j=0;j<21;j++)for(let i=0;i<6;i++)if((i*19+j*7+k*34)%13<2){q.fillStyle=j%5?'#c8cacf':'#e1ddd4';q.fillRect(i*21+5,j*24+3,12,4)}
  },true)
  let strip=panel(a,0,-2.53,face.scale.z*.5+.009,face.scale.x*.96,4.9,windows,'Offices '+k)
  pulse(strip,t=>.5+.45*Math.tanh(Math.cos(t*.95+k*2.1)*6))
 }
 tequila(sky,live,pulse,halo)
 for(let [i,x,z] of [[0,-3.17,-3.49],[1,-.48,-9.12]]){
 for(let k=0;k<3;k++){
 const lamp=group(road,'Signal '+i+' '+k,x,2.22-.17*k,z)
 let col=['#ff344f','#ffbf48','#00ffd0'][k]
 flat(lamp,0,0,0,.301,.102,.302,col)
 panel(lamp,0,0,.18,1.15,1.15,halo(col))
 live(lamp,t=>{let u=(t+1.24)%10;lamp.scale.setScalar((u<3.5?2:u<4.35?1:u<6.3?0:2)===k?1:.0001)})
 }
 }
 for(let [i,car] of road.children.filter(o=>o.name.startsWith('car:')).entries()){
 let spray=paint(256,96,(q,w,h)=>{for(let j=0;j<84;j++){q.fillStyle='#deecff55';let u=(Math.sin(j*729)*.5+.5);q.fillRect(w*u,(j*57)%93,6+u*14,1)}},true)
 const mist=top(car,-1.56,.109,0,1.25,1.19,spray,'Spray '+i)
 live(mist,t=>{mist.scale.x=1.15+.18*Math.sin(t*35+i);mist.position.x=-1.74+.1*Math.sin(t*41+i)})
 }
 return {moving,lights,run:t=>steps.forEach(fn=>fn(t))}
}
