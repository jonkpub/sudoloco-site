import {T,ink,flat,rod,cyl,slab,panel,paint} from './kit.js'
import {tube,label} from './glass.js'
import {streetActor} from './streetcast.js'
import {neonWater} from './neon-water.js'

const pink='#ff3987',gold='#ffb338',cream='#fff1c6',red='#ff5229',mint='#41ffe5',blue='#655aff'
function fill(q,d,tint='#110b19'){
 q.fillStyle=tint;q.fill(new Path2D(d))
}
function loop(q,x,y,r,tint,width){
 const p=new Path2D()
 p.arc(x,y,r,0,Math.PI*2)
 tube(q,p,tint,width)
}
// A sleeping maneki-neko occupies the missing room on the crescent moon.
function hotel(q){
 const moon='M366 61 C210 208 160 370 403 382 C225 523 26 391 52 199 Q87 25 366 61 Z'
 fill(q,moon,'#28101e');tube(q,moon,gold,11)
 const cat='M161 222 Q169 163 193 120 L249 174 Q294 153 348 173 L407 114 L414 234 C427 315 326 355 206 314 Q151 295 161 222Z'
 fill(q,cat);tube(q,cat,pink,9)
 tube(q,'M187 218 L200 158 L229 187 M362 185 L395 154 L398 208 M201 236 Q229 261 250 235 M330 235 Q349 257 375 230 M271 269 Q299 303 310 268 M283 255 L296 255 M234 264 L150 251 M223 276 L167 295 M354 265 L435 250 M354 277 L426 293',cream,6)
 tube(q,'M194 311 C164 375 233 390 250 326 M322 329 C339 395 400 363 378 309 M385 388 H409 M420 364 H443 M155 114 H173 M117 141 H137',pink,11)
 tube(q,'M240 109 H281 L237 151 H279 M320 40 H388 L319 105 H387',mint,7)
 fill(q,'M444 103 L960 61 L989 300 L949 377 L449 421 L409 339Z')
 // Seven-segment room number. The missing pod behind it is out of service.
 tube(q,'M492 112 L469 204 H589 M565 108 V260 M794 89 L773 185 H908 M875 77 V237 M665 103 H716 L732 119 V219 L712 238 H644 L628 218 V131 Z',pink,18)
 tube(q,'M445 290 L956 251 M467 401 L947 362',gold,6)
 q.save();q.translate(705,329);q.rotate(-.078)
 label(q,'H O T E L',0,0,100,451,pink)
 q.restore()
}

// UNIX noodle bar. The two chopsticks pull a ridiculous unbroken stream.
function ramen(q){
 const bowl='M35 248 Q245 288 451 248 Q432 387 295 406 L298 431 H186 V405 Q49 378 35 248Z'
 fill(q,bowl,'#2a1016');tube(q,bowl,red,14)
 tube(q,'M58 284 Q252 326 430 284 M100 334 Q223 371 383 346 M132 361 Q256 389 341 366',gold,7)
 tube(q,'M182 139 L431 36 M182 154 L456 77',cream,10)
 tube(q,'M85 240 Q135 198 169 222 Q205 245 212 204 V141 M153 243 Q200 257 228 221 V129 M250 123 V213 Q260 256 299 233 C357 177 369 283 416 230 M269 115 V185 Q261 205 281 219',gold,8)
 loop(q,126,207,35,cream,8);loop(q,126,207,15,gold,10)
 tube(q,'M319 232 Q324 171 363 176 Q400 182 390 230 M341 201 C377 163 391 230 356 221 Q337 213 353 201 Q365 197 366 209',pink,7)
 fill(q,'M449 129 L981 91 L963 361 L449 382Z')
 q.save();q.translate(711,218);q.rotate(-.061)
 label(q,'RAMEN',0,0,151,493,red,'Impact')
 label(q,'/dev/noodle',0,116,56,452,cream,'Menlo')
 q.restore()
 tube(q,'M485 111 L912 80 M499 392 L938 361 M483 407 L855 382',gold,6)
}

