import {T,flat,paint,panel,ink,rod,cyl} from './kit.js'
import {streetActor} from './streetcast.js'

// Ground level and mezzanines share a recessed shell. Solids join the street
// batch before the independent doors and people are added.
const floors=[[.113,4.86],[.113,5.38,6.84],[.113,4.43]]
const colors=[['#ffbd75','#ae4833','#401d24'],['#ff93ce','#984697','#221733'],['#7af6ff','#206485','#152133']]
export const heights=[6.38,8.32,5.97]
function interior(i,k){
 return paint(1024,256,(c,w,h)=>{
  const [hot,mid,dim]=colors[i],g=c.createLinearGradient(0,0,0,h)
  g.addColorStop(0,dim);g.addColorStop(.43,hot);g.addColorStop(1,mid)
  c.fillStyle=g;c.fillRect(0,0,w,h)
  const rect=(color,...a)=>{c.fillStyle=color;c.fillRect(...a)}
  for(let x=0;x<1024;x+=128){
   rect(dim,x,0,6,h)
   if(!i){
    for(let j=0;j<4;j++){
     rect('#2b151a',x,j*49+56,128,6)
     for(let u=0;u<5;u++){
      const b=x+11+u*23,y=54+j*49
      rect(u%2?'#742a29':'#45302a',b,y-24,14,25)
      rect(dim,b+4,y-33,6,20);rect('#ffd09a',b+1,y-18,12,8)
     }
    }
   }else if(i===1){
    rect('#341a39',x+18,49,94,114)
    c.strokeStyle=jewel(x);c.lineWidth=4;c.beginPath();c.arc(x+64,105,33,0,7);c.stroke()
    for(let a=0;a<8;a++)rect('#fff0dc',x+28+10*a,181,6,(a+x)%7*6)
   }else{
    for(let j=0;j<3;j++){
     rect('#152739',x+8,43+59*j,114,51)
     for(let a=0;a<6;a++)rect(a%2?hot:'#778abb',x+16,49+59*j+a*7,13+(x+a*37+j*27)%83,3)
    }
   }
  }
  function jewel(x){return x%256?'#5efffd':'#ff8949'}
  rect('#17121f',0,217,w,39)
  c.font='bold 66px monospace';c.textAlign='center'
  rect(dim,367,36,290,119);c.fillStyle=hot
  c.fillText([['生ビール','樽生'],['深夜営業','カラオケ','夜勤'],['修理中','端末室']][i][k],512,119,250)
 })
}
export function shop(base,x,i){
 const offset=base.children.length
 const h=heights[i], [hot,mid,dim]=colors[i]
 const block=(u,y,z,w,a,d,color=ink)=>flat(base,x+u,y,z,w,a,d,color)
 block(0,h/2,-12.49,5.99,h,1.18)
 for(const s of [-1,1])block(2.93*s,h/2,-11.04,.13,h,1.84)
 const first=floors[i][1]
 block(0,(1.76+first)/2,-11,5.91,first-1.76,1.74,dim)
 for(let j=0;j<36;j++){
  const u=(j-17.5)*.161
  block(u,(1.76+first)/2,-10.11,i===2?.06:.11,first-1.76,.09,j%5===0?ink:[0x46212a,0x281831,0x1b2b38][i])
 }
 for(const [k,b] of floors[i].entries()){
  const a=k?1.4:1.63
  block(0,b-.05,-11,5.91,.1,1.83,0x493e46)
  panel(base,x,b+a/2,-11.84,5.78,a,interior(i,k),'Night interior')
  for(let j=-2;j<=2;j++){
   const u=j*1.14
   block(u,b+a-.08,-10.8,.88,.042,.13,hot)
   if(!i){
    block(u,b+a-.17,-10.64,.019,.34,.019)
    cyl(base,x+u,b+a-.34,-10.64,.123,.172,0xffbd79)
    cyl(base,x+u,b+a-.25,-10.64,.13,.043,ink)
   }
  }
  for(const s of [-1,1]){
   block(1.83*s,b+.21,-10.47,1.96,.41,.26,dim)
   block(1.83*s,b+.44,-10.47,2.01,.055,.32,hot)
   for(let j=0;j<4;j++){
    const u=s*(1.08+.47*j)
    if(i===2){
     block(u,b+.61,-10.48,.37,.275,.064)
     block(u,b+.61,-10.444,.32,.21,.012,j%2?hot:mid)
    }else{
     cyl(base,x+u,b+.54,-10.47,.048,.15,j%2?ink:mid)
     cyl(base,x+u,b+.635,-10.47,.019,.056,ink)
    }
   }
   for(const u of [.78,1.82,2.85])block(u*s,b+a/2,-10.165,.07,a,.09)
   block(1.82*s,b+.13,-10.15,2,.26,.12)
  }
  const pane=paint(512,192,(c,w,h)=>{
   c.fillStyle=hot+'19';c.fillRect(0,0,w,h)
   for(let j=0;j<5;j++){
    c.fillStyle='#fff3';c.beginPath()
    const u=122*j+15
    c.moveTo(u,0);c.lineTo(u+17,0);c.lineTo(u-74,h);c.lineTo(u-89,h);c.fill()
   }
  },true)
  for(const s of [-1,1])panel(base,x+s*(k?1.44:1.83),b+a/2,-10.18,k?2.88:2.03,a,pane,'Shop glass')
  if(k){
   block(0,b+.21,-10.09,5.85,.086,.13)
   block(0,b+a-.18,-10.11,5.85,.05,.09)
   if(i!==2){
    block(0,b,-9.89,6.01,.1,.58)
    block(0,b+.4,-9.64,5.99,.047,.043)
    for(let j=-14;j<=14;j++)block(j*.21,b+.2,-9.64,.021,.41,.02)
   }
  }
 }
 // Three different rooflines: timber eaves, stepped cinema, industrial ductwork.
 if(i===0){
  for(const b of [1.73,h]){
   for(let j=-18;j<=18;j++)block(j*.163,b,-9.94,.15,.085,.64,j%2?0x46262d:ink).rotation.x=-.24
   block(0,b-.1,-9.63,6,.04,.05,hot)
  }
  for(const s of [-1,1])for(let j=0;j<4;j++){
   const u=x+s*(1.16+j*.44)
   cyl(base,u,1.42,-9.91,.16,.315,0xf04925)
   for(const dy of [-.17,.17])cyl(base,u,1.42+dy,-9.91,.134,.046,ink)
   flat(base,u,1.42,-9.75,.046,.171,.016,0xffd792)
  }
 }else if(i===1){
  for(const s of [-1,1])for(let j=0;j<3;j++){
   const u=s*(2.73+j*.096)
   block(u,h/2+.85,-9.97,.084,h-1.33+j*.31,.28)
   block(u,h/2+.85,-9.818,.035,h-1.37+j*.31,.025,j===1?0xff425f:hot)
  }
  for(const b of [1.73,h,h+.16]){block(0,b,-9.99,5.78,.115,.64);block(0,b,-9.66,5.72,.029,.02,hot)}
  for(let j=-12;j<=12;j++)block(.218*j,1.64,-9.69,.064,.056,.048,j%2?0xffbe64:0xffeee3)
 }else{
  for(let j=-2;j<3;j++)block(j*1.1,h-.12,-10,.98,.11,.43,hot)
  for(let j=0;j<6;j++){
   const u=j*.9-2.25
   block(u,1.72,-9.99,.84,.14,.38,mid)
   block(u,1.7,-9.79,.8,.032,.021,hot)
  }
  for(const s of [-1,1]){
   cyl(base,x+s*2.86,h/2,-9.96,.091,h,0x61717e)
   for(let y=.3;y<h;y+=.8)cyl(base,x+s*2.86,y,-9.96,.11,.065,ink)
  }
  for(let j=1;j<4;j++)rod(base,[x-2.73+j*1.36,h,-9.91],[x-1.38+j*1.36,h+.45,-9.91],.03,ink)
  // Shorten the west bay only. The sliding entrance stays on the original axis.
  const clip=x=>x<8.22?7.1+(x-6)*1.12/2.22:x
  for(const o of base.children.slice(offset)){
   if(o.geometry.type==='CylinderGeometry'){o.position.x=clip(o.position.x);continue}
   if(o.geometry.type!=='BoxGeometry'&&o.geometry.type!=='PlaneGeometry')continue
   const a=clip(o.position.x-o.scale.x/2),b=clip(o.position.x+o.scale.x/2)
   o.position.x=(a+b)/2;o.scale.x=b-a
  }
 }
}
export function upstairs(road,live){
 for(const [i,x] of [-3,3,9].entries())for(const [k,b] of floors[i].entries()){
  if(!k)continue
  const actor=streetActor(road,2+i+k,'Night shift '+i+' / '+k)
  actor.mesh.material=actor.mesh.material.clone()
  actor.mesh.material.color.setScalar(.51)
  live(actor.root,t=>{
   const distance=t*(.51+.065*i)+i+3.1*k
   const span=i===2?3.75:4.8,d=distance%(2*span)
   const lead=d<span?0:Math.PI
   const turn=T.MathUtils.smoothstep(d%span,span-.32,span)
   actor.root.position.set(x+2.4-Math.abs(d-span),b+.008,-10.84)
   actor.root.rotation.y=lead+turn*Math.PI
   actor.pose(distance/actor.stride)
  })
 }
}
