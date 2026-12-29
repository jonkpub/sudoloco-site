import {T,add,group,flat,cyl,paint,top,panel,camera,mat} from './kit.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Everything except the light on the wet paving stays behind the failed lintel.
// Keep a separate random stream so this does not change the street choreography.
export function wreckage(road,live,pulse){
 const root=group(road,'Anomaly • aftermath',-9,0,-10.18)
 const iron=group(root,'Charred masonry')
 let seed=13722
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const unit=new T.Vector3(0,1,0)
 const beam=(a,b,w,d,col)=>{
  const u=new T.Vector3(...a),v=new T.Vector3(...b).sub(u),m=u.addScaledVector(v,.5)
  const obj=flat(iron,...m,w,v.length(),d,col)
  obj.quaternion.setFromUnitVectors(unit,v.normalize())
 }
 const soot=0x16141b
 // Bent steel under the missing roof. The burst end exposes the cracked web.
 for(const [a,b] of [[[-2.59,4.02,-.53],[-1.15,3.4,-.44]],[[-1.15,3.4,-.44],[-.53,2.55,-.53]],[[.79,1.94,-.62],[1.87,3.03,-.84]],[[1.87,3.03,-.84],[2.37,3.14,-.77]]]){
  beam(a,b,.13,.071,0x32262a)
  for(const s of [-1,1])beam([a[0]+s*.071,a[1],a[2]],[b[0]+s*.071,b[1],b[2]],.027,.145,s<0?0x181319:0x866056)
 }
 for(let i=0;i<8;i++){
  const x=1.11+.123*i
  const path=[[x,1.9,-1.05],[x-.22+rand()*.32,2.27,-.86],[x+.15,2.46+rand()*.51,-.82],[x+.18+rand()*.37,2.43+rand()*.86,-.86]]
  for(let j=1;j<path.length;j++)beam(path[j-1],path[j],.017,.017,i%3?0x251a1e:0x774537)
 }
 // Hanging insulation, exposed copper and spalled holes in the surviving wall.
 for(let i=0;i<13;i++){
  const x=-2.73+rand()*.34,y=1.02+rand()*2.88,r=.013+rand()*.044
  const hole=flat(iron,x,y,.13,r,r*1.32,.026,soot)
  hole.rotation.z=rand()*2
  beam([x,y,.141],[x-.06+rand()*.1,y-.085-r,.141],.011,.017,0x302830)
 }
 for(let i=0;i<9;i++){
  const x=-2.64+i*.15,h=2.69+rand()*1.05
  const path=[[x,3.94,-.28],[x-.07,3.67,-.29],[x+.09,h,-.25],[x+.04,h-.08,-.29]]
  for(let j=1;j<path.length;j++)beam(path[j-1],path[j],.016,.016,j===3?0xb66438:soot)
 }
 const char=paint(384,256,(q,w,h)=>{
  q.translate(w/2,h/2);q.scale(1,h/w)
  const g=q.createRadialGradient(0,0,2,0,0,w*.5)
  g.addColorStop(0,'#08050aff');g.addColorStop(.67,'#110e18eb');g.addColorStop(1,'#180f1100')
  q.fillStyle=g;q.fillRect(-w/2,-w/2,w,w)
  for(let k=0;k<430;k++){
   q.rotate(rand()*6.28);q.fillStyle=k%2?'#1a090a55':'#08050c82'
   q.fillRect(rand()*w*.39,0,rand()*w*.115,1+rand()*9)
  }
 },true)
 top(root,-1.04,.114,-.56,2.32,1.42,char,'Charred apron')
 top(root,2.15,1.949,-1.15,1.59,2.22,char,'Scorched mezzanine')
 panel(root,-1.63,2.4,-2.721,2.39,1.95,char,'Blast shadow')
 // Faceted chunks have a cinder edge facing the heat and a cold, cracked back.
 const rock=new T.DodecahedronGeometry(1,0)
 const ash=[0x17141c,0x292028,0x3a3540,0x55515b,0x483b39,0x221d26]
 for(let i=0;i<125;i++){
  const upper=i<66
  const x=upper?1.59+rand()*1.12:rand()*4.7-2.38
  const y=upper?1.947:.11,z=-.27-rand()*(upper?1.77:.47),r=.026+rand()**2*.185
  const shape=add(iron,new T.Mesh(rock,mat(ash[i%ash.length])),x,y+.35*r,z)
  shape.scale.set(r,.42*r,.79*r)
  shape.rotation.set(rand()-.5,rand()*4,.43-rand())
  if(i%4===0)flat(iron,x,y+.89*r,z,r*.72,.016,.026,i%8?0xfb6431:0x9c341d).rotation.y=i
 }
 // Scalloped smoke gets thinner as the wind takes it up and to the left.
 const smoke=paint(128,128,q=>{
  for(let i=0;i<21;i++){
   const x=36+rand()*56,y=36+rand()*56,r=16+rand()*20
   const g=q.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,'#100e16bb');g.addColorStop(.6,'#27242d82');g.addColorStop(1,'#29283000')
   q.fillStyle=g;q.fillRect(x-r,y-r,r*2,r*2)
  }
 },true)
 smoke.side=T.DoubleSide
 const glow=paint(192,192,q=>{
  const g=q.createRadialGradient(96,96,0,96,96,96)
  g.addColorStop(0,'#ff9f4fed');g.addColorStop(.23,'#f45620a8');g.addColorStop(.61,'#ff3d153b');g.addColorStop(1,'#ff270000')
  q.fillStyle=g;q.fillRect(0,0,192,192)
 },true)
 glow.blending=T.AdditiveBlending
 const rain=paint(128,384,q=>{
  for(let k=0;k<540;k++){
   const v=rand(),x=rand()-.5
   q.globalAlpha=(1-v)**.81*(1-2*Math.abs(x))*.74
   q.fillStyle=k%4?'#fc5717':'#ffb347'
   q.fillRect(52+x*98,384*v,7+rand()*25,1+rand()*3)
  }
 },true)
 rain.blending=T.AdditiveBlending
 // Two open metal drums and the collapsed slab are still burning.
 const sources=[[-1.12,.14,-.419,1],[2.28,1.95,-.472,.91],[1.06,1.961,-1.59,.57]]
 for(const [j,[x,y,z,s]] of sources.entries()){
  const tag='Aftermath '+j
  const drum=j<2,H=drum?.504*s:0
  if(drum){
   const ring=(r,d,h,col)=>cyl(iron,x,y+d*s,z,r*s,h*s,col)
   ring(.174,.246,.491,0x241d23)
   for(const d of [.027,.156,.367,.48])ring(.188,d,.029,0x100f17)
   for(const d of [.169,.38,.497])ring(.185,d,.009,0x99533b)
   ring(.154,.501,.012,0xff8e23)
   for(let k=0;k<18;k++){
    const a=k*6.283/18
    const rib=flat(iron,x+.174*s*Math.sin(a),y+.258*s,z+.174*s*Math.cos(a),.017,.426*s,.012,k%3===1?0x503a32:0x151119)
    rib.rotation.y=a
   }
   for(let k=0;k<6;k++){
    const a=1.047*k
    beam([x,y+.41*s,z],[x+.147*Math.sin(a),y+H+.073+rand()*.13,z+.147*Math.cos(a)],.042,.032,0x412822)
   }
  }
  const flicker=t=>.94+.15*Math.sin(12.8*t+4*j)+.094*Math.sin(28*t+5*j)+.086*Math.sin(4*t+j)
  const bed=y+H
  const splash=top(root,x,y+(drum?.014:.057),z,1.64*s,1.56*s,glow.clone(),tag+' bounce')
  pulse(splash,t=>.85*flicker(t))
  const light=panel(root,x,bed+.18*s,z+.18,1.83*s,1.97*s,glow.clone(),tag+' flare')
  pulse(light,t=>.72*flicker(t))
  if(drum){
   const glint=top(root,x,.115,-.265,1.44*s,2.66,glow.clone(),tag+' pavement')
   pulse(glint,t=>.74*flicker(t))
   const mirror=top(root,x,.016,2.33,.98,2.18,rain.clone(),tag+' reflection')
   pulse(mirror,t=>.59*flicker(t))
  }
  // Build a small, closed-sided flame volume. The base stays put while
  // successively higher rings trail the moving thermal, tapering to a tip.
  const geometry=new T.BufferGeometry(),indices=[],colors=[],tongues=[]
  const sides=7,levels=7
  for(let k=0;k<8;k++){
   const a=k*2.4,r=k?.118:0
   tongues.push([r*Math.cos(a),r*Math.sin(a),k?.24+rand()*.27:.68,k?.068:.115,rand()*6.28])
   for(let i=0;i<=levels;i++){
    const color=new T.Color([0xffae31,0xffef91,0xffdc55,0xffac29,0xff771c,0xff5021,0xe72a14,0xb8210e][i])
    for(let m=0;m<sides;m++){
     const at=colors.length/3,next=at+1-(m===sides-1?sides:0)
     colors.push(...color)
     if(i<levels)indices.push(at,next,at+sides,at+sides,next,next+sides)
    }
   }
  }
  geometry.setIndex(indices)
  const position=new T.BufferAttribute(new Float32Array(colors.length),3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',position)
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.36,0),.76)
  const fire=add(root,new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})),x,bed-.011,z,tag+' flame')
  fire.scale.setScalar(s)
  const smokeCards=[]
  for(let k=0;k<5;k++)smokeCards.push(panel(root,x,bed,z,1,1,smoke.clone(),tag+' smoke '+k))
  live(fire,t=>{
   let n=0
   for(const [dx,dz,h,width,p] of tongues)for(let i=0;i<=levels;i++){
    const f=i/levels,key=t*11+p-f*5
    const rad=width*(1-f**1.32)*(1+.18*Math.sin(key*1.64))
    const X=dx+f*(.079*Math.sin(key)-.103*f)
    const Y=f*h*(1+.21*Math.sin(t*10+p)+.09*Math.sin(19*t+p))
    const Z=dz+f*.043*Math.cos(.71*key)
    for(let m=0;m<sides;m++)position.setXYZ(n++,X+rad*Math.sin(6.283*m/sides),Y,Z+rad*Math.cos(6.283*m/sides))
   }
   position.needsUpdate=true
   for(let k=0;k<smokeCards.length;k++){
    const card=smokeCards[k],u=((t*.31+k/5+.17*j)%1+1)%1
    card.position.set(x+s*(.15*Math.sin(9*u+j)-1.05*u*u),bed+.28*s+u*2.6*s,z-.37*u)
    card.quaternion.copy(camera.quaternion)
    card.rotateZ(u*.68+k*2.402)
    card.scale.setScalar(s*(.51+1.63*u))
    card.material.opacity=.44*Math.sin(Math.PI*u)**.62
   }
  })
 }
 // Flight paths of individual flakes in a single draw.
 const sparks=new T.BufferGeometry(),seedlings=[],tints=[]
 for(let i=0;i<69;i++){
  seedlings.push([rand(),rand(),rand(),rand()])
  tints.push(...new T.Color(i%3?0xff8c29:0xffe699))
 }
 const pts=new T.BufferAttribute(new Float32Array(tints.length),3).setUsage(T.DynamicDrawUsage)
 sparks.setAttribute('position',pts);sparks.setAttribute('color',new T.Float32BufferAttribute(tints,3))
 sparks.boundingSphere=new T.Sphere(new T.Vector3(0,2,0),5)
 const ashLight=add(root,new T.Points(sparks,new T.PointsMaterial({vertexColors:true,size:.022,transparent:true,blending:T.AdditiveBlending,depthWrite:false})),0,0,0,'Aftermath • flying coals')
 live(ashLight,t=>{
  seedlings.forEach(([a,b,c,d],i)=>{
   const j=i%3,[x,y,z,s]=sources[j],u=((a+t*(.56+b*.7))%1+1)%1
   pts.setXYZ(i,x+(d-.5)*.24+.119*Math.sin(t*6+a*35)*u-u*u*(.24+.79*d),y+s*((j<2?.56:.1)+u*(.29+2*c)),z+(c-.5)*.28-.11*u)
  })
 })
 // Submit all cold debris together, independently of the live flame geometry.
 const pieces=iron.children.map(o=>{
  o.updateMatrix()
  const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
  g.applyMatrix4(o.matrix);g.deleteAttribute('normal');g.deleteAttribute('uv')
  const col=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<col.length;i+=3)o.material.color.toArray(col,i)
  g.setAttribute('color',new T.BufferAttribute(col,3))
  return g
 })
 iron.clear()
 add(iron,new T.Mesh(mergeGeometries(pieces),new T.MeshBasicMaterial({vertexColors:true})),0,0,0,'Embers • collapsed steel')
}