// Vinyl owl: the right eye is the turntable and its eyebrow the tone arm.
function record(q){
 const owl='M67 202 L38 66 L151 115 Q218 88 303 116 L428 48 L394 194 Q456 278 350 341 L238 435 L117 340 Q18 306 67 202 Z'
 fill(q,owl,'#161027');tube(q,owl,mint,10)
 loop(q,150,230,73,blue,12);loop(q,150,230,42,mint,7)
 loop(q,150,230,17,cream,12)
 tube(q,'M214 282 L239 328 L265 281 Z M166 362 L191 334 L216 359 M241 361 L265 336 L289 359 M96 119 L201 160 M291 150 L372 111',gold,9)
 tube(q,'M41 283 C-8 64 453 -45 433 276 L449 279 M47 214 L23 224 L23 279 L63 304 M417 214 L451 226 L451 285 L412 301',pink,8)
 fill(q,'M468 71 H883 L984 140 V329 L917 393 H451Z')
 label(q,'NIGHT',700,143,127,441,mint,'Impact')
 label(q,'OWL',705,269,141,449,pink,'Impact')
 label(q,'VINYL  BAR',705,361,54,401,cream,'Menlo')
 tube(q,'M928 195 L973 154 M936 218 L984 217 M932 242 L971 274',gold,7)
}

const palette=[
 ['#ff9bb6','#ad385f','#29102c','#6f334b'],
 ['#ffb670','#ca4220','#2f1410','#7b3924'],
 ['#66ffd8','#276fc1','#201d43','#304f72']
]
function room(v,up){
 const [bright,mid,deep]=palette[v]
 return paint(896,224,(q,w,h)=>{
  const lamp=q.createLinearGradient(0,0,0,h)
  lamp.addColorStop(0,deep);lamp.addColorStop(.34,bright);lamp.addColorStop(1,mid)
  q.fillStyle=lamp;q.fillRect(0,0,w,h)
  const rect=(color,...args)=>{q.fillStyle=color;q.fillRect(...args)}
  for(let j=0;j<7;j++){
   const x=j*128
   rect(deep,x,0,5,h)
   if(v===0){
    rect(mid,x+8,14,110,151)
    for(let i=0;i<14;i++)rect(deep,x+8+i*8,14,3+Math.sin(i)*1.6,151)
    rect(bright,x+21,108,86,29);rect(cream,x+23,96,37,14)
    if(j===3)rect('#1d101e',x+5,0,120,171)
    rect(deep,x+70,32,41,34)
    q.fillStyle=bright;q.font='bold 17px Menlo';q.fillText(401+j+'',x+75,55)
   }else if(v===1){
    for(let i=0;i<3;i++){
     rect(deep,x+1,56+i*49,128,7)
     for(let k=0;k<6;k++){
      const bx=x+13+k*19,by=55+i*49
      rect((i+j+k)%2?deep:mid,bx,by-22,13,22)
      rect(deep,bx+4,by-33,5,14);rect(bright,bx+2,by-16,9,9)
     }
    }
   }else{
    for(let i=0;i<3;i++)for(let k=0;k<2;k++){
     const bx=x+9+57*k,by=7+58*i
     rect((i+k+j)%2?mid:deep,bx,by,54,54)
     q.beginPath();q.arc(bx+27,by+27,22,0,6.29);q.fillStyle='#101120';q.fill()
     q.beginPath();q.arc(bx+27,by+27,7,0,6.29);q.fillStyle=(i+j)%2?pink:mint;q.fill()
    }
   }
  }
  rect(deep,0,172,w,52)
  if(!up){
   rect(deep,304,37,288,95);q.fillStyle=cream
   q.font='bold 48px "Hiragino Sans",sans-serif';q.textAlign='center'
   q.fillText(['満 室','替玉無料','試 聴 室'][v],448,105,252)
  }
 })
}

