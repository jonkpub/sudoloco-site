import {T,group,paint,panel,top} from './kit.js'
import {streetActor} from './streetcast.js'
import {paths} from './footpaths.js'

// Distances along the two sidewalk lanes include the rounded turns into
// the doorways. Mirroring the second half keeps both joins tangent.
const speed=.755,period=paths.shop.length/speed
function route(from,to){
 const dir=Math.sign(to-from),lane=dir>0?-9.414:-9.855,r=dir>0?.5:.335,straight=lane+11.55-r,turn=r*Math.PI/2
 const length=(turn+straight)*2+Math.abs(to-from)-2*r
 function at(s){
  const leaving=s<length/2,d=leaving?s:length-s,a=Math.max(0,Math.min(Math.PI/2,(d-straight)/r))
  const z=-11.55+Math.min(d,straight)+r*Math.sin(a)
  const x=(leaving?from:to)+(leaving?dir:-dir)*(r*(1-Math.cos(a))+Math.max(0,d-straight-turn))
  const yaw=leaving?-Math.PI/2+dir*a:Math.PI/2-dir*a
  return [x,z,yaw]
 }
 return {at,length,from,to}
}
const smooth=T.MathUtils.smoothstep
const entries=[
 // Cast, first and second doors, departures in seconds in walking order.
 // Keeping the period equal to the crowd's lap slots each exit into a gap.
 [4,-3,3,[-1.804,19.847,40.696,62.949]],
 [8,3,9,[3.007,24.458,46.510,67.560]],
 [10,-3,9,[12.028,53.727]]
]

function glazing(side,tint){
 const glass=paint(256,560,(c,w,h)=>{
  const ramp=c.createLinearGradient(0,0,w,h)
  ramp.addColorStop(0,'#a4d8ff30');ramp.addColorStop(.36,'#28485c24')
  ramp.addColorStop(.38,'#abc5df42');ramp.addColorStop(.45,'#bfcfdf15')
  ramp.addColorStop(1,'#10172440')
  c.fillStyle=ramp;c.fillRect(0,0,w,h)
  c.strokeStyle='#10111b';c.lineWidth=18;c.strokeRect(0,0,w,h)
  c.strokeStyle='#7c8082';c.lineWidth=2;c.strokeRect(8,7,w-16,h-14)
  c.fillStyle='#cce1de66';c.fillRect(9,325,238,17)
  c.fillStyle=tint;c.fillRect(9,324,238,3);c.fillRect(9,344,238,2)
  c.fillStyle='#10121b';c.fillRect(68,306,120,43)
  c.fillStyle='#e9eeea';c.font='bold 25px sans-serif'
  c.textAlign='center';c.textBaseline='middle'
  c.fillText(side===1?'自動  ›':'‹  自動',128,329)
  c.fillStyle=tint;c.fillRect(side===1?9:w-13,287,4,78)
 },true)
 glass.side=T.DoubleSide
 return glass
}
function entrance(road,x,tint,live,pulse){
 const sensor={open:0}
 const tag='Automatic door '+x
 const led=panel(road,x,1.701,-10.14,.24,.022,paint(32,8,(c,w,h)=>{
  c.fillStyle=tint;c.fillRect(0,0,w,h)
 }),tag+' • sensor')
 pulse(led,()=>.16+sensor.open)
 for(const side of [-1,1]){
  const leaf=panel(road,x+side*.37,.927,-10.19,.74,1.62,glazing(side,tint),tag+' • leaf '+side)
  live(leaf,()=>leaf.position.x=x+side*(.37+.704*sensor.open))
 }
 return sensor
}

export function patrons(road,live,pulse){
 const sensors=new Map()
 const customers=entries.map(([id,a,b,departures])=>{
  const name='Shopper '+id
  const pivot=group(road,name)
  const actor=streetActor(pivot,id,name+' • cast')
  // Other instances of this rig use a shared ink material.
  const cloth=actor.mesh.material=actor.mesh.material.clone()
  // Palette swaps distinguish the shop regulars from the passing cast.
  const rgb=actor.mesh.geometry.attributes.color
  const coat=new T.Color(({4:0x32847b,8:0x8b435b,10:0x46598f})[id])
  const body=actor.mesh.geometry.attributes.position
  for(let n=0;n<rgb.count;n++){
   const y=body.getY(n)
   if(y<.35||y>.66||rgb.getX(n)+rgb.getY(n)+rgb.getZ(n)<.045)continue
   const v=Math.min(1,.24+rgb.getX(n)+rgb.getY(n))
   rgb.setXYZ(n,coat.r*v,coat.g*v,coat.b*v)
  }
  cloth.transparent=true
  const contact=paint(64,64,(c,w,h)=>{
   const g=c.createRadialGradient(32,32,0,32,32,32)
   g.addColorStop(0,'#090b12dd');g.addColorStop(1,'#090b1200')
   c.fillStyle=g;c.fillRect(0,0,w,h)
  },true)
  top(pivot,0,.004,0,.56,.35,contact,name+' • shade')
  const runs=departures.map((start,i)=>({start,path:i%2?route(b,a):route(a,b)}))
  return {pivot,actor,cloth,contact,runs}
 })
 // Register the actors before the door leaves so a scrubbed frame poses
 // the correct doors even when the preceding frame was on a different lap.
 for(const [i,{pivot,actor,cloth,contact,runs}] of customers.entries()){
  live(pivot,t=>{
   if(i===0)for(const sensor of sensors.values())sensor.open=0
   for(const {start,path} of runs){
    const d=((t-start)%period+period)%period*speed
    if(d>path.length)continue
    const [x,z,yaw]=path.at(d)
    const leaving=d<path.length/2
    const sensor=sensors.get(leaving?path.from:path.to)
    const toDoor=Math.abs((leaving?d:path.length-d)-1.36)
    sensor.open=Math.max(sensor.open,1-smooth(toDoor,.36,.91))
    // Only at the back of the shop, well beyond the glass, fade into the stockroom.
    cloth.opacity=contact.opacity=smooth(z,-11.55,-11.42)
    pivot.position.set(x,.113,z)
    pivot.rotation.y=yaw
    pivot.scale.setScalar(1)
    actor.pose(d/actor.stride)
    return
   }
   cloth.opacity=contact.opacity=0
   pivot.scale.setScalar(.0001)
   pivot.position.set(runs[0].path.from,.113,-11.55)
  })
 }
 for(const [x,tint] of [[-3,'#ff7890'],[3,'#fbd38a'],[9,'#61ffda']]){
  sensors.set(x,entrance(road,x,tint,live,pulse))
 }
}
