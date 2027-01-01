import {objects} from '../objects/host.js'
import {actorHost} from 'studio:actor'
import {lens} from './exposure.js'
import {prepareCity} from './prepare.js'
// Intersect the original display meshes so device interaction follows any camera.
export async function connect(renderer,scene,camera,T,demo,progress,renderFigureDepth){
  const ray=new T.Raycaster(), surface=renderer.domElement
  const screens=new Map()
  for(const [id,name] of [['phone','Screen_Phone'],['laptop','Screen_Mac']]){
    const object=scene.getObjectByName(name)
    const texture=object.material.map
    if(texture?.image!==document.getElementById(id))throw Error('Missing live display: '+id)
    texture.colorSpace=T.SRGBColorSpace
    texture.flipY=false
    texture.anisotropy=4
    object.material.needsUpdate=true
    screens.set(object,id)
  }
  window.refreshDisplay=id=>{window.invalidateScene?.();for(const [object,name] of screens)if(name===id)object.material.map.needsUpdate=true}
  const screenList=[...screens.keys()],pixel=new T.Vector2(),hits=[]
  const motion=window.studioMotion
  const hitPtr=motion.blood_alloc(24,8)
  const selected=new Float64Array(motion.memory.buffer,hitPtr,3)
  const destinations=['floor','laptop','phone','window','Rowan','couch']
  const labels=['Walk here','Use laptop','Use phone','Look outside','Sit at desk','Sit on couch']
  const props=objects(scene,T,window.objectMotion)
  window.useProp=props.use
  window.propLabel=props.label
  window.albumTitle=props.title
  window.prepareEdition=props.prepare
  window.hangPrint=props.hang
  window.browseEdition=props.browse
  function project(x,y){
    const r=surface.getBoundingClientRect()
    ray.setFromCamera(pixel.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),camera)
    hits.length=0
    ray.intersectObjects(screenList,false,hits)
    return hits[0]
  }
  window.displayHit=(x,y)=>{
    const hit=project(x,y)
    if(!hit||hit.distance>6)return null
    return {id:screens.get(hit.object),u:hit.uv.x,v:hit.uv.y}
  }
  const get=n=>scene.getObjectByName(n)
  // Align the emitter with the LED moulded into the camera island. Both
  // the origin and target follow the moving case through the entire lift.
  const shell=get('Phone')
  const lamp=new T.SpotLight(0xe9f6ff,0,1.75,.82,.79,2)
  lamp.name='Phone • flashlight'
  lamp.position.set(.037,.009,-.366)
  lamp.target.position.set(.037,-1,-.366)
  shell.add(lamp,lamp.target)
  let lit=false
  window.roomTorch=on=>{
    lit=on
    window.invalidateScene?.()
  }
  // A ripple is projected onto the floor at the actual walkable target.
  // It vanishes before Rowan arrives and does not cast or receive shadows.
  const ripple=new T.Mesh(new T.RingGeometry(.91,1,48),
    new T.MeshBasicMaterial({color:0xffedc7,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}))
  ripple.name='Footfall'
  ripple.visible=false
  ripple.rotation.x=-Math.PI/2
  scene.add(ripple)
  window.placeStep=(x,z)=>ripple.position.set(x,window.actorMotion.actor_floor(x,z)+.007,z)
  window.touchFeedback=(a,show)=>{
    ripple.visible=show
    if(show){
      ripple.scale.setScalar(motion.touch_ring(a,0))
      ripple.material.opacity=motion.touch_ring(a,1)
    }
  }
  const hinge=get('Entry hinge')
  window.roomHit=(x,y)=>{
    const screen=project(x,y)
    const {origin:o,direction:d}=ray.ray
    const index=motion.pick(hitPtr,o.x,o.y,o.z,d.x,d.y,d.z)
    const prop=props?.pick(ray)
    const screenDist=screen?.distance??Infinity
    if(prop&&prop.distance<Math.min(selected[2],screenDist))return prop
    if(screenDist<Math.min(selected[2]+.08,6)){
      const id=screens.get(screen.object)
      return {id,label:id==='phone'?'Use phone':'Use laptop'}
    }
    if(index>=0)return {id:destinations[index],x:selected[0],z:selected[1],label:labels[index]}
  }
  const outdoor=['Skyline','Night district','Rain','Swift','Window • virtual interior'].map(get)
  const original=new Map()
  const print=lens(renderer,T)
  const doorway=motion.doorway()
  let prime=await prepareCity(renderer,scene,camera,progress,renderFigureDepth)
  let wide=0,close=0
  window.roomVisibility=(p,time,journey)=>{
    wide=journey?motion.exposure(journey,0):0
    close=journey?motion.exposure(journey,1):0
    if(journey)demo.light(motion.exposure(journey,2),motion.exposure(journey,3))
    const open=time>=doorway&&!!motion.aperture(p[0],p[1],p[2],p[3],p[4],p[6],camera.aspect)
    const ground=open&&!!motion.street_visible(p[1],p[2])
    window.apartmentExterior=open
    window.streetLevel=ground
    if(open)window.cullExterior(p[0],p[1],p[2],p[3],p[4],p[6],camera.aspect)
    for(const part of outdoor){
      if(!part)continue
      if(!open){
        if(!original.has(part))original.set(part,part.visible)
        part.visible=false
      }else if(original.has(part)){
        part.visible=original.get(part)
        original.delete(part)
      }
    }
  }
  const shadows=motion.blood_alloc(motion.shadow_size(),8)
  motion.shadow_init(shadows)
  renderer.domElement.addEventListener('webglcontextrestored',()=>motion.shadow_init(shadows))
  const seat=get('Desk chair'),swivel=get('ChairSwivel'),display=get('Display hinge'),mobile=get('Orb mobile')
  const art=get('Diptych • Ebb and Flow')
  let book=0
  window.tickObjects=dt=>{
    const sample=props.tick(dt)
    book=sample[9]
    return sample
  }
  let caster=0
  window.shadowFrame=t=>motion.shadow_dirty(shadows,t,seat.position.z,display.rotation.x,
    hinge.rotation.y,book,mobile.rotation.y,art.position.x,caster,window.rowanTyping.active(),swivel.rotation.y)
  let update
  window.stageActor=v=>{
    if(!update)update=actorHost(scene,demo.arrival)
    // Give the landing its first few frames. A direct visit or a skipped
    // walk has already drawn the exterior and needs no background work.
    if(prime&&v[0]>=.48){
      if(v[0]<doorway)prime()
      prime=null
    }
    const first=motion.first_person(v[7],v[9])
    window.holding=v[8]
    lamp.intensity=motion.hand_lamp(v[8],lit)
    update(v,first)
    caster=first===1?2:first===2?0:v[10]||v[0]<6.5?3:1
    return window.walker.root.position
  }
  return ()=>print(wide,close)
}
