import {T,ink,group,flat,cyl,rod,ball,add} from './kit.js'

// A midnight observatory behind the NOUS print. Its brass clockwork runs
// independently of the architecture, so the printed portrait stays perfectly still.
export function observatory(lot,w,sy,sh){
 const pearl=0xdad9ff,violet=0x8478f6,navy=0x17162d
 for(const side of [-1,1]){
  for(let k=0;k<3;k++){
   const x=side*(w/2-.075+.081*k)
   flat(lot,x,sy-.74,1.23,.095,sh+3.4-k*.7,.31,navy)
   flat(lot,x,sy-.15,1.401,.021,sh+2.1-k*.59,.022,k===1?pearl:violet)
  }
  for(let j=0;j<8;j++){
   const y=sy+sh*.45-j*.52
   const u=side*1.825
   flat(lot,u,y,1.41,.098,.098,.018,j%3?violet:pearl).rotation.z=.7854
  }
 }
 for(let j=0;j<3;j++){
  cyl(lot,0,.21+.135*j,0,1.32-j*.09,.14,navy)
  cyl(lot,0,.277+.135*j,0,1.33-j*.09,.019,j===1?pearl:violet)
 }
 const arm=group(lot,'NOUS • orrery',0,1.46,0)
 function band(r,color,rx,ry,rz){
  const ring=add(arm,new T.Mesh(new T.TorusGeometry(r,.016,6,68),new T.MeshBasicMaterial({color})))
  ring.rotation.set(rx,ry,rz)
 }
 band(1.03,pearl,0,.4,0)
 band(1.16,violet,1.2,0,.25)
 band(.94,violet,.19,1.29,.2)
 ball(arm,0,0,0,.37,.37,.37,pearl)
 ball(arm,0,0,.135,.316,.32,.316,navy)
 for(let j=0;j<12;j++){
  const a=j*Math.PI/6,x=Math.sin(a),y=Math.cos(a)
  rod(arm,[.85*x,.85*y,0],[.96*x,.96*y,0],.012,pearl)
 }
 ball(arm,0,.401,1.075,.103,.103,.103,0xfeb281)
}
