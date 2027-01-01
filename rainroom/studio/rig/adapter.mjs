// Offline bridge from the Blood pattern compiler to Three and meshoptimizer.
// Four non-normalised bytes store the part id and the signed drape field.
import {readFileSync} from 'node:fs'
export function assemble(T,standingProfile,pinna){
 const raw=readFileSync('rig/target/cut.bin')
 const n=raw.readUInt32LE(),size=raw.readUInt32LE(4)
 const packed=8+28*n
 if(size%3||packed+size*4!==raw.length)throw Error('Invalid rig pattern')
 const ears=[]
 for(const side of [-1,1]){
   const ear=pinna(side)
   ear.position.set(side*.079,-.018,1.614)
   ear.updateMatrixWorld(true)
   ear.traverse(o=>{if(o.isMesh)ears.push(o)})
 }
 const count=n+ears.reduce((v,o)=>v+o.geometry.attributes.position.count,0)
 const g=new T.BufferGeometry()
 const attr=(name,Type,d,normalize=false)=>{
   const a=new T.BufferAttribute(new Type(count*d),d,normalize)
   g.setAttribute(name,a)
   return a
 }
 const p=attr('position',Float32Array,3)
 const color=attr('color',Float32Array,3)
 const bone=attr('skinIndex',Uint8Array,4)
 const weight=attr('skinWeight',Uint8Array,4,true)
 const pattern=attr('pattern',Uint8Array,4)
 const linear=Float32Array.from({length:256},(_,x)=>new T.Color(x/255,0,0).convertSRGBToLinear().r)
 for(let i=0,k=8;i<n;i++,k+=28){
   p.setXYZ(i,raw.readFloatLE(k),raw.readFloatLE(k+4),raw.readFloatLE(k+8))
   const ao=raw[k+15]/255
   color.setXYZ(i,linear[raw[k+12]]*ao,linear[raw[k+13]]*ao,linear[raw[k+14]]*ao)
   for(let j=0;j<4;j++){
     bone.array[i*4+j]=raw[k+16+j]
     weight.array[i*4+j]=raw[k+20+j]
     pattern.array[i*4+j]=raw[k+24+j]
   }
 }
 standingProfile(g)
 const idx=new Uint32Array(size+ears.reduce((a,o)=>a+o.geometry.index.count,0))
 idx.set(new Uint32Array(raw.buffer,raw.byteOffset+packed,size))
 let next=size,index=n
 const q=new T.Vector3(),shade=new T.Color(),tint=new T.Color()
 for(const mesh of ears){
   const {position, color:tones}=mesh.geometry.attributes
   for(const j of mesh.geometry.index.array)idx[next++]=index+j
   for(let i=0;i<position.count;i++,index++){
     q.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
     p.setXYZ(index,q.x,q.y,q.z)
     shade.copy(mesh.material.color)
     if(tones)shade.multiply(tint.fromBufferAttribute(tones,i))
     color.setXYZ(index,shade.r,shade.g,shade.b)
     bone.setX(index,4)
     weight.setX(index,1)
   }
 }
 g.setIndex(new T.BufferAttribute(idx,1))
 g.computeVertexNormals()
 return g
}
