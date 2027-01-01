import * as T from 'three'

// Smooth corrections in the neutral seated hand's coordinates, in mm.
// Apply the same field to both hands and to the ink laid over the skin.
const digits=[[57,41,514],[79,63,526],[101,86,524],[121,112,508]]
export function shapeThumb(points,tint){
 const bell=(v,width)=>Math.exp(-(v*v)/(width*width))
 for(let i=0;i<points.length;i+=3){
  const side=Math.sign(points[i])
  const x=side*points[i]*1000,y=-points[i+1]*1000,z=points[i+2]*1000
  // Shape the spaces between knuckles and taper the distal phalanges.
  // Fade before the pads so the recorded key contacts stay put.
  if(y>397&&x>29){
   let flush=0
   for(const [base,tip,end] of digits){
    const u=T.MathUtils.clamp((y-445)/(end-445),0,1)
    const radial=x-T.MathUtils.lerp(base,tip,u)
    const ridge=bell(radial,8)*bell(y-446,15)*bell(z-834,9)
    const taper=bell(radial,10)*bell(y-end+17,14)*T.MathUtils.smoothstep(end-y,6,12)
    points[i]-=side*.000132*radial*taper
    points[i+2]+=.00125*ridge
    flush+=ridge+.54*bell(radial,10)*bell(y-478,7)
   }
   if(tint){
    tint.array[i+1]*=1-.14*flush
    tint.array[i+2]*=1-.18*flush
   }
  }
  if(x>96||y<334||y>483)continue
  // Let the lower pad sweep into a thinner, curved dorsal web.
  const saddle=bell(x-45,12)*bell(y-421,14)
  points[i+1]+=.002*saddle*Math.tanh((810-z)/6)
  points[i]-=side*.0014*saddle*bell(z-819,9)
  const palm=bell(x-54,21)*bell(y-403,24)
  const web=bell(x-43,13)*bell(y-431,15)*bell(z-810,19)
  const root=bell(x-57,17)*bell(y-382,13)*bell(z-811,22)
  const knuckle=bell(x-35,11)*bell(y-400,11)*bell(z-803,15)
  // Flatten the abrupt step at the carpometacarpal joint, then carry a
  // soft saddle from the thenar pad to the first web space.
  points[i]+=side*(-4.7*root+2.3*knuckle-1.8*web)*.001
  points[i+1]+=(2.9*root+1.4*knuckle-6.5*web)*.001
  points[i+2]+=(palm*(1.4+3.3*Math.tanh((z-807)/7))+1.8*web)*.001
 }
}

// Seated wrist sections measured in the watch frame, at rest and at full
// thumb flexion. Keep the two runs distinct around the asymmetric wrist.
export const wristBand={
 inner:[[22.6,24],[24,18.4],[26.5,12.4],[30.8,6],[33.2,-3],[33.4,-10],[32,-17],[29.1,-23.3],[24,-28.8],[14,-33.8],[0,-34]],
 outer:[[22.6,24],[23.9,19.2],[26,14.2],[30,8.4],[32.6,1],[33.2,-6],[32.6,-12],[30,-18.4],[24,-23.6],[17,-27.6],[9,-31.5],[0,-34]],
 clasp:-35.1,links:24
}
export function fitMount(m){
 return new T.Matrix4().set(...m.flat())
  .multiply(new T.Matrix4().makeRotationX(Math.PI/2))
  .multiply(new T.Matrix4().makeTranslation(.008/1.17,.006/1.17,-.001/1.17))
  .multiply(new T.Matrix4().makeRotationZ(-.22))
  .scale(new T.Vector3().setScalar(1.065/1.17))
}