// Seat the recessed interiors behind actual glass and leave the sidewalk empty.
export function venue(base,x,h){
 const v=x===-27?0:x===-21?1:2
 const [hot,mid,deep,trim]=palette[v]
 const block=(u,y,z,w,a,d,col=ink)=>flat(base,x+u,y,z,w,a,d,col)
 block(0,h*.5,-12.56,5.97,h,1.06,deep)
 for(const s of [-1,1])block(s*2.925,h/2,-11.1,.135,h,1.86,deep)
 block(0,(h+.12)/2,-11.09,5.82,h-3.41,1.83,deep)
 const glass=paint(768,208,(q,w,h)=>{
  q.fillStyle=hot+'14';q.fillRect(0,0,w,h)
  for(let i=0;i<7;i++)fill(q,'M'+(i*118)+' 0 h33 l-85 208 h-33Z','#fffff916')
 },true)
 for(const up of [0,1]){
  const b=up?h-1.57:.114,H=up?1.45:1.6
  block(0,b-.04,-11.09,5.93,.08,1.93)
  panel(base,x,b+H/2,-12.004,5.8,H,room(v,up),'Interior '+v+'-'+up)
  panel(base,x,b+H/2,-10.176,5.8,H,glass,'Night glass')
  const sill=up?.135:.344
  for(let j=-3;j<=3;j++){
   const u=j*.957
   block(u,b+H/2,-10.17,.063,H,.095)
   if(j===3)continue
   const p=u+.472
   block(p,b+H-.032,-10.8,.54,.018,.18,hot)
   if(up||Math.abs(p)>1){
    block(p,b+sill/2,-10.36,.947,sill,.253,trim)
    block(p,b+sill+.026,-10.36,.947,.04,.308,hot)
   }
   if(up&&v===0){
    // Folded covers at the foot of a row of sleeping pods.
    slab(base,x+p,b+.241,-10.61,.82,.12,.53,.055,j%2?0x9e5666:0x75475e)
    block(p,b+1.27,-10.091,.86,.064,.075,j===1?mint:mid)
   }else if(!up&&v===1&&Math.abs(p)>1){
    for(let k=-1;k<2;k++){
     cyl(base,x+p+.26*k,b+.452,-10.35,.096,.102,0xcab29c)
     cyl(base,x+p+.26*k,b+.501,-10.35,.091,.014,0x842f22)
    }
   }else if(v===2&&Math.abs(p)>1){
    for(let k=0;k<2;k++){
     const disc=cyl(base,x+p+.39*k-.19,b+.69,-10.33,.164,.043,ink)
     disc.rotation.x=Math.PI/2
     cyl(base,disc.position.x,b+.69,-10.295,.048,.021,k?mint:pink).rotation.x=Math.PI/2
    }
   }
  }
  block(0,b+H,-10.04,5.96,.116,.31)
  block(0,b+H-.027,-9.882,5.88,.022,.013,hot)
 }
 for(let i=-20;i<=20;i++)block(i*.142,(1.69+h-1.57)/2,-10.136,.081,h-3.26,.125,i%2?trim:deep)
 if(v===0){
  for(let i=0;i<4;i++){
   const w=5.98-i*.78
   slab(base,x,h+.107+i*.177,-11.42,w,.183,2.78-i*.226,.25,deep)
   block(0,h+.094+i*.177,-10+i*.113,w-.31,.043,.06,i===2?mint:pink)
  }
  for(const s of [-1,1]){
   for(let i=0;i<3;i++){
    block(s*(2.56+i*.16),h/2,-10.025,.142,h+.24,.275,trim)
    block(s*(2.56+i*.16),h/2,-9.88,.034,h+.16,.033,i===1?mint:pink)
   }
  }
 }else if(v===1){
  // Curved ceramic eaves, lit paper lanterns and a scalloped cloth noren.
  for(const y of [1.67,h]){
   for(let i=-19;i<=19;i++){
    const u=i*.149
    const tile=cyl(base,x+u,y+.307*(i/19)**6,-10.113,.081,.91,i%2?0x49232a:ink)
    tile.rotation.x=1.95
   }
   for(let k=-9;k<9;k++){
    const a=(k+.5)*.31
    block(a,y-.177+.21*(k/9)**6,-9.684,.31,.077,.081,0x8d4932).rotation.z=.41*(k/9)**5
   }
  }
  for(let i=-5;i<=5;i++){
   const u=.494*i
   if(Math.abs(i)<2){
    block(u,1.292,-10.087,.481,.49,.035,i?0x731c25:0xb82126)
    block(u,1.111,-10.062,.471,.024,.022,cream)
   }else{
    cyl(base,x+u,1.256,-10.014,.138,.27,hot)
    for(const k of [-2,-1,1,2])cyl(base,x+u,1.256+.069*k,-10.014,.14,Math.abs(k)===2?.028:.009,k%2?mid:ink)
   }
  }
  // Gable frame and a ridge vent above the sloping roof.
  for(const s of [-1,1])for(let i=0;i<12;i++){
   block(s*(1.47-i*.029),h+.47,-10.112-.209*i,3.01,.089,.213,i%2?0x26232b:0x3c2d2a).rotation.z=-s*.292
  }
  block(0,h+.925,-11.37,.162,.136,2.75)
 }else{
  for(const s of [-1,1]){
   cyl(base,x+s*2.81,h/2,-10.037,.119,h,trim)
   for(let k=0;k<7;k++)cyl(base,x+s*2.81,k*.694+.23,-10.037,.14,.045,ink)
  }
  for(let k=-14;k<=14;k++){
   const d=.34+.33*Math.cos(k*1.83)+.45*Math.cos(k*.353)**2
   block(k*.191,h+(d+.38)*.5,-10.33,.174,d+.38,.32,deep)
   for(let i=.062;i<d;i+=.124)block(k*.191,h+i,-10.16,.134,.081,.034,i>.75?pink:i>.49?blue:mint)
  }
  // Turntable on the roof, with its pickup arm over the label.
  cyl(base,x,h+.22,-11.62,1.15,.35,ink)
  for(let j=0;j<5;j++)cyl(base,x,h+.41+j*.011,-11.62,1.1-j*.145,.015,j===4?pink:j%2?ink:trim)
  rod(base,[x+1.29,h+.65,-11.03],[x+.67,h+.56,-11.97],.041,0xb7c2c6)
 }
}

