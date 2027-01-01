import * as T from 'three'

// Project the pattern onto the cut garment once. Keep triangle coordinates
// instead of projecting each frame so every stitch travels with its panel.
export function stitching(model){
 const verts=[],faces=[],ray=new T.Raycaster()
 const vec=(...p)=>new T.Vector3(...p)
 function stroke(name,axis,fn,width,steps=26,dashed=false){
  const surface=model.getObjectByName(name)
  const flat=new T.Mesh(surface.geometry,surface.material)
  let prev=false
  for(let j=0;j<=steps;j++){
   const u=j/steps,pt=fn(u)
   const lead=vec(...fn(u+.001)).sub(vec(...fn(u-.001))).normalize()
   const across=lead.cross(axis).normalize()
   const w=width*(dashed?1:Math.sin(u*Math.PI)**.45)
   const start=verts.length
   for(const side of [-1,1]){
    const o=vec(...pt).addScaledVector(across,w*side)
    ray.set(o,axis)
    const hit=ray.intersectObject(flat,false)[0]
    if(!hit)break
    verts.push({attr:surface.geometry.attributes.position,face:hit.face,w:hit.barycoord,axis})
   }
   const valid=verts.length===start+2
   if(prev&&valid&&(!dashed||j%2))faces.push(start-2,start-1,start,start,start-1,start+1)
   prev=valid
  }
 }
 for(const s of [-1,1]){
  const sleeve=s>0?'Sleeve.L':'Sleeve.R',axis=vec(-s,0,0)
  stroke(sleeve,axis,u=>[.45*s,-.145+.122*u,.98+.051*Math.sin(u*Math.PI)+.018*u],.0017)
  stroke(sleeve,axis,u=>[.45*s,-.132+.10*u,.98+.041*Math.sin(u*Math.PI)+.018*u],.00065,28,true)
  stroke(sleeve,axis,u=>[.45*s,-.135+.098*u,.858-.062*u+.003*s],.0015)
  stroke(sleeve,axis,u=>[.45*s,-.137+.055*u,.846-.038*u],.001)
  stroke(sleeve,axis,u=>[.45*s,-.132+.077*u,.783-.018*Math.sin(Math.PI*u)-.019*u],.00115)
 }
 const geo=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(verts.length*3),3)
 geo.setAttribute('position',pos);geo.setIndex(faces)
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x302725,side:T.DoubleSide}))
 mesh.name='Canvas • seams and pressure folds';mesh.frustumCulled=false
 model.add(mesh)
 return ()=>{
  let index=0
  for(const {attr,face,w,axis} of verts){
   const {a,b,c}=face,v=attr.array
   for(let d=0;d<3;d++)pos.array[index++]=w.x*v[3*a+d]+w.y*v[3*b+d]+w.z*v[3*c+d]-axis.getComponent(d)*.0006
  }
  pos.needsUpdate=true
 }
}
