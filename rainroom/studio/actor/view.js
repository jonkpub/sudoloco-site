// This module is resolved from the room's Three.js graph. Asset offsets and
// bone order come from the same offline cut used by the contact tests.
import {T,scene,group,flat,shadow,ink,milk} from '../kit.js'
import data from '../art/arrival.json' with {type:'json'}
import {drape} from 'studio:drape'

const view=([off,n],Type)=>new Type(window.roomGeometry,off,n/Type.BYTES_PER_ELEMENT)
export function arrival(mount){
 return function bind(){
   const root=group(scene,'Rowan arriving'),model=group(root,'Standing rig')
   model.rotation.x=-Math.PI/2
   model.scale.setScalar(1.56)
   const buffers=data.geometry,g=new T.BufferGeometry()
   function attr(key,Type,width=3,normalized=false){
     return new T.BufferAttribute(view(buffers[key],Type),width,normalized)
   }
   g.setAttribute('position',attr('position',Float32Array))
   g.setAttribute('normal',attr('normal',Int16Array,3,true))
   g.setAttribute('color',attr('color',Uint16Array,3,true))
   g.setAttribute('skinIndex',attr('bones',Uint8Array,4))
   g.setAttribute('skinWeight',attr('weights',Uint8Array,4,true))
   g.setIndex(attr('idx',Uint32Array,1))
   const bones=Array.from({length:data.count},()=>{
     const b=new T.Bone()
     b.matrixAutoUpdate=false
     model.add(b)
     return b
   })
   const rig=new T.Skeleton(bones)
   const surface=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,shadowSide:T.BackSide})
   const outline=new T.MeshBasicMaterial({color:ink,side:T.BackSide})
   outline.onBeforeCompile=s=>{
     s.vertexShader=s.vertexShader.replace('void main() {','attribute vec3 color; void main() {')
       .replace('#include <begin_vertex>','vec3 transformed = position + normal * ((pattern.x<.5?.00136:pattern.x>7.5?.00074:.00096)*smoothstep(.04,.20,color.r));')
   }
   function skin(material){
     const part=new T.SkinnedMesh(g,material)
     part.bind(rig,new T.Matrix4())
     part.frustumCulled=false
     model.add(part)
     return part
   }
   const mesh=skin(surface)
   mesh.castShadow=mesh.receiveShadow=true
   skin(outline)
   g.setAttribute('pattern',attr('pattern',Uint8Array,4))
   const fabric=drape(T,mesh,outline,view(data.weave,Uint8Array))
   const {matrix,scale}=data.bracelet
   bones[data.watch[0]].add(mount)
   mount.matrix.fromArray(matrix)
   mount.matrix.scale(new T.Vector3(scale,scale,scale))
   mount.matrixAutoUpdate=false
   const card=group(bones[data.hand[0]],'Apartment pass')
   card.scale.setScalar(1/1.56)
   card.quaternion.set(.5,.5,.5,.5)
   card.rotateX(.156)
   flat(card,0,0,0,.134,.084,.002,ink)
   for(const side of [-1,1]){
     flat(card,0,0,side*.0012,.131,.081,.0005,milk)
     flat(card,0,.018,side*.00155,.131,.013,.0003,ink)
     flat(card,-.042,-.013,side*.00155,.022,.016,.0003,0xc6a269)
   }
   const contact=group(scene,'Footfall shadows')
   const pads=[0,1].map(()=>{
     const p=shadow(contact,0,-1.167,0,.236,.465,.31)
     p.rotation.order='YXZ'
     return p
   })
   const fill=new T.PointLight(0xa5bbff,.38,6)
   fill.position.set(-1.9,2.78,10.86)
   scene.add(fill)
   return {root,model,mesh,bones,card,contact,pads,fill,fabric,
     clip:view(data.poses,Float32Array),roots:view(data.roots,Float32Array)}
 }
}
