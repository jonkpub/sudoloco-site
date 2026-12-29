// Batch only inert geometry. Moving joints, picked meshes, displays, custom
// shaders, light emitters and transparent layers retain their own materials.
import {portal} from './portal.js'
import {batchWriter} from './batches.js'

// A single stroke uniform controls the full keycap, its surface text and
// its depth pass. Zero denotes stationary parts of the keyboard bed.
function keyMaterial(material,travel){
  const prepare=material.onBeforeCompile
  material.customProgramCacheKey=()=>`keyTravel:${material.type}`
  material.onBeforeCompile=function(shader,renderer){
    prepare.call(this,shader,renderer)
    shader.uniforms.keyTravel=travel
    shader.vertexShader='attribute float keyNumber;\nuniform vec2 keyTravel;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        if (keyNumber == keyTravel.x) transformed.y -= keyTravel.y;`)
  }
  return material
}
function packed(a,size,count){
  return a?.itemSize===size&&a.array instanceof Float32Array&&!a.normalized&&!a.isInterleavedBufferAttribute&&a.count===count
}
function supported(o,T,lit,lines,keyboard){
  if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||o.isBatchedMesh)return false
  const g=o.geometry
  if(!o.visible||o.layers.mask!==1||o.renderOrder||!o.frustumCulled||o.userData.circuit)return false
  if(!g.attributes.position||Object.keys(g.morphAttributes).length||g.drawRange.count!==Infinity)return false
  const {position,normal,uv}=g.attributes
  if(!packed(position,3,position.count)||normal&&!packed(normal,3,position.count)||uv&&!packed(uv,2,position.count))return false
  // Merge the etched lines on each independently articulated hologram
  // segment. Transparent glass, moving emitters and textures stay separate.
  if(lines){
    const m=o.material
    return !Array.isArray(m)&&!o.children.length&&m.isMeshBasicMaterial&&m.transparent&&
      !m.map&&!m.alphaMap&&!m.depthWrite&&m.depthTest&&m.visible&&!m.vertexColors&&
      m.onBeforeCompile===T.Material.prototype.onBeforeCompile&&
      (m.blending===T.AdditiveBlending||m.blending===T.NormalBlending&&(g.type==='BoxGeometry'||g.type==='TorusGeometry'))
  }
  // All 78 legends share one atlas. The key anchors were calibrated by
  // bindKeyboard before this pass. The merged labels read the same GPU
  // displacement as their individual caps, including the depth pass.
  if(keyboard&&o.name.startsWith('Legend_')&&o.parent.userData.index){
    const m=o.material
    return !!(m.isMeshLambertMaterial&&m.transparent&&m.map&&m.depthTest&&
      !m.depthWrite&&g.attributes.uv&&g.attributes.normal&&m.visible&&!o.children.length)
  }
  const list=Array.isArray(o.material)?o.material:[o.material]
  if(list.length>1&&(!g.index||!g.groups.length||g.type!=='BoxGeometry'))return false
  return list.every(m=>m&&(m.isMeshBasicMaterial||lit&&m.isMeshLambertMaterial)&&
     m.depthTest&&m.depthWrite&&!m.vertexColors&&m.visible&&!m.transparent&&m.opacity===1&&
     !m.alphaTest&&!m.alphaMap&&!m.polygonOffset&&!m.wireframe&&!m.envMap&&
     m.blending===T.NormalBlending&&m.side!==T.BackSide&&
     (m.isMeshLambertMaterial||m.onBeforeCompile===T.Material.prototype.onBeforeCompile)&&
     (!m.map||g.attributes.uv)&&(!m.isMeshLambertMaterial||g.attributes.normal))
}

