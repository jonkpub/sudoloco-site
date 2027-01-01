// Static bounds and complete animation envelopes share the same view mask.
// The animated groups stay mobile; only immutable leaves can freeze matrices.
const volumes=new Map([
  ['Night shift',1],['Back room • exchange',2],['Curb • midnight exchange',3],
  ['Night shift 0 / 1',4],['Night shift 1 / 1',5],['Night shift 1 / 2',6],['Night shift 2 / 1',7],
  ['Rain • pooled water',8],['Koi • 錦鯉',9],['SudoLoco Tequila',10],
  ['Shoggoth mantle',11],['Beacon • figure',12]
])
export function portal(T,sky,district,moving,M){
  const excluded=new Set(moving)
  const box=new T.Box3(),rows=[],nodes=[],cars=[]
  const region=M.blood_alloc(6*8,8)
  function collect(o){
    if(o.name.startsWith('car:')){cars.push(o);return}
    if(!o.visible)return
    const kind=volumes.get(o.name)
    if(kind){
      if(!M.envelope(kind,region,6))throw Error('Unknown envelope for '+o.name)
      rows.push(...new Float64Array(M.memory.buffer,region,6))
      o.userData.exteriorGate=true
      nodes.push(o)
      return
    }
    if(excluded.has(o)||o.userData.dynamic||o.isSkinnedMesh||o.isInstancedMesh)return
    if(o.isMesh&&o.children.length===0&&o.layers.mask===1){
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
      box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
      if(!box.isEmpty()&&box.max.z< -2.3){
        rows.push(...box.min,...box.max)
        nodes.push(o)
        o.matrixAutoUpdate=false
        o.matrixWorldAutoUpdate=false
      }
    }
    for(const child of o.children)collect(child)
  }
  for(const root of [sky,district])for(const o of root.children)collect(o)
  const b=M.blood_alloc(rows.length*8,8)>>>0
  const k=M.blood_alloc(nodes.length,1)>>>0
  new Float64Array(M.memory.buffer,b,rows.length).set(rows)
  const slab=M.blood_alloc(120*8,8)>>>0
  const weather=new Float64Array(M.memory.buffer,slab,120)
  const mask=new Uint8Array(M.memory.buffer,k,nodes.length)
  const result={total:nodes.length,visible:nodes.length}
  let a,h,d,u,v,w,r,rainZ
  window.updateRain=(t,sheets)=>{
    if(sheets.length!==40||!M.rain_sheets(slab,120,t,a,h,d,u,v,w,r))throw Error('Invalid rain layers')
    // Five repeated strips share a material at each depth.
    if(d!==rainZ){
      for(let layer=0;layer<8;layer++)
        sheets[layer*5].material.opacity=window.studioMotion.rain_opacity(layer,d)
      rainZ=d
    }
    for(let i=0;i<sheets.length;i++){
      const o=sheets[i],k=3*i
      o.visible=!!weather[k+2]
      if(o.visible)o.position.set(weather[k],weather[k+1],0)
    }
  }
  window.cullExterior=(x,y,z,pitch,yaw,fov,aspect)=>{
    if(x===a&&y===h&&z===d&&pitch===u&&yaw===v&&fov===w&&aspect===r)return
    a=x;h=y;d=z;u=pitch;v=yaw;w=fov;r=aspect
    result.visible=M.view(b,rows.length,k,nodes.length,x,y,z,pitch,yaw,fov,aspect)
    for(let i=0;i<mask.length;i++)nodes[i].visible=!!mask[i]
    // drive() writes each car's visibility again when the road comes into view.
    if(!window.streetLevel)for(const car of cars)car.visible=false
  }
  return result
}
