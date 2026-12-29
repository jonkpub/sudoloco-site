// Reuse a single WASM bank for the static batches. Only the finished
// attributes escape this pass; resizing the bank can detach a WASM view.
export function batchWriter(T,M){
  let ptr=0,size=0
  function release(){
    if(ptr)M.blood_free(ptr,size)
    ptr=size=0
  }
  function write({mat,list,vertices:n,indices:m},keyboard){
    const lit=!!mat.isMeshLambertMaterial,painted=!mat.map
    const bytes=128+12*n*(1+lit+painted)+4*m
    if(bytes>size){
      release()
      size=Math.ceil(bytes/262144)*262144
      ptr=M.blood_alloc(size,8)>>>0
      if(!ptr||ptr+size>M.memory.buffer.byteLength)throw Error('Static geometry bank unavailable')
    }
    const mem=M.memory.buffer,matrix=new Float64Array(mem,ptr,16)
    const positions=new Float32Array(mem,ptr+128,3*n)
    const normals=new Float32Array(mem,positions.byteOffset+positions.byteLength,lit?3*n:0)
    const colors=new Float32Array(mem,normals.byteOffset+normals.byteLength,painted?3*n:0)
    const index=new Uint32Array(mem,colors.byteOffset+colors.byteLength,m)
    const uv=painted?null:new Float32Array(n*2)
    const keys=keyboard?new Float32Array(n):null
    let base=0,offset=0
    for(const {g,transform,color,key,start,count} of list){
      const {position:p,normal:v,uv:t}=g.attributes
      const k=p.count
      matrix.set(transform)
      positions.set(p.array,3*base)
      if(lit)normals.set(v.array,3*base)
      if(uv)uv.set(t.array,2*base)
      if(keys)keys.fill(key,base,base+k)
      if(g.index)index.set(start||count!==g.index.count?g.index.array.subarray(start,start+count):g.index.array,offset)
      if(!M.bake_part(positions.byteOffset+12*base,k,normals.byteOffset+(lit?12*base:0),lit?k:0,
        colors.byteOffset+(painted?12*base:0),painted?k:0,index.byteOffset+4*offset,count,
        ptr,16,base,!!g.index,color.r,color.g,color.b))throw Error('Invalid static mesh: '+g.type)
      base+=k
      offset+=count
    }
    if(base!==n||offset!==m||!M.batch_sphere(positions.byteOffset,n,ptr,4))throw Error('Invalid static geometry bounds')
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(positions.slice(),3))
    if(lit)g.setAttribute('normal',new T.BufferAttribute(normals.slice(),3))
    if(uv)g.setAttribute('uv',new T.BufferAttribute(uv,2))
    else g.setAttribute('color',new T.BufferAttribute(colors.slice(),3))
    if(keys)g.setAttribute('keyNumber',new T.BufferAttribute(keys,1))
    g.setIndex(new T.BufferAttribute(n<=65535?new Uint16Array(index):index.slice(),1))
    g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(matrix),matrix[3])
    return g
  }
  return {write,release}
}
