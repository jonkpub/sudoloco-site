// Build both fits before binding the 100 animated arm surfaces: growing a
// WebAssembly memory later would detach the geometry views used by WebGL.
import {T,paint,top,group} from '../kit.js'
import {border,lcd,keyArt,stamp} from './face.js'

const COUNT=32768
const BYTES=COUNT*12
const INFO=136
const SIZE=BYTES*3+INFO*4+64*16

export function cutWatch(m,fit){
  const {inner,outer,links,clasp}=fit
  if(!inner?.length||inner.length>32||!outer?.length||outer.length>32)throw Error('Invalid bracelet profile')
  const p=m.blood_alloc(SIZE,8)>>>0
  if(!p)throw Error('Watch workspace unavailable')
  const info=p+BYTES*3,src=info+INFO*4
  try{
    new Float64Array(m.memory.buffer,src,(inner.length+outer.length)*2).set(inner.concat(outer).flat())
    if(!m.watch_mesh(src,inner.length,src+inner.length*16,outer.length,links,clasp,
                    p,COUNT,p+BYTES,COUNT,p+2*BYTES,BYTES/2,info,INFO))throw Error('Invalid watch fit')
    const mem=m.memory.buffer
    const layout=new Float32Array(mem,info,INFO).slice()
    const [nv,ni,,prints]=layout
    if(!nv||!ni||nv>COUNT||ni>BYTES/2||prints!==22)throw Error('Invalid watch mesh')
    return {
      layout,
      position:new Float32Array(mem,p,nv*3).slice(),
      color:new Float32Array(mem,p+BYTES,nv*3).slice(),
      index:new Uint16Array(mem,p+2*BYTES,ni).slice()
    }
  }finally{m.blood_free(p,SIZE)}
}

// The same printed plate serves both meshes. Leave an eight-pixel gutter
// around the bezel, key legends, caseback stamps and clasp engraving.
function plate(){
  const rects=[]
  const material=paint(2048,2048,(ctx,w,h)=>{
    function transfer(m,x,y,dx,dy){
      ctx.drawImage(m.map.image,x,y,dx,dy)
      rects.push([x/w,1-y/h,(x+dx)/w,1-(y+dy)/h])
      m.map.dispose()
      m.dispose()
    }
    transfer(border(),8,8,1440,920)
    for(let i=0;i<16;i++)transfer(keyArt(i),8+416*(i%4),944+238*(i>>2),400,222)
    const labels=['CASIO','DATA BANK','STAINLESS STEEL BACK','CASIO']
    labels.forEach((s,i)=>transfer(stamp(s,i===3?'#875120':undefined),1464,8+i*136,568,118))
  },true)
  return {material,rects}
}

function mount(data,art,display){
  const {position,color,index,layout}=data
  const root=new T.Group()
  root.name='WristMount'
  const mm=group(root,'Gold Data Bank')
  mm.scale.setScalar(.001)
  const solid=new T.BufferGeometry()
  solid.setAttribute('position',new T.BufferAttribute(position,3))
  solid.setAttribute('color',new T.BufferAttribute(color,3))
  solid.setIndex(new T.BufferAttribute(index,1))
  const body=new T.Mesh(solid,new T.MeshBasicMaterial({vertexColors:true}))
  body.name='Fixed hardware'
  mm.add(body)

  const xyz=[],uv=[],tri=[]
  art.rects.forEach(([u,v,r,b],i)=>{
    const [x,y,z,w,d,dir]=layout.subarray(4+6*i)
    const s=w/2,t=d*dir/2
    const j=i*4
    xyz.push(x-s,y,z-t,x-s,y,z+t,x+s,y,z+t,x+s,y,z-t)
    uv.push(u,v,u,b,r,b,r,v)
    tri.push(j,j+1,j+2,j,j+2,j+3)
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(tri)
  const ink=new T.Mesh(g,art.material)
  ink.name='Dial print'
  mm.add(ink)
  const [x,y,z,w,d]=layout.subarray(4+21*6)
  const screen=top(mm,x,y,z,w,d,display,'Screen_Watch')
  screen.onBeforeRender=()=>display.refresh()
  return root
}

export function timepieces(m,wrist,{profile,clasp}){
  const art=plate(),display=lcd()
  display.name='Casio_LCD'
  return [wrist,{inner:profile,outer:profile,clasp,links:22}].map(fit=>mount(cutWatch(m,fit),art,display))
}
