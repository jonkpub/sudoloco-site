import {T,flat,panel,paint,ink} from './kit.js'

// Hand-bent letter centrelines. Connected drops use the same colour as their tubes.
const script={
 P:'M17 192 Q14 120 16 39 Q16 12 39 14 C91 14 95 115 44 117 L17 117',
 S:'M73 58 C72 -9 7 2 15 63 C20 99 75 100 74 154 C73 208 11 211 13 153',
 Y:'M14 18 C14 58 32 86 44 108 Q49 119 44 192 M45 111 Q77 59 76 16',
 C:'M76 64 C76 1 22 -14 15 80 C2 228 75 213 77 151',
 H:'M15 15 Q12 93 15 192 M73 15 Q76 94 73 192 M15 100 Q49 94 73 100',
 O:'M45 14 C0 13 3 192 45 192 C90 192 90 13 45 14Z',
 R:'M15 192 Q12 149 15 36 Q16 12 34 14 C90 14 88 113 36 111 L15 111 M37 111 C50 112 70 141 76 192',
 I:'M26 17 Q41 111 25 192',
 T:'M12 32 Q10 15 26 16 L71 16 Q82 16 82 32 M46 18 Q41 85 46 192'
}
const hues=['#e803ff','#ff0877','#ff342c','#ff8a04','#ffe532','#00ffef','#15caff','#bb26ff','#fd0bdd','#ff3f72','#fc29e1','#fa1bb4']
const dripX=[17,44,44,43,73,45,44,43,15,25,17,46]
const dripH=[93,59,136,76,106,74,121,63,94,116,88,66]
const gold='#ff9507',pink='#fa14ca',aqua='#00ecff',violet='#b62aff'
const tau=Math.PI*2
function face(q){
 q.scale(1.5,1.5)
 q.lineJoin=q.lineCap='round'
 function tube(path,tint,w=5){
  if(typeof path==='string')path=new Path2D(path)
  q.shadowColor=tint
  q.shadowBlur=w*5;q.strokeStyle=tint+'b8';q.lineWidth=w*2.2;q.stroke(path)
  q.shadowBlur=w*1.9;q.strokeStyle=tint;q.lineWidth=w*1.2;q.stroke(path)
  q.shadowBlur=0;q.strokeStyle='#fff4dc';q.lineWidth=w*.42;q.stroke(path)
 }
 function ring(x,y,r,tint,w){
  const p=new Path2D();p.arc(x,y,r,0,tau);tube(p,tint,w)
 }
 // Midsummer sun with a bank of curling rays.
 q.save()
 q.translate(207,135)
 const rays=new Path2D()
 for(let i=0;i<19;i++){
  const a=i*tau/19,c=Math.cos(a),s=Math.sin(a),r=i%2?105:121
  rays.moveTo(72*c,72*s)
  rays.bezierCurveTo(88*c-19*s,88*s+19*c,92*c+4*s,92*s-4*c,r*c-9*s,r*s+9*c)
 }
 tube(rays,gold,4.7)
 ring(0,0,67,gold,5)
 tube('M-31 17 Q-17 9 0 20 Q13 9 31 17 M-24 23 Q1 36 24 23 M-5 39 Q-1 34 5 39 M-47 -19 Q-27 -36 -7 -19 L-9 1 Q-1 8 10 1 M7 -19 Q27 -36 47 -19 M-44 -11 Q-29 -24 -12 -8 Q-30 6 -44 -11 M12 -8 Q29 -24 44 -11 Q29 6 12 -8',gold,3)
 ring(0,-43,5,gold,2.5)
 q.restore()
 // A psychedelic eye nested in Japanese cloud scrolls.
 q.save()
 q.translate(649,144)
 for(const s of [-1,1]){
  q.save();q.scale(s,1)
  tube('M56 -64 C110 -150 198 -86 163 -49 C133 -18 94 -61 127 -77 Q147 -82 143 -62 M161 -50 C213 -88 238 -12 199 -18 Q183 -28 201 -39 M156 -4 C214 48 222 -4 264 4 C304 10 298 54 269 51 Q245 48 258 28',s>0?pink:violet,4)
  if(s<0)q.scale(.79,1)
  tube('M99 52 C144 96 167 22 131 24 Q117 24 121 39 M176 31 C204 66 230 17 241 46 Q244 66 221 58 M275 68 Q306 72 325 42 C342 2 389 29 376 55 Q367 75 348 52',s>0?aqua:pink,4)
  if(s>0)tube('M312 10 C326 -52 394 -61 385 -14 Q381 7 360 -8 M385 -14 C444 -56 428 64 487 56 Q535 53 507 22 Q490 10 481 31',s>0?gold:violet,4)
  q.restore()
 }
 tube('M-171 -3 C-131 5 -103 -80 0 -80 C96 -80 133 6 171 -3 M-143 9 Q-86 -63 0 -62 Q86 -63 143 9 Q0 136 -143 9 Z',gold,6)
 tube('M-150 20 Q0 163 150 20 M-55 -77 C-42 -127 45 -127 55 -77',pink,4)
 ring(0,0,56,aqua,6)
 const iris=new Path2D()
 for(let i=0;i<34;i++){
  const a=i*tau/34,c=Math.cos(a),s=Math.sin(a)
  iris.moveTo(c*24,s*24);iris.lineTo(c*47,s*47)
 }
 tube(iris,pink,2.5)
 ring(0,0,22,violet,4);ring(10,-10,4,aqua,3.5)
 q.restore()
 let x=43
 for(const [i,letter] of Array.from('PSYCHOSCRIPT').entries()){
  q.save()
  q.translate(x,265+Math.sin(i*.86)*5)
  const color=hues[i],path=new Path2D(script[letter])
  const a=dripX[i],b=dripH[i]+190
  // Bend a continuous return path at the bottom of every glass drip.
  tube('M'+(a-11)+' 187 C'+(a+3)+' 210 '+(a-6)+' '+b+' '+a+' '+b+' S'+(a-1)+' 214 '+(a+11)+' 187',color,4.4)
  if(i%3===2)ring(a,b+16,3.4,color,3.4)
  q.strokeStyle='#05060d';q.lineWidth=34;q.stroke(path)
  tube(path,color,17)
  q.strokeStyle=color;q.lineWidth=35;q.stroke(path)
  q.strokeStyle='#fff4ea';q.lineWidth=29;q.stroke(path)
  q.strokeStyle=color;q.lineWidth=26;q.stroke(path)
  q.strokeStyle='#140916';q.lineWidth=21;q.stroke(path)
  q.strokeStyle=color+'70';q.lineWidth=20;q.stroke(path)
  q.restore()
  x+=letter==='I'?66:100
 }
}

export function psychoscript(road,live,pulse){
 const x=3,y=3.89,z=-9.86,w=5.25,h=2.64
 for(const off of [-.34,.002])flat(road,x,y+off,z-.09,w-.4,.032,.054,ink,'Tube rail')
 const sign=panel(road,x,y,z,w,h,paint(1875,1017,face,true),'PSYCHOSCRIPT')
 sign.renderOrder=1
 const glow=paint(256,128,(q,w,h)=>{
  q.scale(2,1)
  const ramp=q.createRadialGradient(64,64,8,64,64,64)
  ramp.addColorStop(0,'#ff39b425');ramp.addColorStop(.7,'#ff00ca16');ramp.addColorStop(1,'#ff00ca00')
  q.fillStyle=ramp;q.fillRect(0,0,w/2,h)
 },true)
 glow.blending=T.AdditiveBlending
 const bloom=panel(road,x,y,z+.012,w*1.36,h*1.44,glow,'PSYCHOSCRIPT glow')
 const current=t=>.96+.035*Math.sin(t*2.1)-.21*Math.max(0,Math.cos(t*1.61))**150
 pulse(sign,current);pulse(bloom,current)
 return sign
}
