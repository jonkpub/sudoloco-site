import {pinna} from './ear.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
const {sin,cos,PI,abs}=Math,vec=(...a)=>new T.Vector3(...a)
const smooth=T.MathUtils.smoothstep,bell=x=>Math.exp(-x*x)
const ink=0x201d20,canvas=0xb5a691,fleece=0xfff4dd
// Cross sections run from the hip to the nape. Measurements in rig mm.
const cut=[
 [530,185,-142,151],[565,188,-145,154],[590,197,-162,158],[632,189,-151,150],
 [710,183,-155,140],[780,184,-168,132],[843,190,-186,121],[915,194,-199,109],
 [972,192,-205,97],[1014,185,-203,82],[1058,175,-194,69],
 [1080,157,-188,60],[1094,128,-175,50],[1106,91,-155,38],[1113,63,-140,24]]
const path=new T.CatmullRomCurve3(cut.map(([z,x,f,b])=>vec(x,f,b)))
const height=new T.CatmullRomCurve3(cut.map(([z],i)=>vec(i,z,0)))
function shell(u,v,inner=false){
 const q=path.getPoint(v),h=height.getPoint(v).y
 const split=inner?0:.338+.10*smooth(v,.29,.75)+.43*smooth(v,.72,1)
 const t=PI+u*(PI-split),w=sin(t),c=cos(t)
 const corner=bell((v-.23)/.21)
 const pull=5*corner*sin(43*v+4*w+2*c)+2.1*sin(20*v+4*w)*sin(v*PI)
 const rib=inner?0:2.5*bell((abs(u)-.97)/.02)
 // A lower fleece hem meets a narrower section of the canvas. Tuck the
 // lining inside the back and side panels through the whole walking cycle.
 const lining=inner?1-.086*smooth(-c,-.46,.27)*(1-smooth(v,.14,.32)):1
 const x=lining*(q.x+pull-(inner?12:0)+rib)*w
 const y=(q.y+q.z)*.5-lining*c*((q.z-q.y)*.5+pull+rib-(inner?9:0))
 // Scoop the front above the zipper stop, where both layers tuck
 // under the folded rim. Keep the back yoke at its original height.
 const scoop=smooth(-y,55,145)*Math.max(h-1065,0)*.49
 return vec(x,y,h-scoop-(inner?26*(1-smooth(v,.05,.4))*smooth(c,.12,.68):0)-4*w*w)
}