// A merged mesh stays in its parent's coordinates. Local cells avoid drawing
// an entire street when only one tower could be visible through the window.
function combine(T,writer,group,keep,interior,lines=false){
  const inv=group.matrixWorld.clone().invert()
  let travel
  if(group.name==='Keyboard'){
    travel={value:new T.Vector2(-1,0)}
    let n=0
    for(const cap of group.children){
      if(!cap.name.startsWith('Cap_'))continue
      const index=++n
      cap.userData.index=index
      cap.userData.sink=depth=>travel.value.set(index,cap.userData.travel*depth)
    }
  }
  const transform=new T.Matrix4()
  const buckets=new Map(),retired=[]
  const add=(o,m,g,cell,matrix,start,count)=>{
    const type=m.map?'map'+m.id:m.type
    const key=[cell,type,m.opacity,m.blending,m.side,m.shadowSide,+o.castShadow,+o.receiveShadow,+m.toneMapped,+m.fog].join(':')
    let bucket=buckets.get(key)
    if(!bucket){
      const mat=m.map&&!travel?m:m.clone()
      if(travel)mat.onBeforeCompile=m.onBeforeCompile
      if(!m.map){
        mat.color.set(0xffffff)
        mat.vertexColors=true
        mat.onBeforeCompile=m.onBeforeCompile
      }
      if(travel)keyMaterial(mat,travel)
      bucket={mat,list:[],vertices:0,indices:0,cast:o.castShadow,receive:o.receiveShadow}
      buckets.set(key,bucket)
    }
    bucket.vertices+=g.attributes.position.count
    bucket.indices+=count
    bucket.list.push({g,transform:matrix,color:m.color,key:travel?o.parent.userData.index||0:0,start,count})
  }
  let draws=0
  function visit(o){
    if(keep.has(o)||!o.visible||lines&&o.parent!==group)return
    for(const child of o.children)visit(child)
    if(!supported(o,T,interior,lines,travel))return
    transform.multiplyMatrices(inv,o.matrixWorld)
    if(transform.determinant()<=0)return
    const p=o.matrixWorld.elements
    const cell=interior?Math.floor((p[12]+6.5)/4.35)+','+Math.floor((p[14]+2.3)/4):Math.floor((p[12]+6)/12)+','+Math.floor((p[14]+2)/18)
    const g=o.geometry,matrix=transform.elements.slice()
    if(Array.isArray(o.material)){
      // Keep all vertices: box faces use offsets into the original bank.
      for(const {start,count,materialIndex} of g.groups){
        add(o,o.material[materialIndex],g,cell,matrix,start,count)
        draws++
      }
    }else{
      add(o,o.material,g,cell,matrix,0,g.index?.count??g.attributes.position.count)
      draws++
    }
    retired.push(o)
  }
  for(const child of group.children)visit(child)
  const outputs=[]
  for(const bucket of buckets.values()){
    const {mat,cast,receive}=bucket
    const g=writer.write(bucket,!!travel)
    const mesh=new T.Mesh(g,mat)
    mesh.name='Static • '+group.name+' '+outputs.length
    mesh.castShadow=cast;mesh.receiveShadow=receive
    if(travel&&cast)mesh.customDepthMaterial=keyMaterial(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),travel)
    mesh.matrixAutoUpdate=false
    outputs.push(mesh)
  }
  // Keep the transforms of any unmerged children. The retired faces no
  // longer take part in the color or shadow pass, including recursive picks.
  for(const o of retired){
    if(!o.children.length&&!o.name.startsWith('Legend_'))o.removeFromParent()
    else o.layers.disableAll()
  }
  for(const o of outputs)group.add(o)
  return {merged:outputs.length,saved:draws-outputs.length}
}

export function optimizeScene(T,scene,opts){
  scene.updateMatrixWorld(true)
  const lookup=scene.getObjectByName.bind(scene),index=new Map()
  const find=name=>{
    const cached=index.get(name)
    if(cached?.parent)return cached
    const o=lookup(name)
    if(o)index.set(name,o)
    return o
  }
  scene.getObjectByName=find
  const protect=new Set([...opts.moving,...opts.pulsing,...opts.protect,...opts.names.map(find)])
  const sky=find('Skyline'),room=find('Apartment'),district=find('Night district')
  let merged=0,savedDrawCalls=0
  protect.add(find('SeatAnchor'))
  protect.add(find('ChairSwivel'))
  const writer=batchWriter(T,window.portalMotion)
  try{
    const batch=(root,lines=false)=>{
      const result=combine(T,writer,root,protect,root!==sky&&!lines,lines)
      merged+=result.merged
      savedDrawCalls+=result.saved
    }
    for(const root of [sky,room,find('Desk chair'),find('ChairSwivel'),find('Desk tequila'),find('Desk caballito'),find('Keyboard')])batch(root)
    const segments=[]
    sky.traverse(o=>{
      if(o.name.startsWith('Koi joint ')||o.name.startsWith('Scan band ')||o.name==='Caballito'||o.name==='Cork')segments.push(o)
    })
    for(const joint of segments)batch(joint,true)
  }finally{writer.release()}
  scene.updateMatrixWorld(true)
  // Portal returns a single WASM mask for opaque and translucent scenery.
  // No change to the camera position means no mask, matrix or bounds work.
  const stats=portal(T,sky,district,opts.moving,window.portalMotion)
  return {indexed:index.size,merged,savedDrawCalls,portal:stats}
}