export function nightlife(road,live,pulse){
 for(const [i,x] of [-27,-21,27].entries()){
  const h=road.userData.shopHeights[x]
  const y=(h+.12)*.5+(i===1?.119:0)
  const name=['404 Hotel','Null Ramen','Night Owl'][i]
  const face=panel(road,x,y,-9.843,5.21,2.45,paint(1100,517,q=>{
   q.scale(1.1,1.1)
   ;[hotel,ramen,record][i](q)
  },true),name)
  const power=t=>.932+.062*Math.cos(t*2.3+i)-.21*Math.max(0,Math.sin(3.3*t+i))**96
  pulse(face,power);neonWater(road,face,pulse)
  const glow=paint(256,128,q=>{
   q.scale(1,.5)
   const g=q.createRadialGradient(128,128,0,128,128,128)
   g.addColorStop(0,palette[i][1]+'81');g.addColorStop(1,palette[i][1]+'00')
   q.fillStyle=g;q.fillRect(0,0,256,256)
  },true)
  glow.blending=T.AdditiveBlending
  const light=panel(road,x,y,-9.835,7.1,3.72,glow,name+' glow')
  light.material.opacity=.52;pulse(light,power)
  if(i===1){
   for(let k=0;k<3;k++){
    const steam=panel(road,x-2.11+.19*k,y+.668,-9.804,.23,.6,paint(80,210,q=>tube(q,'M40 190 C-7 121 105 96 41 21',cream,7),true),name+' steam '+k)
    live(steam,t=>{
     const u=T.MathUtils.euclideanModulo(t*.64+k/3,1)
     steam.position.y=y+.417+.638*u
     steam.material.opacity=Math.sin(Math.PI*u)**.84
     steam.rotation.z=.19*Math.sin(3*t+k)
    })
   }
  }else if(i===2){
   const disc=panel(road,x-.905,y+.026,-9.815,.89,.89,paint(208,208,q=>{
    q.beginPath();q.arc(104,104,92,0,Math.PI*2);q.fillStyle='#0f0824';q.fill()
    loop(q,104,104,88,blue,12);loop(q,104,104,32,pink,16)
    tube(q,'M51 131 Q25 71 95 49 M119 174 Q176 153 174 87',mint,7)
    loop(q,104,104,7,gold,6)
   },true),name+' platter')
   disc.renderOrder=1;live(disc,t=>disc.rotation.z=-t*3.49)
   const spectrum=new T.InstancedMesh(new T.BoxGeometry(.156,.09,.027),new T.MeshBasicMaterial(),29)
   const mat=new T.Matrix4()
   for(let k=0;k<29;k++)spectrum.setColorAt(k,new T.Color(k%3?mint:pink))
   spectrum.frustumCulled=false;spectrum.name='Night Owl • meter peaks';road.add(spectrum)
   live(spectrum,t=>{
    for(let k=-14;k<=14;k++){
     const d=.34+.33*Math.cos(k*1.83)+.45*Math.cos(k*.353)**2
     const rise=Math.floor((.5+.5*Math.sin(7*t+.78*k))*3)*.088
     spectrum.setMatrixAt(k+14,mat.makeTranslation(x+k*.191,h+d+.13+rise,-10.151))
    }
    spectrum.instanceMatrix.needsUpdate=true
   })
  }else{
   const z=panel(road,x+1.04,y+1.048,-9.796,.87,.24,paint(256,72,q=>label(q,'NO VACANCY',128,37,42,230,mint),true),name+' vacancy')
   z.renderOrder=1;pulse(z,t=>Math.sin(t*2)>.29?1:.04)
  }
  for(let k=0;k<2;k++){
   const actor=streetActor(road,[8,11,3,2,1,9][2*i+k],name+' patron '+k)
   actor.mesh.material=actor.mesh.material.clone()
   actor.mesh.material.color.setScalar(.7)
   live(actor.root,t=>{
    const a=T.MathUtils.euclideanModulo(t*.53+i*2+k*1.8,8)
    actor.root.position.set(x+2-Math.abs(a-4),k?h-1.566:.118,-11.26)
    actor.root.rotation.y=(a<4?0:Math.PI)+Math.PI*T.MathUtils.smoothstep(a%4,3.72,4)
    actor.pose(a/actor.stride)
   })
  }
 }
}
