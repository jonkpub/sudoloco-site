import * as T from 'three'
const vec=(...a)=>new T.Vector3(...a)
const ink=0x261f21

// Ear coordinates in millimetres, posterior and superior in the local plane.
export function pinna(sign){
 const group=new T.Group()
 group.name='Pinna'
 group.scale.set(sign*.001,.001,.001)
 function curve(points,closed=false){
  return new T.CatmullRomCurve3(points.map(a=>vec(...a)),closed)
 }
 function surface(g,color){
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color,side:T.DoubleSide}))
  group.add(m)
  return m
 }
 const rim=curve([[5,-13,4],[7,-16,17],[10,-10,26],[12,1,30],[13,12,27],[14,17,19],[14,16,9],[13,11,-2],[12,6,-11],[10,3,-22],[8,-3,-27],[6,-10,-25],[5,-12,-18],[6,-10,-9]],true)
 const coords=[],faces=[],shades=[]
 // Return behind the helix, rolled outer rim, triangular fossa and conchal bowl.
 for(const [scale,depth,tone] of [[.01,-17,.54],[.75,-13,.6],[.97,-6,.78],[1,-2,.92],[.98,0,1],[.89,1,1],[.77,-1,.92],[.70,-4,.71],[.53,-3,.86],[.38,-6,.64],[.01,-8,.43]]){
  for(let j=0;j<64;j++){
   const p=rim.getPoint(j/64),k=coords.length/3
   const lobe=T.MathUtils.smoothstep(-p.z,9,24)
   coords.push(p.x+depth*(1-.6*lobe),p.y*scale-3*(1-scale),p.z*scale-2*(1-scale))
   const a=tone+(1-tone)*lobe*.77
   shades.push(a,a*.85,a*.71)
   if(k>=64){const n=j===63?k-63:k+1;faces.push(k-64,n-64,k,k,n-64,n)}
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
 g.setAttribute('color',new T.Float32BufferAttribute(shades,3))
 g.setIndex(faces);g.computeVertexNormals()
 surface(g,0xffffff).material.vertexColors=true
 const line=(pts,r=.68,c=ink)=>surface(new T.TubeGeometry(curve(pts),36,r,7),c)
 line(Array.from({length:39},(_,j)=>rim.getPoint(.025+j*.022).toArray()),.83)
 line([[9,-12,9],[11,-12,18],[13,-5,24],[15,6,24],[15,12,18],[15,11,10],[14,8,5]],.81)
 line([[11,-9,-16],[12,-2,-11],[13,3,-5],[14,5,5],[13,3,13],[10,0,16]],2.15,0xe9cbb1)
 line([[14,4,7],[13,6,13],[11,8,16]],1.38,0xe9cbb1)
 line([[12,-6,-14],[14,0,-10],[15,3,-3],[16,3,5],[15,0,10]],.58)
 line([[10,-10,6],[10,-5,5],[10,-2,2],[10,-4,-3],[10,-8,-6]],1.8,0x664539)
 line([[8,-13,3],[10,-9,0],[10,-9,-4],[8,-12,-7]],2.8,0xffefd9)
 return group
}
export function fitEars(model,moving){
 const pairs=[]
 for(const s of [-1,1]){
  const id=s===1?'.L':'.R'
  for(const n of ['Auricle','Helix','Concha'])model.getObjectByName(n+id).visible=false
  const part=moving.find(p=>p.name==='Auricle'+id)
  const ear=pinna(s),v=part.position
  const extreme=(d,sign=1)=>{
   let best=0
   for(let j=1;j<v.count;j++)if(sign*v.getComponent(j,d)>sign*v.getComponent(best,d))best=j
   return best
  }
  const ids=[extreme(1),extreme(2),extreme(0,s)]
  const basis=()=>{
   const a=vec().fromBufferAttribute(v,ids[0]),u=vec().fromBufferAttribute(v,ids[1]).sub(a).normalize()
   const w=u.clone().cross(vec().fromBufferAttribute(v,ids[2]).sub(a)).normalize()
   return new T.Matrix4().makeBasis(u,w.clone().cross(u),w).setPosition(a)
  }
  ear.position.set(s*.079,-.144,1.248)
  ear.updateMatrix();ear.matrixAutoUpdate=false
  const local=basis().invert().multiply(ear.matrix)
  model.add(ear)
  pairs.push(()=>{ear.matrix.multiplyMatrices(basis(),local);ear.matrixWorldNeedsUpdate=true})
 }
 return ()=>pairs.forEach(f=>f())
}