export function wardrobe(model,standing=false){
 const group=new T.Group()
 group.name='Field jacket and hooded sweatshirt'
 model.add(group)
 const pieces=[]
 function piece(name,g,color,shade){
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color,side:T.DoubleSide,vertexColors:!!shade}))
  m.name=name
  if(shade)g.setAttribute('color',new T.Float32BufferAttribute(shade,3))
  g.scale(.001,.001,.001)
  group.add(m)
  const a=g.attributes.position
  pieces.push({a,base:a.array.slice(),cord:name==='Drawstring'})
  return m
 }
 function panel(name,fn,color,w=96,h=48){
  const pts=[],faces=[],tone=[]
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
   const u=i*2/w-1,v=j/h,k=pts.length/3
   const p=fn(u,v)
   pts.push(...p.toArray())
   const ao=p.shade??1
   tone.push(ao,ao,ao)
   if(i&&j)faces.push(k-w-2,k-w-1,k,k-w-2,k,k-1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  g.setIndex(faces);g.computeVertexNormals()
  return piece(name,g,color,tone)
 }
 function line(name,fn,r,color=ink,n=54){
  const c=new T.CatmullRomCurve3(Array.from({length:n+1},(_,i)=>fn(i/n)))
  piece(name,new T.TubeGeometry(c,n,r,7),color)
 }
 panel('Brushed cotton', (u,v)=>{const p=shell(u,v,true);p.shade=.91-.23*smooth(v,.62,.8)-.18*bell((abs(u)-.9)/.04);return p},fleece)
 panel('Cotton duck', (u,v)=>{
  const p=shell(u,v)
  p.shade=.94-.26*bell((abs(u)-.48)/.14)*smooth(v,.18,.5)-.21*smooth(v,.68,.95)
  return p
 },canvas)
 for(const s of [-1,1]){
  const edge=(v,dy=0)=>shell(s,v*.756).add(vec(0,dy,0))
  line('Facing',t=>edge(t),5.3,ink)
  line('Zip tape',t=>edge(t,-2),3.8,0x5c5146)
  line('Metal teeth',t=>edge(t,-5),1.55,0xdac8a5)
  line('Lockstitch',t=>shell(s*.979,t*.756).add(vec(0,-1,0)),.64,0x54483e)
  const teeth=[]
  for(let j=0;j<72;j++){
   const p=edge(j/72,-6)
   teeth.push(new T.BoxGeometry(4.8,1.3,1.75).translate(p.x,p.y,p.z))
  }
  piece('Zip teeth',mergeGeometries(teeth),0x463f39)
  line('Welt',t=>shell(s*(.74+.087*t),.255+.122*t).add(vec(-2*s,-2,0)),5,ink)
  line('Welt fold',t=>shell(s*(.74+.087*t),.255+.122*t).add(vec(-4*s,-5,0)),3.6,canvas)
  for(let i=0;i<2;i++)line('Tension fold',t=>shell(s*(.64+.24*t),.31+.039*i-.066*t+.01*sin(t*PI)).add(vec(-s,-1,0)),.8,0x635649)
 }
 for(const v of [0,.061,.072])line('Band seam',t=>shell(2*t-1,v),v===0?1.75:.85)
 line('Rib binding',t=>shell(2*t-1,.009,true),2.5,0x847566)
 // Front and back yokes.
 for(const v of [.511,.525]){
  line('Shoulder yoke',t=>shell((t-.5)*.68,v+.048*abs(t-.5)).add(vec(0,1,0)),v===.511?1.4:.68,0x372e2b)
 }
 for(const s of [-1,1]){
  line('Chest yoke',t=>shell(s*(.663+.332*t),.585-.047*t).add(vec(-s,-1,0)),1.02,0x574937)
 }
 // Follow the jacket across the shoulders, then bridge the zip with
 // the folded front of the sweatshirt. Keep the hem above the teeth.
 const hem=u=>{
  const q=abs(u),s=Math.sign(u)
  const edge=t=>{
   const v=.706+.178*smooth(t,0,.47)-.128*smooth(t,.624,.831)
   const a=.68*t+.27*t**3+.302*smooth(t,.3,.84)
   const p=shell(s*a,v)
   const front=smooth(t,.64,.8)
   return p.add(vec(-s*2*sin(t*PI),4*cos(t*PI)-4*front,4+3*front))
  }
  const join=.8125
  if(q<=join)return edge(q)
  const p=edge(join),t=(q-join)/(1-join)
  // Set the turn on the cotton underneath, letting the first few
  // stitches clear the zipper facing before they settle on the chest.
  const inner=shell(s*(1-.154*(1-t)),.682+.07*(1-t)**2,true)
  const turn=inner.add(vec(0,-3.2,0))
  return p.lerp(turn,smooth(t,0,.42)).setX(turn.x)
 }
 const hood=(u,v)=>{
  const a=PI*u,c=cos(a),w=-sin(a)
  // The nape comes forward over the keyboard.
  const top=vec(66*w,-97+66*c+(standing?13+3*c:0),1123+26*c+5*w*w+2*w)
  const p=hem(u).lerp(top,v)
  const fold=sin(v*PI),curl=sin(3*PI*v+.65*w)*fold
  const front=smooth(abs(u),.6,.94)
  p.x+=w*(11*fold+3*curl)
  p.y+=c*((31-15*front)*fold+4*curl)+3*w*fold
  p.z+=fold*(18-15*front)+2*curl
  p.shade=.65+.29*v+.064*sin(PI*3*v)
  return p
 }
 panel('Hood • drape',hood,fleece)
 panel('Hood • lining',(u,v)=>{
  const p=hood(u,1)
  return p.add(vec(5*sin(PI*u)*v,-5*cos(PI*u)*v,-9*v))
 },0x988978,96,5)
 const trim=(v,r,color)=>line('Hood • binding',t=>hood(t*2-1,v),r,color,120)
 line('Rear hood seam',t=>hood(0,t).add(vec(0,1.5,0)),.95,0x584e45)
 trim(1,4.6,ink);trim(.975,4,fleece)
 line('Hood • hem',t=>hem(2*t-1),1.6,ink,180)
 trim(.9,.68,0x847767)
 for(const s of [-1,1]){
  line('Hood • crease',t=>hood(s*(.04+t*.38),.18+.36*t+.076*sin(PI*t)).add(vec(-s*.9,1,0)),.78,0x645647)
  const knot=hood(.952*s,.49)
  const loop=t=>knot.clone().add(vec(5*cos(t*2*PI),-2,5*sin(t*2*PI)))
  line('Grommet',loop,1.9,ink,25)
  const string=t=>knot.clone().add(vec(s*(3*sin(t*6)+1.8*t),-6-15*sin(t*PI)+7*t*t-14*smooth(t,0,.12)*(1-smooth(t,.29,.54)),-t*(154+s*13)))
  line('Drawstring',string,3.7,ink)
  line('Drawstring',t=>string(t).add(vec(0,-1.55,0)),2.65,fleece)
  line('Drawstring',t=>string(.935+.065*t),4,0x433d39)
 }
 return (breath,l,r,swing)=>{
  for(const {a,base,cord} of pieces){
   for(let i=0;i<base.length;i+=3){
    const x=base[i],y=base[i+1],z=base[i+2]
    const w=smooth(z,.57,.97)*(1-smooth(z,1.04,1.18))
    const reach=w*smooth(abs(x),.04,.18)*(x<0?r:l)
    a.array[i]=x+x*w*.008*breath+(cord?swing*smooth(1.06-z,0,.16):0)
    a.array[i+1]=y+w*(y<0?-.0027:.0013)*breath+reach
    a.array[i+2]=z+w*.002*breath-.25*reach
   }
   a.needsUpdate=true
  }
 }
}