// Compress the soft underside slightly under the links and shade the contact.
// The watch frame is in metres. Its hardware is specified in millimetres.
export function seatBracelet(points,mount){
 const matrix=fitMount(mount),inv=matrix.clone().invert()
 const p=new T.Vector3(),colors=new Float32Array(points.length).fill(1)
 const [inner,outer]=[wristBand.inner,wristBand.outer].map(path=>path.map(([z,y])=>({
  angle:Math.atan2(z,y+6),radius:Math.hypot(z,y+6)
 })))
 for(let i=0;i<points.length;i+=3){
  p.fromArray(points,i).applyMatrix4(inv).multiplyScalar(1000)
  const width=Math.abs(p.x),angle=Math.atan2(Math.abs(p.z),p.y+6)
  if(width>29)continue
  const half=T.MathUtils.smoothstep(angle,.58,1.19)
  const edge=17.3-8*half
  const shade=.36*(1-T.MathUtils.smoothstep(width,edge-2,edge+6))
  colors[i]=1-shade*.84;colors[i+1]=colors[i+2]=1-shade
  const path=p.z<0?inner:outer
  const j=path.findIndex(b=>b.angle>=angle)
  if(j<=0)continue
  const a=path[j-1],b=path[j]
  const limit=T.MathUtils.lerp(a.radius,b.radius,(angle-a.angle)/(b.angle-a.angle))-1.95
  const r=Math.hypot(p.z,p.y+6)
  const squeeze=Math.max(0,r-limit)*(1-T.MathUtils.smoothstep(width,edge,edge+8))
  if(squeeze>0){
   p.z*=1-squeeze/r
   p.y=(p.y+6)*(1-squeeze/r)-6
   p.multiplyScalar(.001).applyMatrix4(matrix).toArray(points,i)
  }
 }
 return new T.BufferAttribute(colors,3)
}

// Anchor a tapered ink stroke to the same skin triangles throughout the curl.
export function thumbFold(mesh,side){
 const geo=mesh.geometry,skin=geo.attributes.position
 const ray=new T.Raycaster(),samples=[],tri=[]
 const sign=side==='L'?1:-1
 const down=new T.Vector3(0,0,-1)
 for(let i=0;i<=16;i++){
  const t=i/16
  const x=sign*(65-19*t-3*Math.sin(Math.PI*t)),y=-390-35*t
  const w=.43*Math.sin(Math.PI*t)
  for(const u of [-w,w]){
   ray.set(new T.Vector3((x+u)*.001,y*.001,.9),down)
   const hit=ray.intersectObject(mesh,false)[0]
   if(!hit)throw new Error("Missing thumb fold surface "+side)
   const {a,b,c}=hit.face
   samples.push({a,b,c,weights:hit.barycoord})
  }
  const k=2*i
  if(i)tri.push(k-2,k-1,k,k,k-1,k+1)
 }
 const g=new T.BufferGeometry(),v=new T.BufferAttribute(new Float32Array(samples.length*3),3)
 g.setAttribute('position',v);g.setIndex(tri)
 const line=new T.Mesh(g,new T.MeshBasicMaterial({color:0x372a22,side:T.DoubleSide}))
 line.name='Thumb fold.'+side;line.frustumCulled=false
 mesh.add(line)
 return ()=>{
  for(let i=0;i<samples.length;i++){
   const {a,b,c,weights:w}=samples[i]
   for(let j=0;j<3;j++)v.array[i*3+j]=skin.array[3*a+j]*w.x+skin.array[3*b+j]*w.y+skin.array[3*c+j]*w.z+(j===2?.00018:0)
  }
  v.needsUpdate=true
 }
}

// The sleeve is exported as 21 pattern rings from wrist (0) to shoulder (20)
// followed by subdivision vertices. Map each vertex to its station on that
// anatomical centreline so the wrist transform stays rigid across the forearm
// and blends only around the elbow.
export function sleeveCurve(rest){
 const curve=[]
 for(let i=0;i<21;i++){
  let x=0,y=0,z=0
  for(let j=0;j<32;j++){
   const k=(i*32+j)*3
   x+=rest[k];y+=rest[k+1];z+=rest[k+2]
  }
  curve.push(new T.Vector3(x/32,y/32,z/32))
 }
 return curve
}
export function armSkin(rest,curve){
 const weights=new Float32Array(rest.length/3),lag=new Float32Array(weights.length)
 for(let i=0;i<weights.length;i++){
  const px=rest[i*3],py=rest[i*3+1],pz=rest[i*3+2]
  let best=Infinity,u=0
  for(let j=0;j<curve.length-1;j++){
   const a=curve[j],b=curve[j+1]
   const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
   const t=T.MathUtils.clamp(((px-a.x)*dx+(py-a.y)*dy+(pz-a.z)*dz)/(dx*dx+dy*dy+dz*dz),0,1)
   const ex=px-a.x-t*dx,ey=py-a.y-t*dy,ez=pz-a.z-t*dz
   const d=ex*ex+ey*ey+ez*ez
   if(d<best){best=d;u=j+t}
  }
  weights[i]=1-T.MathUtils.smoothstep(u,11.2,15.6)
  lag[i]=T.MathUtils.smoothstep(u,11,13)*(1-T.MathUtils.smoothstep(u,15.5,18.8))
 }
 return {weights,lag}
}
