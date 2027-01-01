// The two modules keep their own WASM memories. Only the 15 director values
// cross into the actor; one palette drives every skinned layer and its ink.
const BONES=51, CHANNELS=25, EXTRAS=24
const EXTRA=CHANNELS+BONES*16
const TOTAL=EXTRA+EXTRAS
export function actorHost(scene,create){
 const w=window.walker=create(),M=window.actorMotion
 if(w.bones.length!==BONES)throw Error('Unexpected armature')
 const alloc=n=>{
   const p=M.blood_alloc(n,8)>>>0
   if(!p||p+n>M.memory.buffer.byteLength)throw Error('Cannot allocate motion data')
   return p
 }
 const S=alloc(M.actor_state_size()),out=alloc(TOTAL*8),v=alloc(15*8)
 const pose=alloc(w.clip.byteLength),roots=alloc(w.roots.byteLength)
 const memory=M.memory.buffer
 const input=new Float64Array(memory,v,15),o=new Float64Array(memory,out,TOTAL)
 const extra=o.subarray(EXTRA)
 new Float32Array(memory,pose,w.clip.length).set(w.clip)
 new Float32Array(memory,roots,w.roots.length).set(w.roots)
 if(!M.actor_init(S,pose,w.clip.length))throw Error('Invalid clip')
 const get=n=>scene.getObjectByName(n)
 const chair=get('Desk chair'),swivel=get('ChairSwivel'),hinge=get('Display hinge')
 const door=get('Entry hinge'),hall=get('Landing'),hands=get('Rowan seated')
 // Keep the same light count across the doorway. Hiding a point light
 // recompiles every lit material during the walk. The landing is fixed;
 // attach its lamp to the scene without changing its world transform.
 const lamp=hall.children.find(o=>o.isPointLight)
 scene.attach(lamp)
 const fill=w.fill.intensity
 const chairBase=chair.position.z
 let hidden=0
 return function apply(values,first){
   if(first&&hidden===first)return
   hidden=first
   input.set(values)
   if(!M.actor_frame(S,pose,w.clip.length,roots,w.roots.length,v,15,first,out,TOTAL))throw Error('Invalid motion data')
   chair.position.z=chairBase+o[5]
   swivel.rotation.y=o[24]
   hinge.rotation.x=o[6]
   hands.visible=o[7]>.5
   w.root.visible=w.contact.visible=o[8]>.5
   door.rotation.y=extra[0]
   const lock=window.apartmentDoor
   if(lock.locked!==!!extra[1])lock.setLocked(!!extra[1])
   hall.visible=!!extra[2]
   if(hall.visible)hall.userData.update?.(values[0])
   else lamp.intensity=0
   w.fill.intensity=extra[5]?fill:0
   w.card.visible=!!extra[4]
   if(!w.root.visible)return
   for(let i=0;i<BONES;i++){
     const bone=w.bones[i]
     bone.matrix.fromArray(o,CHANNELS+i*16)
     bone.matrixWorldNeedsUpdate=true
   }
   w.root.position.set(o[0],o[1],o[2])
   w.root.rotation.y=o[3]
   w.model.position.x=o[4]
   w.fabric(extra)
   if(w.card.visible)w.card.position.fromArray(extra,12)
   for(let j=0;j<2;j++){
     const pad=w.pads[j],k=11+j*4
     pad.position.set(o[k],M.actor_floor(o[k],o[k+1])+.012,o[k+1])
     pad.rotation.y=o[k+2]
     pad.material.opacity=o[k+3]
   }
 }
}