// The arrival asset flattens the Blender objects into a single indexed
// stream. Keep the hands, cuffs and arm animation, replacing only the
// garment panels and ear islands from this cut of the bind pose.
export function dressStanding(g){
 const {position:p,color,skinIndex:j,skinWeight:w}=g.attributes
 if(p.count<195116||j.getX(81852)!==4||j.getX(83812)!==4||j.getX(158674)!==4)return
 const removed=[[1058,16707],[26969,29538],[39800,65700],[81852,82596],[83812,84556],[190918,195116]]
 const faces=[]
 for(let i=0;i<g.index.count;i+=3){
  const k=g.index.array[i]
  if(!removed.some(([lo,hi])=>k>=lo&&k<hi))faces.push(k,g.index.array[i+1],g.index.array[i+2])
 }
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  if(i>=158674&&i<190918&&j.getX(i)===4){
   p.setXYZ(i,x*.935,(y+.034)*.953-.034,z-.004)
  }
  if((i>=65700&&i<80820)||(i>=85788&&i<86292)){
   const fit=smooth(z+.18*(y+.032),1.637,1.67)
   p.setXYZ(i,x*(1-.105*fit),y-(y+.034)*.103*fit,z-.009*fit)
  }
  if((i>=16707&&i<19333)||(i>=29538&&i<32164)){
   color.setXYZ(i,.462,.381,.283)
   const a=smooth(z,1.24,1.45)
   p.setXYZ(i,x*(1-.046*a),y,z+.011*a)
  }
 }
 const extra=new T.Group()
 wardrobe(extra,true)
 for(const s of [-1,1]){
  const ear=pinna(s)
  ear.position.set(s*.079,-.018,1.614)
  extra.add(ear)
 }
 extra.updateMatrixWorld(true)
 const arrays={}
 let count=p.count
 extra.traverse(m=>{if(m.isMesh)count+=m.geometry.attributes.position.count})
 for(const [key,a] of Object.entries(g.attributes)){
  const array=new a.array.constructor(count*a.itemSize)
  array.set(a.array)
  arrays[key]=new T.BufferAttribute(array,a.itemSize,a.normalized)
 }
 let index=p.count
 const pt=vec(),shade=new T.Color()
 extra.traverse(m=>{
  if(!m.isMesh)return
  const geo=m.geometry,attr=geo.attributes,ear=m.parent.name==='Pinna'
  for(const i of geo.index.array)faces.push(index+i)
  for(let i=0;i<attr.position.count;i++,index++){
   pt.fromBufferAttribute(attr.position,i).applyMatrix4(m.matrixWorld)
   if(!ear){
    // Unbend the seated waist and restore the standing spine.
    const lift=smooth(pt.z,.53,1.11)
    pt.y+=.061*lift
    pt.z+=.34+.011*lift
   }
   arrays.position.setXYZ(index,pt.x,pt.y,pt.z)
   shade.copy(m.material.color)
   if(attr.color)shade.multiply(new T.Color().fromBufferAttribute(attr.color,i))
   arrays.color.setXYZ(index,shade.r,shade.g,shade.b)
   const a=smooth(pt.z,.93,1.18),b=smooth(pt.z,1.19,1.34)
   arrays.skinIndex.setXYZW(index,ear?4:0,1,2,0)
   arrays.skinWeight.setXYZW(index,ear?1:1-a,ear?0:a-b,ear?0:b,0)
  }
  geo.dispose();m.material.dispose()
 })
 for(const [key,a] of Object.entries(arrays))g.setAttribute(key,a)
 g.setIndex(faces)
}
