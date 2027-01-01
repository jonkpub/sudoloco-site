import tracks from './tracks.js'
import {readTracks} from './motion.js'
import {makeCityMotion} from './city.js'
import {surface,start,focusShell,focusScope,deviceInput,hidePointer,cancelDevice,syncPointer,pairingHint} from './desktop.js'
import {moduleAt,readAsset} from './wasm.js'
import {installDial} from './dial.js'
import {roomSound} from './sound.js'

const $=s=>document.querySelector(s)
const viewport=$('#viewport'),load=$('#load'),cue=$('#cue')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const mobile=matchMedia('(pointer: coarse)').matches||
  navigator.maxTouchPoints>0&&/iPhone|iPad|iPod|Macintosh|Android/.test(navigator.userAgent)
window.studioMobile=mobile
const [c,runtime,policy]=await Promise.all(['camera','session','policy'].map(moduleAt))
const doorway=c.doorway()
let devicesPending=mobile
const s=c.blood_alloc(c.camera_state_size(),8)
const j=c.blood_alloc(c.journey_size(),8)
c.camera_init(s)
const props=['sink','mobile','art','book','kitchen']
const goals=['floor','laptop','phone','window','Rowan','couch',...props]
const controls=c.blood_alloc(c.inputs_size(),8)
const output=c.blood_alloc(c.frame_size(),8)
c.frame_init(output)
c.input_clear(controls)
const state=new Float64Array(c.memory.buffer,output,15)
const pose=new Float64Array(c.memory.buffer,output+120,7)
let width=1120,height=840
const read=i=>c.value(j,i)
let ready=false,paused=false,dirty=true,last=0,clock=0,view=''
let levels,lightUntil=0,drag
let revealNav=false
window.studioMotion=c
window.invalidateScene=()=>{dirty=true}
function lights(...values){
  levels=values
  const [Desk,Kitchen,Lounge,Gallery]=levels
  window.roomLights?.set({Desk,Kitchen,Lounge,Gallery})
  lightUntil=performance.now()+740
}
const dimmer=installDial(runtime,lights)
const ambience=roomSound()
function pause(on){
  ambience?.pause(on)
  paused=on
  viewport.toggleAttribute('data-paused',on)
  cue.textContent=on?'Room paused':'Room playing'
  last=0
}
function focus(name){
  if(view===name&&viewport.dataset.mode)return
  if(view==='laptop')window.rowanTyping?.rest()
  view=name
  surface(name)
  realign=true
  viewport.dataset.mode=name||'walking'
}
const body=document.body,nav=$('.site-nav')
const point=$('#point'),paperTitle=$('#title')
const gesture=c.blood_alloc(c.gesture_size(),8)
const attention=c.blood_alloc(c.attention_size(),8)
c.attention_init(attention)
let realign=true,feedback,hot,measured=true,ratio=4/3,gate=0,session=0,hideNav
const inNav=()=>nav.matches(':focus-within')
function immerse(on){
  clearTimeout(hideNav)
  body.toggleAttribute('data-immersive',on)
  if(!on&&ready)hideNav=setTimeout(()=>{if(!nav.matches(':hover,:focus-within'))immerse(true)},2400)
}
function leaveNavigation(){
  viewport.focus({preventScroll:true})
  immerse(true)
  focusScope()
  focusShell()
}
window.focusNavigation=()=>{
  interrupt()
  immerse(false)
  nav.querySelector('a').focus({preventScroll:true})
}
nav.addEventListener('focusin',()=>{
  c.input_clear(controls)
  dropGesture()
  hidePointer()
  focusScope()
})
nav.addEventListener('focusout',()=>queueMicrotask(()=>{
  if(!inNav()){focusScope();immerse(true)}
}))
nav.addEventListener('pointerleave',e=>{
  // The touch's compatibility click is dispatched after pointerleave.
  if(e.pointerType!=='touch'&&!inNav())immerse(true)
})
// Safari can resize the visible area on every frame as its toolbars move.
// Reframe the camera immediately, but allocate the final backing store once.
let resizeTimer=0
new ResizeObserver(()=>{
  measured=dirty=true
  clearTarget()
  if(mobile&&load.hidden){
    clearTimeout(resizeTimer)
    resizeTimer=setTimeout(()=>{resizeTimer=0;measured=dirty=true},120)
  }
}).observe(viewport)
document.addEventListener('pointermove',e=>{
  if(!drag&&!e.buttons&&e.pointerType!=='touch'&&e.clientY<68&&!viewport.hasAttribute('data-guest-pointer'))immerse(false)
},{passive:true})
function clearTarget(){
  hot=null
  point.hidden=true
}
function aim(e,hit){
  c.attend(attention,e.pointerType==='touch'?3:1,hit?goals.indexOf(hit.id):-1)
  clearTarget()
  hot=hit
}
// Keyboard focus samples visible surfaces with the very same ray used by
// touch. A small ring belongs to the object; it never captures a pointer.
function focusHit(direction){
  const r=viewport.getBoundingClientRect(),seen=new Map()
  for(let j=0;j<17;j++)for(let i=0;i<23;i++){
    const x=r.x+r.width*(i+.5)/23,y=r.y+r.height*(j+.5)/17
    const hit=window.roomHit(x,y)
    if(!hit||hit.id===view||hit.id==='floor')continue
    const key=hit.id+(hit.edition||'')
    const list=seen.get(key)
    if(list)list.push({hit,x,y})
    else seen.set(key,[{hit,x,y}])
  }
  const hits=[...seen.values()]
  if(!hits.length){clearTarget();return}
  const old=hits.findIndex(([p])=>p.hit.id===hot?.id&&p.hit.edition===hot?.edition)
  const group=hits[(old<0?(direction>0?0:hits.length-1):old+hits.length+direction)%hits.length]
  const {x,y,hit}=group[Math.floor(group.length/2)]
  hot=hit
  point.hidden=false
  point.style.transform=`translate(${x-r.x}px,${y-r.y}px)`
  cue.textContent=hit.label
}
function feedbackFrame(dt,mode,moving,goal,objects){
  session=Number(viewport.dataset.session||0)
  const index=goals.indexOf(mode)
  const action=c.on_arrival(attention,goal,index)
  if(action&&props.includes(mode))useObject([0,-1,1][action%4],false)
  const mask=c.attention_frame(attention,dt,index,session,moving)
  pairingHint(!!(mask&32768)&&!inNav())
  window.touchFeedback(attention,!!(mask&64)&&!reduced.matches)
  if(moving&&!point.hidden)clearTarget()
  const title=window.albumTitle(mode,objects)||''
  if(title!==paperTitle.textContent)paperTitle.textContent=title
  feedback=objects
}
function reset(skip){
  if(!ready){if(skip)view='laptop';return}
  interrupt()
  c.begin(j,skip)
  c.framing(j,ratio,reduced.matches)
  c.attention_init(attention)
  window.rowanTyping?.rest()
  c.input_clear(controls)
  clearTarget()
  pause(false)
  focus('')
  dirty=true
}
function choose(name,x,z,direct=false,side=0){
  if(!goals.includes(name))return
  immerse(true)
  if(ready){dropGesture();cancelDevice()}
  if(!ready){view=name;return}

  pause(false)
  if(name==='floor'&&x===undefined){x=read(1)+.96;z=read(2)+.96}
  c.input_clear(controls)
  clearTarget()
  const id=goals.indexOf(name)
  if(name==='book'||name==='art')window.prepareEdition(name)
  c.intend(attention,id,side,direct)
  if(name!==view)focus('')
  c.destination(j,id,x??0,z??0)
  if(name==='floor'&&direct)window.placeStep(c.walk_target(j,0),c.walk_target(j,1))
  if(reduced.matches)c.settle(j)
  if(view==='laptop')focusShell()
  dirty=true
}
function useObject(side=0,repeat=true){
  if(!ready||!props.includes(view))return
  pause(false)
  clearTarget()
  window.useProp(view,side,repeat)
  dirty=true
}
function browse(direction){
  if(!ready||!['art','book'].includes(view))return
  pause(false)
  c.attend(attention,1,-1)
  clearTarget()
  window.browseEdition(view,direction)
  dirty=true
}
function stepBack(){
  if(!ready)return
  if((view==='art'&&feedback?.[12])||(view==='book'&&feedback?.[13])){useObject();return}
  if(read(0)<6.5){reset(true);return}
  pause(false)
  c.input_clear(controls)
  c.intend(attention,0,0,false)
  c.release_view(j)
  if(reduced.matches)c.settle(j)
  clearTarget()
  focus('')
  dirty=true
}
// Allow a bookmarked view to be revisited in this tab without replacing its
// guest. Only a real contact with an object can operate it on arrival.
addEventListener('hashchange',()=>{
  const name=location.hash.slice(1)
  if(goals.includes(name)){
    if(inNav())leaveNavigation()
    choose(name)
  }
})
const movement=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
function interact(hit){
  clearTarget()
  if(read(0)<doorway){reset(true);return}
  if(hit?.activate&&view===hit.id){useObject(hit.edition);return}
  if(view==='laptop'&&hit?.id==='laptop'){stepBack();return}
  if(view==='phone'&&(!hit||hit.id==='laptop'||hit.id==='phone')){stepBack();return}
  if(hit?.id==='couch'&&view==='couch'){stepBack();return}
  if(hit)choose(hit.id,hit.x,hit.z,true,hit.edition)
  else if(view)stepBack()
}
window.strokeKey=code=>{
 if(!ready||view!=='laptop')return
 immerse(true)
 c.attend(attention,2,-1)
 window.rowanTyping.press(code)
 dirty=true
}
addEventListener('keydown',e=>{
  if(e.isComposing||!(e.target instanceof Element))return
  if(e.key==='Tab')viewport.setAttribute('data-keyboard','')
  if(nav.contains(e.target)){
    if(e.key==='Escape'){e.preventDefault();leaveNavigation()}
    return
  }
  if((e.key==='?'||e.ctrlKey&&e.shiftKey&&e.code==='Slash')&&!e.metaKey&&!e.altKey){
    e.preventDefault()
    if(!e.repeat)window.focusNavigation()
    return
  }
  if(!ready||restoring||e.defaultPrevented)return
  if(e.shiftKey&&e.key==='Escape'){e.preventDefault();choose('Rowan');return}
  if(e.target.closest('#phone-actions'))return
  if(e.key==='Escape'){
    if(view!=='laptop'){e.preventDefault();if(!e.repeat)stepBack()}
    return
  }
  if(e.metaKey||e.ctrlKey||e.altKey)return
  if(view==='phone'&&e.key==='Tab')return
  if(e.code==='KeyM'||e.code==='Space'||e.code==='KeyT'||e.code==='KeyF'){
    e.preventDefault()
    if(e.repeat)return
    if(e.code==='KeyM')ambience?.toggle()
    if(e.code==='KeyT')dimmer.set(runtime.dial_tap(dimmer.value))
    if(e.code==='Space'){
      if(read(0)<6.5)reset(true)
      else pause(!paused)
    }
    if(e.code==='KeyF'&&document.fullscreenEnabled){
      const call=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
      call.catch(()=>{})
    }
    return
  }
  if(view==='laptop'&&e.target!==viewport)return
  if(view==='phone')return
  if(movement.includes(e.code)||['KeyE','BracketLeft','BracketRight','Enter'].includes(e.code))immerse(true)
  if(e.code==='BracketLeft'||e.code==='BracketRight'){
    e.preventDefault()
    if(!e.repeat)focusHit(e.code==='BracketLeft'?-1:1)
    return
  }
  if((view==='art'||view==='book')&&(e.code==='ArrowLeft'||e.code==='ArrowRight')){
    e.preventDefault()
    if(!e.repeat)browse(e.code==='ArrowLeft'?-1:1)
    return
  }
  if((e.code==='KeyE'||e.code==='Enter')&&!e.repeat){
    e.preventDefault()
    if(!point.hidden){interact(hot);return}
    if(props.includes(view)){useObject();return}
    if(view==='laptop'){focusShell();return}
    const r=viewport.getBoundingClientRect()
    interact(hot||window.roomHit(r.x+r.width/2,r.y+r.height/2));return
  }
  const k=movement.indexOf(e.code)
  if(k<0)return
  e.preventDefault()
  if(paused)pause(false)
  clearTarget()
  c.attend(attention,2,-1)
  c.input_key(controls,k,true)
},true)
addEventListener('keyup',e=>{const k=movement.indexOf(e.code);if(k>=0)c.input_key(controls,k,false)})
function dropGesture(){
  if(drag?.orbit)c.orbit_grab(j,false)
  if(drag&&viewport.hasPointerCapture(drag.id))viewport.releasePointerCapture(drag.id)
  drag=null
  clearTarget()
}
function interrupt(){
  c.input_clear(controls)
  c.attend(attention,7,-1)
  dropGesture()
  cancelDevice()
}
// A graphics reset must not skip part of the walk or restart either device.
// Three restores its GPU objects. Drop the interrupted gesture and keep the
// last Blood pose, including the visitor's pause and reduced-motion choices.
let restoring=false
viewport.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  if(load.dataset.error)return
  restoring=true
  clearTimeout(resizeTimer)
  resizeTimer=0
  interrupt()
  last=0
  load.hidden=false
  load.querySelector('.sr').textContent='Restoring the Rain Room…'
},true)
viewport.addEventListener('webglcontextrestored',()=>{
  last=0
  restoring=false
  dirty=measured=true
},true)
addEventListener('blur',()=>{c.input_clear(controls);dropGesture()})
document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden)interrupt()})
addEventListener('pagehide',interrupt)
reduced.addEventListener('change',()=>{
  if(ready)c.framing(j,ratio,reduced.matches)
  if(ready&&reduced.matches){
    interrupt()
    if(read(0)<6.5)reset(true)
    else c.settle(j)
    dirty=measured=true
  }
})
// Touch contacts share one gesture. A second touch cancels the one that
// started on a menu, a piece of paper, the room or either device.
document.addEventListener('pointerdown',e=>{
  viewport.removeAttribute('data-keyboard')
  revealNav=false
  if(e.pointerType==='touch'&&!e.isPrimary)interrupt()
},true)
// Reveal after the tap's click. Revealing on pointerdown lets the browser
// send the same touch's subsequent click to a newly visible link.
viewport.onclick=e=>{
  if(revealNav&&e.target.matches('#viewport>canvas')){
    revealNav=false
    immerse(false)
  }
}
viewport.onpointerdown=e=>{
  if(!ready||!e.target.matches('#viewport>canvas')||!e.isPrimary||drag)return
  clearTarget()
  // A tap in the free top margin reveals the links without walking or
  // stepping away. The actual device glass always owns a press on it.
  if(body.hasAttribute('data-immersive')&&e.clientY<70&&window.displayHit(e.clientX,e.clientY)?.id!==view){
    e.preventDefault()
    revealNav=true
    return
  }
  immerse(true)
  if(nav.contains(document.activeElement))viewport.focus({preventScroll:true})
  if(deviceInput(e)){c.attend(attention,4,-1);return}
  if(e.button!==0)return
  e.preventDefault()
  focusShell()
  const paper=view==='art'||view==='book'&&feedback?.[13]
  c.gesture_begin(gesture,e.clientX,e.clientY,e.pointerType==='touch',!!paper)
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,moved:false,view,
    hit:read(0)>=doorway?window.roomHit(e.clientX,e.clientY):null}
  viewport.setPointerCapture(e.pointerId)
}
viewport.onpointermove=e=>{
  if(!ready||!e.isPrimary||inNav())return
  if(!drag){
    if(!e.target.matches('#viewport>canvas')){clearTarget();return}
    if(deviceInput(e)){c.attend(attention,4,-1);clearTarget();return}
    const hit=read(0)<doorway?null:window.roomHit(e.clientX,e.clientY)
    e.target.style.cursor=hit?'pointer':'grab'
    aim(e,hit)
    return
  }
  if(e.pointerId!==drag.id)return
  const action=c.gesture_move(gesture,e.clientX,e.clientY)
  if(action<2)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.moved){
    c.attend(attention,5,-1)
    if(view==='phone'||view==='laptop'||view==='Rowan')stepBack()
  }
  drag.x=e.clientX;drag.y=e.clientY;drag.moved=true
  clearTarget()
  if(action===3)return
  if(read(0)>=6.5){
    if(!drag.orbit){c.orbit_grab(j,true);drag.orbit=true}
    c.look(j,dx,dy)
  }
  dirty=true
}
viewport.onpointercancel=e=>{if(!drag)deviceInput(e);if(e.pointerId===drag?.id)dropGesture()}
viewport.onlostpointercapture=e=>{if(e.pointerId===drag?.id)dropGesture()}
viewport.onwheel=e=>{
  if(!ready||inNav()||e.ctrlKey||e.metaKey||drag||!e.target.matches('#viewport>canvas'))return
  immerse(true)
  if(deviceInput(e))return
  e.preventDefault()
  const wheel=c.pull(attention,e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1))
  if(wheel>0)stepBack()
  if(wheel<0&&read(0)>=6.5){
    const hit=window.roomHit(e.clientX,e.clientY)
    if(hit&&hit.id!=='floor'&&hit.id!==view)choose(hit.id,hit.x,hit.z)
    else if(view==='Rowan')choose('laptop')
  }
}
viewport.oncontextmenu=e=>{if(window.displayHit?.(e.clientX,e.clientY))e.preventDefault()}
viewport.onpointerleave=()=>{clearTarget();if(view==='laptop')hidePointer()}
viewport.onpointerup=e=>{
  if(!e.isPrimary||!drag&&deviceInput(e))return
  if(!drag||drag.id!==e.pointerId)return
  const start=drag
  if(start.orbit)c.orbit_grab(j,false)
  const action=c.gesture_end(gesture,e.clientX,e.clientY,viewport.clientWidth)
  drag=null
  if(e.button!==0||start.view!==view||!action)return
  if(action!==2){browse(action);return}
  const end=window.roomHit(e.clientX,e.clientY)
  if(start.hit?.id!==end?.id||start.hit?.edition!==end?.edition)return
  interact(start.hit)
}
function frame(now){
  requestAnimationFrame(frame)
  if(restoring||document.hidden||paused&&!dirty&&now>lightUntil)return
  if(!dirty&&now-last<14)return
  dirty=false
  const dt=last&&!paused?Math.min(.12,(now-last)/1000):0
  last=now
  clock+=dt
  c.input_step(controls,dt)
  c.advance(j,dt,c.input_side(controls),c.input_forward(controls))
  c.frame_actor(output,j)
  const [time,,,,,,,,,,moving,goal]=state
  const root=window.stageActor(state)
  const mode=goals[c.room_mode(j)]||'floor'
  focus(mode==='floor'?'':mode)
  const device=mode==='laptop'||mode==='phone'
  const quality=mobile?width:c.frame_width(output,dt*1000,device)
  if(measured||quality!==width||gate!==device){
    const rect=viewport.getBoundingClientRect()
    width=quality
    gate=device
    height=Math.max(1,rect.height)
    ratio=Math.max(1,rect.width)/height
    c.framing(j,ratio,reduced.matches)
    const pixels=mobile?c.touch_pixels(rect.width,rect.height,device):c.frame_pixels(output,rect.width,rect.height,device)
    window.size(pixels,Math.max(1,Math.round(pixels/ratio)),ratio,!resizeTimer)
  }
  c.frame_pose(output,s,j,root.x,root.z)
  const objectState=window.tickObjects(dt)
  c.inspect_prop(output,j,objectState[8],objectState[9],objectState[36])
  c.frame_gate(output,j,ratio,height)
  window.roomVisibility(pose,time,j)
  window.shoot(pose[0],pose[1],pose[2],pose[3],pose[4],pose[5],pose[6],clock)
  if(measured||realign){syncPointer();realign=false}
  if(!load.hidden){
    // The first draw links the landing shaders. Start the walk from the
    // presented pose, without advancing by the time spent behind the loader.
    load.hidden=true
    last=0
    if(!inNav())immerse(false)
  }
  if(devicesPending&&time>=doorway){
    devicesPending=false
    start(choose,policy,ambience)
  }
  feedbackFrame(dt,mode,moving,goal,objectState)
  ambience?.frame(now,state,pose,objectState,session,dimmer.value)
  measured=false
}
function unpack(name,asBlob=false){
  return readAsset(name,r=>{
    const raw=new Response(r.body.pipeThrough(new DecompressionStream('gzip')),{headers:{'Content-Type':asBlob?'text/javascript':'application/octet-stream'}})
    return asBlob?raw.blob():raw.arrayBuffer()
  })
}
function progress(n){$('#thread').style.transform='scaleX('+n+')'}
async function scene(){
  progress(.12)
  const rig=Promise.all([readAsset('rig.json',r=>r.json()),unpack('rig.bin.gz'),
    moduleAt('skin').then(m=>readTracks(m,tracks))])
  const [actor,crowd,objects,skin,city,portal,beacon,geometry,source,assets]=await Promise.all([
    ...['actor','crowd','objects','skin','city','portal','beacon'].map(moduleAt),unpack('geometry.bin.gz'),unpack('scene.js.gz',true),rig])
  progress(.58)
  window.rigAssets=assets
  window.objectMotion=objects
  window.skinMotion=skin
  window.beaconMotion=beacon
  window.portalMotion=portal
  window.cityMotion=makeCityMotion(city)
  window.crowdMotion=crowd
  window.roomGeometry=geometry
  window.actorMotion=actor
  const url=URL.createObjectURL(source)
  window.studioProgress=async fraction=>{
    progress(fraction)
    if(globalThis.scheduler?.yield)await scheduler.yield()
    else await new Promise(done=>setTimeout(done,0))
  }
  try{
    await import(url)
    progress(.70)
    await window.studioReady
  }finally{
    URL.revokeObjectURL(url)
    delete window.studioProgress
  }
  progress(1)
  if(!window.ready)throw Error('Renderer did not initialize')
  const initial=view||location.hash.slice(1)
  view=''
  ready=true
  reset(reduced.matches||goals.includes(initial))
  if(goals.includes(initial))choose(initial)
  lights(...levels)
  requestAnimationFrame(frame)
}
scene().catch(error=>{
  load.dataset.error='true'
  load.textContent='The room couldn’t open. Check your connection and WebGL settings.'
  const again=document.createElement('a')
  again.href='/';again.textContent='Back to SudoLoco';load.append(again)
  console.error(error)
})
if(!mobile)start(choose,policy,ambience)
