import {nightcat,carriage,cabFace} from './rail-art.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {T,group,flat,ink,panel,add,mat} from './kit.js'

// A continuous orbital line. Arc-length sampling keeps the couplers spaced
// consistently even on the tighter east and west turns.
const route=new T.CatmullRomCurve3(Array.from({length:40},(_,i)=>{
 const a=i*Math.PI/20
 return new T.Vector3(11.65*Math.sin(a),0,.1-13.56*Math.cos(a))
}),true)
route.arcLengthDivisions=1600
const length=route.getLength()
const sample=s=>route.getPointAt(T.MathUtils.euclideanModulo(s,length)/length)
function frame(s){
 const d=sample(s+.01).sub(sample(s-.01)).normalize()
 return [sample(s),new T.Vector3(-d.z,0,d.x)]
}
// Consolidate unmoving rail hardware without touching the animated coaches.
function fittings(parent,draw){
 const shapes=[]
 function bolt(x,y,z,w,h,d,color,yaw=0,tilt=0){
  const geo=new T.BoxGeometry(w,h,d).rotateZ(tilt).rotateY(yaw).translate(x,y,z)
  geo.deleteAttribute('normal');geo.deleteAttribute('uv')
  const paint=new T.Color(color),values=new Float32Array(geo.attributes.position.count*3)
  for(let i=0;i<values.length;i+=3)paint.toArray(values,i)
  geo.setAttribute('color',new T.BufferAttribute(values,3));shapes.push(geo)
 }
 draw(bolt)
 add(parent,new T.Mesh(mergeGeometries(shapes),new T.MeshBasicMaterial({vertexColors:true})),0,0,0,'Steelwork')
 for(const g of shapes)g.dispose()
}
export function railway(city){
 const track=group(city,'Orbital line')
 // Sweep rectangular sections around the bend with shared edges.
 function ribbon(x,y,w,h,c,name){
  const points=[],indices=[]
  for(let i=0;i<=320;i++){
   const [p,n]=frame(length*i/320)
   for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const q=p.clone().addScaledVector(n,x+u*w/2)
    points.push(q.x,y+v*h/2,q.z)
   }
   if(i)for(let j=0;j<4;j++){
    const a=(i-1)*4+j,b=(i-1)*4+(j+1)%4
    indices.push(a,a+4,b,b,a+4,b+4)
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals()
  add(track,new T.Mesh(geo,mat(c)),0,0,0,name)
 }
 ribbon(0,-.015,.74,.19,ink,'Girder')
 ribbon(0,.005,.752,.09,0x505055,'Web')
 for(const side of [-1,1]){
  ribbon(.33*side,.172,.026,.035,ink,'Safety rail')
  ribbon(.145*side,.096,.042,.034,0x85858c,'Running rail')
 }
 ribbon(0,-.119,.69,.032,0x505461,'Inspection ledge')
 ribbon(.375,.045,.011,.017,0x9c7c71,'Route stripe')
 fittings(track,bolt=>{
  for(let i=0;i<288;i++){
   const [p,n]=frame(i*length/288)
   const yaw=Math.atan2(n.x,n.z)
   bolt(p.x,.088,p.z,.055,.014,.56,ink,yaw)
   for(const side of [-1,1]){
    const a=p.clone().addScaledVector(n,.333*side)
    bolt(a.x,.135,a.z,.018,.105,.02,ink,yaw)
    if(i%2===0)bolt(a.x,-.045,a.z,.035,.22,.12,ink,yaw)
    if(i%8===0)bolt(a.x,.191,a.z,.073,.026,.055,0xffd4a8,yaw)
   }
  }
  for(let i=0;i<24;i++){
   const [p,n]=frame(i*length/24)
   if(p.z>-10.35&&p.z<-2.34)continue
   const yaw=Math.atan2(n.x,n.z)
   for(const side of [-1,1]){
    const a=p.clone().addScaledVector(n,side*.246)
    bolt(a.x,-3.33,a.z,.065,6.12,.066,ink,yaw)
    const x=p.x+n.z*side*.36,z=p.z-n.x*side*.36
    bolt(x,-.586,z,.083,.928,.44,ink,yaw,side*-.658)
   }
   for(let j=0;j<4;j++)bolt(p.x,-.9-j*.145,p.z,.354,.036,.563,j%2?0x977f62:ink,yaw)
  }
 })
 const [p,n]=frame(length/48)
 const sign=group(track,'夜猫線 • Nightcat',p.x,-.731,p.z)
 sign.rotation.y=Math.atan2(n.x,n.z)
 for(const x of [-.91,.91])flat(sign,x,.423,.348,.032,.43,.036,ink)
 panel(sign,0,0,.36,2.64,.999,nightcat(),'夜猫線 • station')
 for(let i=0;i<24;i++){
  const [p,n]=frame(i*length/24)
  if(p.z>-10.35&&p.z<-2.34)continue
  const pier=group(track,'Pier',p.x,0,p.z);pier.rotation.y=Math.atan2(n.x,n.z)
  flat(pier,0,-6.05,0,.33,12,.5,ink)
  flat(pier,0,-6.05,0,.27,11.95,.51,0x46464c)
  flat(pier,0,-.21,0,.85,.23,.68,ink)
 }
}
export function express(train,_tex,live,halo){
 const art=train.parent.getObjectByName('夜猫線 • station')
 live(art,t=>art.material.color.setScalar(.94+.062*Math.sin(t*2)+.13*Math.cos(t*1.37)**42))
 const runner=halo('#ffc977')
 for(const side of [-1,1]){
  const signal=panel(train,0,0,0,.36,.25,runner,'Guide lamp '+side)
  live(signal,t=>{
   const [p,n]=frame(5.3*t+7.31)
   signal.position.copy(p).addScaledVector(n,side*.337);signal.position.y=.19
   signal.rotation.y=Math.atan2(n.x,n.z)
  })
 }
 for(let k=0;k<5;k++){
  const coach=group(train,'Loop carriage '+k)
  const tex=carriage(k)
  fittings(coach,bolt=>{
   bolt(0,0,0,2.29,.4,.39,0x11151e)
   bolt(0,.2,0,2.23,.04,.346,0x868791)
   for(const side of [-1,1]){
    bolt(0,.191,.18*side,2.276,.018,.037,0xd1cbba)
    bolt(0,-.176,.199*side,2.22,.026,.012,ink)
    bolt(.62*side,.238,0,.52,.041,.28,0x42434b)
    for(let j=-4;j<=4;j++)bolt(.62*side+j*.048,.263,0,.018,.012,.237,0x878896)
    for(let j=-1;j<=1;j++)bolt(.68*side+j*.079,.235,.152,.028,.032,.01,ink)
   }
   if(k)bolt(1.19,0,0,.23,.31,.25,ink)
  })
  for(const side of [-1,1]){
   const windows=panel(coach,0,0,side*.201,2.28,.397,tex)
   windows.rotation.y=side<0?Math.PI:0

  }
  if(!k||k===4){
   const dir=k?-1:1
   panel(coach,dir*1.148,0,0,.39,.391,cabFace(k===4),'Cab '+k).rotation.y=dir*Math.PI/2
   for(const side of [-1,1]){
    const beam=panel(coach,dir*1.154,-.104,.128*side,.49,.33,halo(k?'#ff264b':'#fffab2'))
    beam.material.side=T.DoubleSide
    beam.rotation.y=dir*.84*side
   }
  }
  live(coach,t=>{
   const s=5.3*t+5.8-2.39*k,a=sample(s-.89),b=sample(s+.89)
   coach.position.lerpVectors(a,b,.5);coach.position.y=.318
   coach.rotation.y=Math.atan2(a.z-b.z,b.x-a.x)
  })
 }
}
