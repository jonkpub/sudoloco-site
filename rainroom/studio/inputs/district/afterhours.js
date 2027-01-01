import {T,flat,cyl,rod,top,panel,paint,ink,ball} from './kit.js'
import {scuffle} from './scuffle.js'

export function backstreet(base){
 // The service lane is open to the sky and ends at a chain link gate.
 flat(base,6.55,.048,-12.41,1.23,.12,4.98,0x24212c)
 flat(base,6.56,1.57,-14.39,1.39,3.1,.11,0x100e15)
 for(const side of [-1,1]){
  const x=6.54+.564*side
  flat(base,x,2.55,-12.29,.075,5.1,4.18,side<0?0x2f1d28:0x182030)
  for(const z of [-12.8,-11.83,-10.55]){
   cyl(base,x-side*.054,2.31,z,.052,4.62,0x414048)
   for(let j=0;j<6;j++)cyl(base,x-side*.054,j*.79,z,.071,.084,ink)
  }
  for(let j=0;j<23;j++)flat(base,x, j*.22,-12.27,.084,.021,4.23,ink)
 }
 for(let j=0;j<13;j++)flat(base,6.08+j*.08,1.02,-13.68,.014,1.9,.04,0x4c4547)
 for(const y of [.29,1.71])flat(base,6.55,y,-13.68,1.06,.054,.05,0x654a43)
 flat(base,6.55,2.15,-13.84,1.11,.08,.05,0xff5321)
 for(let j=0;j<4;j++){
  const x=6.24+j*.204
  ball(base,x,.235,-12.8+Math.sin(j)*.18,.168,.18,.156,j%2?ink:0x302c38)
  cyl(base,x,.412,-12.8+Math.sin(j)*.18,.045,.045,0x514652)
 }
 for(const [x,z] of [[6.17,-10.49],[6.88,-12.28]]){
  cyl(base,x,.358,z,.164,.49,0x41434a)
  for(const y of [.15,.53,.61])cyl(base,x,y,z,.183,.041,ink)
  for(let j=0;j<12;j++)cyl(base,x+.16*Math.sin(.524*j),.34,z+.16*Math.cos(.524*j),.008,.37,0x211e26)
 }
 for(let i=0;i<11;i++)flat(base,6.18+(i*17%10)*.08,.113,-10.22-.177*i,.077,.006,.088,i%2?0x91624d:0x85838e).rotation.y=i
 // Sagging utility lines, a single red lamp and its little corrugated hood.
 for(let j=0;j<4;j++)for(let k=0;k<8;k++){
  const v=u=>[5.92+.16*u,3.18+j*.24-.4*Math.sin(u*.393+j*.32),-10.14-.111*j]
  rod(base,v(k),v(k+1),.011,ink)
 }
 flat(base,6.58,2.46,-11.68,.76,.085,.21,ink)
 flat(base,6.58,2.39,-11.68,.63,.054,.09,0xff8359)
 // Splintered planks, crude repairs and blast scars beside the collapsed shop.
 const soot=paint(384,1056,(q,w,h)=>{
  let n=99
  const rand=()=>((n=n*16807%2147483647)/2147483647)
  for(let i=0;i<1300;i++){
   q.fillStyle=rand()<.93?'#0d0c11ae':'#a497834d'
   q.fillRect(rand()**3*w,rand()*h,rand()*23,rand()*78)
  }
  for(let j=0;j<22;j++){
   q.strokeStyle='#08060b';q.lineWidth=3;q.beginPath()
   let y=rand()*h;q.moveTo(0,y)
   for(let k=0;k<8;k++)q.lineTo(k*rand()*38,y+=rand()*47-22)
   q.stroke()
  }
 },true)
 panel(base,-5.38,3.12,-10.019,1.31,6.04,soot,'Scorched jamb')
 for(let j=0;j<5;j++){
  const y=5.03+j*.22
  flat(base,-5.26,y,-9.98,1.25,.164,.077,j%2?0x48302a:0x63483c).rotation.z=Math.cos(j)*.24
 }
 for(let j=0;j<3;j++)flat(base,-5.34,.62+.33*j,-10.034,1.1,.191,.071,0x4d3935).rotation.z=j*.45-.35
 for(let j=0;j<8;j++)rod(base,[-5.92+j*.155,6.44,-10.17],[-6.15+j*.19,6.61+.26*Math.sin(j),-10.11],.016,ink)
}
export function alleyLife(road,live,pulse){
 scuffle(road,live,pulse)
 const light=paint(128,128,q=>{
  const g=q.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#ff3e1959');g.addColorStop(1,'#fe280300')
  q.fillStyle=g;q.fillRect(0,0,128,128)
 },true)
 light.blending=T.AdditiveBlending
 const lamp=panel(road,6.58,2.39,-11.6,1.3,1,light,'Service light')
 const spill=top(road,6.55,.116,-11.06,1.22,2.79,light,'Service reflection')
 for(const o of [lamp,spill])pulse(o,t=>.79+.12*Math.sin(t*9)-.63*Math.max(0,Math.sin(t*1.63))**100)
}
