import './ink.js'
import tracks from './tracks.js'
import {readTracks} from './motion.js'
import {makeCityMotion} from './city.js'
import {surface,start,focusShell,focusScope,deviceInput,hidePointer,cancelDevice,syncPointer,renew,pairingHint} from './desktop.js'
import {moduleAt} from './wasm.js'
import {installDial} from './dial.js'
import {roomSound} from './sound.js'

const $=s=>document.querySelector(s)
const viewport=$('#viewport'),load=$('#load'),cue=$('#cue')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const [c,runtime,policy]=await Promise.all(['camera','session','policy'].map(moduleAt))
const s=c.blood_alloc(c.camera_state_size(),8)
const j=c.blood_alloc(c.journey_size(),8)
c.camera_init(s)
const props=['sink','mobile','art','book','kitchen']
const goals=['floor','laptop','phone','window','Rowan','couch',...props]
const skip=$('#skip')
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
  $('#pause').textContent=on?'▶':'Ⅱ'
  $('#pause').setAttribute('aria-label',on?'Resume motion':'Pause motion')
  last=0
}
function focus(name){
  if(view===name&&viewport.dataset.mode)return
  if(view==='laptop')window.rowanTyping?.rest()
  view=name
  surface(name)
  realign=true
  viewport.dataset.mode=name||'walking'
  for(const b of document.querySelectorAll('.scene [data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===name))
}
const body=document.body,notes=$('#notes'),expand=$('#expand')
const activities=$('#activities'),explore=$('#explore'),use=$('#use')
const point=$('#point'),signal=$('#signal'),caption=$('#caption')
const paperTitle=$('#title')
const receipt=$('#receipt'),decision=$('#decision'),follow=$('#follow')
const gesture=c.blood_alloc(c.gesture_size(),8)
const attention=c.blood_alloc(c.attention_size(),8)
c.attention_init(attention)
let realign=true,feedback,hot,px=0,py=0,flags=-1,measured=true,ratio=4/3,gate=0,session=0
const guide=()=>body.hasAttribute('data-guide')
function roomGuide(on,focus=true){
  if(guide()===on)return
  body.toggleAttribute('data-guide',on)
  focusScope()
  notes.setAttribute('aria-expanded',String(on))
  window.scrollTo({top:0,behavior:'instant'})
  c.input_clear(controls)
  hidePointer()
  dropGesture()
  if(on)c.attend(attention,7,-1)
  if(focus){
    if(on)$('#return').focus({preventScroll:true})
    else if(view==='laptop')focusShell()
    else viewport.focus({preventScroll:true})
  }
  dirty=measured=true
}
window.openRoomGuide=()=>roomGuide(true)
notes.onclick=window.openRoomGuide
$('#resume').onclick=$('#return').onclick=()=>roomGuide(false)
expand.hidden=!document.fullscreenEnabled
expand.onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen({navigationUI:'hide'})
  }catch{expand.hidden=true}
}
document.addEventListener('fullscreenchange',()=>{
  const on=!!document.fullscreenElement
  flash()
  expand.setAttribute('aria-pressed',String(on))
  expand.setAttribute('aria-label',on?'Exit full screen':'Enter full screen')
})
new ResizeObserver(()=>{measured=dirty=true}).observe(viewport)
function flash(){
  c.attend(attention,6,-1)
  body.toggleAttribute('data-awake',true)
  flags=-1
  dirty=true
}
document.addEventListener('pointermove',e=>{
  if(!drag&&!guide()&&(e.clientY<86||e.clientY>innerHeight-65)&&!viewport.hasAttribute('data-guest-pointer'))flash()
},{passive:true})
function clearTarget(){
  hot=null
  point.textContent=''
}
function aim(e,hit){
  const id=hit?goals.indexOf(hit.id):-1
  c.attend(attention,e.pointerType==='touch'?3:1,id)
  if(hot?.id!==hit?.id||hot?.edition!==hit?.edition)clearTarget()
  hot=hit
  if(id<1)return
  const r=viewport.getBoundingClientRect()
  px=Math.min(r.width-185,Math.max(10,e.clientX-r.left+17))
  py=Math.max(8,Math.min(r.height-38,e.clientY-r.top+16))
}
function feedbackFrame(dt,mode,moving,goal,objects){
  session=Number(viewport.dataset.session||0)
  const index=goals.indexOf(mode)
  const action=c.on_arrival(attention,goal,index)
  if(action&&props.includes(mode))useObject([0,-1,1][action%4],false)
  const mask=c.attention_frame(attention,dt,index,session,moving)
  pairingHint(!!(mask&32768)&&!guide())
  const reading=viewport.dataset.phone
  const onActivity=!reading||['activity','approved','declined','pending'].includes(reading)
  if(reading==='shell')c.shell_seen(attention)
  const shellTip=!!(mask&16384)
  const nextFlags=mask|(+onActivity<<16)
  if(nextFlags!==flags){
    body.toggleAttribute('data-awake',!!(mask&1))
    body.toggleAttribute('data-action',!!(mask&16))
    body.toggleAttribute('data-notice',!!(mask&8)||shellTip)
    signal.hidden=!(mask&4||shellTip)
    if(!signal.hidden){
      signal.querySelector('span').textContent=shellTip?'Quick Shell ↗':'Activity · 1 request'
      signal.setAttribute('aria-label',shellTip?'Open Quick Shell on the phone':'Open Activity on the phone')
      signal.dataset.next=shellTip?'shell':'phone'
      window.placeSignal()
    }
    flags=nextFlags
  }
  const receiptAction=session===8?'renew':mask&512?'shell':mask&1024?'laptop':mask&256?'checking':''
  const held=!receipt.hidden&&(receipt.matches(':hover')||document.activeElement===receipt)&&
      ((receipt.dataset.next==='shell'&&session===5)||(receipt.dataset.next==='laptop'&&session===6))
  const showReceipt=mode==='phone'&&onActivity&&!!(receiptAction||held)
  if(receipt.hidden===showReceipt)receipt.hidden=!showReceipt
  if(showReceipt&&receiptAction&&receipt.dataset.next!==receiptAction){
    receipt.dataset.next=receiptAction
    receipt.disabled=receiptAction==='checking'
    decision.textContent=session===8?'Request expired':mask&512?'Forwarding on':mask&1024?'Forwarding off':'Checking Linux…'
    follow.textContent=session===8?'Ask again ↗':mask&512?'Try Quick Shell ↗':mask&1024?'Back to laptop ↖':''
  }
  if(!signal.hidden&&measured)window.placeSignal()
  window.touchFeedback(attention,!!(mask&64)&&!reduced.matches)
  const tip=mask&2&&hot&&hot.id!==view&&!guide()?hot.label:''
  if(point.textContent!==tip)point.textContent=tip
  if(tip)point.style.transform=`translate(${px}px,${py}px)`
  const active=props.includes(mode)
  if(use.hidden===active)use.hidden=!active
  if(active){
    const label=window.propLabel(mode)
    if(use.textContent!==label)use.textContent=label
  }
  const title=window.albumTitle(mode,objects)
  if(caption.hidden===!!title)caption.hidden=!title
  if(title!==paperTitle.textContent)paperTitle.textContent=title
  feedback=objects
  const text=mask&128?'Session stopped · Open the corner mark to restart Linux':
    mask&2048?'Drag to look around  ·  Tap the floor to stand':
    mask&4096?'Drag to follow the skyline':
    mask&8192?'Choose a spot to walk to  ·  Drag to look around':
    mask&32?'WASD to walk  ·  Drag to look around':''
  if(cue.textContent!==text)cue.textContent=text
}
function openShell(){
  if(!$('#shell').disabled)$('#shell').click()
}
signal.onclick=()=>signal.dataset.next==='shell'?openShell():choose('phone')
receipt.onclick=()=>{
  if(receipt.dataset.next==='renew')renew()
  else if(receipt.dataset.next==='shell')openShell()
  else if(receipt.dataset.next==='laptop')choose('laptop')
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
  flags=-1
  dirty=true
}
function choose(name,x,z,direct=false,side=0){
  if(!goals.includes(name))return
  if(ready){dropGesture();cancelDevice()}
  $('#info').close()
  roomGuide(false,false)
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
explore.onclick=()=>{
  activities.hidden=!activities.hidden
  explore.setAttribute('aria-expanded',String(!activities.hidden))
}
function useObject(side=0,repeat=true){
  if(!ready||!props.includes(view))return
  pause(false)
  clearTarget()
  window.useProp(view,side,repeat)
  dirty=true
}
use.onclick=()=>{useObject();viewport.focus({preventScroll:true})}
function browse(direction){
  if(!ready||!['art','book'].includes(view))return
  pause(false)
  c.attend(attention,1,-1)
  clearTarget()
  window.browseEdition(view,direction)
  dirty=true
}
$('#previous').onclick=()=>browse(-1)
$('#next').onclick=()=>browse(1)
function stepBack(){
  if(guide()){roomGuide(false);return}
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
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{
  const id=b.dataset.view
  roomGuide(false,false)
  if(ready&&id===view&&props.includes(id))useObject()
  else choose(id)
}
$('#about').onclick=()=>$('#info').showModal()
$('#pause').onclick=()=>pause(!paused)
$('#skip').onclick=()=>reset(true)
$('#replay').onclick=()=>{roomGuide(false);reset(false)}
const movement=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
function interact(hit){
  clearTarget()
  if(guide()){roomGuide(false);return}
  if(read(0)<4.25)return
  if(hit?.activate&&view===hit.id){useObject(hit.edition);return}
  if(view==='laptop'&&hit?.id==='laptop'){stepBack();return}
  if(view==='phone'&&(!hit||hit.id==='laptop'||hit.id==='phone')){stepBack();return}
  if(hit?.id==='couch'&&view==='couch'){stepBack();return}
  if(hit)choose(hit.id,hit.x,hit.z,true,hit.edition)
  else if(view)stepBack()
}
window.strokeKey=code=>{
 if(!ready||view!=='laptop')return
 c.attend(attention,2,-1)
 window.rowanTyping.press(code)
 dirty=true
}
addEventListener('keydown',e=>{
  if($('dialog[open]')||e.isComposing||!(e.target instanceof Element))return
  if((e.key==='?'||e.ctrlKey&&e.shiftKey&&e.code==='Slash')&&!e.metaKey&&!e.altKey){
    e.preventDefault()
    if(!e.repeat)roomGuide(!guide())
    return
  }
  if(e.key==='Escape'){
    if(e.shiftKey){e.preventDefault();choose('Rowan');return}
    if(guide()||view!=='laptop'){e.preventDefault();if(!e.repeat)stepBack()}
    return
  }
  if(!ready||guide())return
  if(!e.target.closest('#caption')&&e.target.closest('button,input,a')&&['Enter',' ','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return
  if(view==='laptop'||view==='phone'||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.code==='Space'&&read(0)<6.5){e.preventDefault();reset(true);return}
  if((view==='art'||view==='book')&&(e.code==='ArrowLeft'||e.code==='ArrowRight')){
    e.preventDefault()
    if(!e.repeat)browse(e.code==='ArrowLeft'?-1:1)
    return
  }
  if(e.code==='KeyE'&&!e.repeat){
    if(props.includes(view)){useObject();return}
    const r=viewport.getBoundingClientRect()
    interact(hot||window.roomHit(r.x+r.width/2,r.y+r.height/2));return
  }
  const k=movement.indexOf(e.code)
  if(k<0)return
  e.preventDefault()
  if(paused)pause(false)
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
  if(e.pointerType==='touch'&&!e.isPrimary)interrupt()
},true)
viewport.onpointerdown=e=>{
  if(!ready||!e.target.matches('#viewport>canvas')||!e.isPrimary||drag)return
  if(guide()){roomGuide(false);return}
  clearTarget()
  if(deviceInput(e)){c.attend(attention,4,-1);return}
  if(e.button!==0)return
  e.preventDefault()
  if(e.pointerType==='touch')flash()
  focusShell()
  const paper=view==='art'||view==='book'&&feedback?.[13]
  c.gesture_begin(gesture,e.clientX,e.clientY,e.pointerType==='touch',!!paper)
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,moved:false,view,
    hit:read(0)>=4.25?window.roomHit(e.clientX,e.clientY):null}
  viewport.setPointerCapture(e.pointerId)
}
viewport.onpointermove=e=>{
  if(!ready||!e.isPrimary||guide())return
  if(!drag){
    if(!e.target.matches('#viewport>canvas')){clearTarget();return}
    if(deviceInput(e)){c.attend(attention,4,-1);clearTarget();return}
    const hit=read(0)<4.25?null:window.roomHit(e.clientX,e.clientY)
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
  if(!ready||guide()||e.ctrlKey||e.metaKey||drag||!e.target.matches('#viewport>canvas')||deviceInput(e))return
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
  if(document.hidden||paused&&!dirty&&now>lightUntil)return
  if(!dirty&&now-last<14)return
  dirty=false
  const dt=last&&!paused?Math.min(.12,(now-last)/1000):0
  last=now
  clock+=dt
  c.input_step(controls,dt)
  c.advance(j,dt,c.input_side(controls),c.input_forward(controls))
  c.frame_actor(output,j)
  const [time,,,,,sit,lid,,,,moving,goal]=state
  const root=window.stageActor(state)
  const mode=goals[c.room_mode(j)]||'floor'
  focus(mode==='floor'?'':mode)
  const device=mode==='laptop'||mode==='phone'
  const quality=c.frame_width(output,dt*1000,device)
  if(measured||quality!==width||gate!==device){
    const rect=viewport.getBoundingClientRect()
    width=quality
    gate=device
    height=Math.max(1,rect.height)
    ratio=Math.max(1,rect.width)/height
    c.framing(j,ratio,reduced.matches)
    const pixels=c.frame_pixels(output,rect.width,rect.height,device)
    window.size(pixels,Math.max(1,Math.round(pixels/ratio)),ratio)
  }
  c.frame_pose(output,s,j,root.x,root.z)
  const objectState=window.tickObjects(dt)
  c.inspect_prop(output,j,objectState[8],objectState[9],objectState[36])
  c.frame_gate(output,j,ratio,height)
  window.roomVisibility(pose,time)
  window.shoot(pose[0],pose[1],pose[2],pose[3],pose[4],pose[5],pose[6],clock)
  if(measured||realign){syncPointer();realign=false}
  if(!load.hidden)load.hidden=true
  const hideSkip=time>=6.5&&(!moving&&sit===1&&lid===1||goal!==1||time>15)
  if(skip.hidden!==hideSkip)skip.hidden=hideSkip
  feedbackFrame(dt,mode,moving,goal,objectState)
  ambience?.frame(now,state,pose,objectState,session,dimmer.value)
  measured=false
}
async function unpack(name,asBlob=false){
  const r=await fetch(name)
  if(!r.ok)throw Error('Missing '+name)
  const raw=new Response(r.body.pipeThrough(new DecompressionStream('gzip')),{headers:{'Content-Type':asBlob?'text/javascript':'application/octet-stream'}})
  return asBlob?raw.blob():raw.arrayBuffer()
}
async function json(name){
  const r=await fetch(name)
  if(!r.ok)throw Error('Missing '+name)
  return r.json()
}
function progress(n){$('#thread').style.transform='scaleX('+n+')'}
async function scene(){
  progress(.12)
  const rig=Promise.all([json('rig.json'),unpack('rig.bin.gz'),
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
  const again=document.createElement('button')
  again.textContent='Try again';again.onclick=()=>location.reload();load.append(again)
  $('#skip').hidden=true
  console.error(error)
})
start(choose,policy)