import {response,responseAt} from './focus.js'
import {createHandset} from './handset.js'
import {companion} from './pairing.js'
import {workspace} from './workspace.js'
import {moduleAt,readAsset} from './wasm.js'
const [runtime,plan]=await Promise.all([moduleAt('session'),readAsset('./session.json',r=>r.json())])
const $=s=>document.querySelector(s)
const frame=$('#handset'),cursor=$('#pointer')
const navigation=$('.site-nav')
let focused='',captured=null,arrivalFocus=false
// The only visible surface is the WebGL scene. Composite real guest pixels
// in a drawable subtree before uploading that canvas to the display material.
function texture(id){
 const target=$('#'+id),layer=target.firstElementChild,buffer=layer.querySelector('canvas')
 const ctx=target.getContext('2d'),raw=buffer.getContext('2d',{alpha:false})
 const w=target.width,h=target.height
 let pointer
 function paint(){
   try{
     if(!ctx.drawElementImage)throw Error()
     ctx.drawElementImage(layer,0,0,w,h)
     target.dataset.render='html'
   }catch{
     ctx.drawImage(buffer,0,0)
     if(pointer){
       ctx.save();ctx.translate(...pointer)
       const arrow=new Path2D('M2 2V24L8 18L13 28L18 26L13 16L21 15Z')
       ctx.fillStyle='#111';ctx.strokeStyle='white';ctx.lineWidth=2
       ctx.fill(arrow);ctx.stroke(arrow);ctx.restore()
     }
     target.dataset.render='canvas'
   }
   window.refreshDisplay?.(id)
 }
 target.onpaint=paint
 function refresh(){
   if(ctx.drawElementImage&&target.requestPaint)target.requestPaint()
   else paint()
 }
 return {
   canvas:buffer,
   clear(){raw.clearRect(0,0,w,h);refresh()},
   write(data){
     raw.drawImage(data,0,0,w,h)
     refresh()
   },
   point(x,y){
     pointer=x===undefined?null:[x,y]
     cursor.style.transform=pointer?`translate(${x}px,${y}px)`:'translate(-100px,-100px)'
     refresh()
   }
 }
}
const lcd=texture('laptop'),phone=texture('phone')
lcd.point()
function rune(){
 return [...(frame.contentDocument?.querySelectorAll('canvas')||[])].sort((a,b)=>b.width*b.height-a.width*a.height)[0]
}
let phoneObserver,phoneSource,ready=false,connection,armed='local'
const queued=[]
const available=mode=>focused===mode&&!navigation.matches(':focus-within')
const device=createHandset({
 viewport:$('#viewport'),frame,paint:phone.write,
 app:()=>ready&&(phoneSource?.isConnected?phoneSource:(phoneSource=rune())),
 monitor:()=>lcd.canvas,scanner:()=>connection?.image()||lcd.canvas,
 fields:()=>({
   '@host':'Unkernel · Rain Room',
   '@sound':ambience?.enabled?'On':'Off',
   '@terminal':state===5?'Quick Shell':'Pair and approve forwarding first',
   ...connection?.fields()
 }),
 effect:deviceEffect,scope:focusScope,onReopen:renew
})
function markPhone(){device.rune()}
function deviceEffect(action){
 switch(action){
   case 1:tell('browser');break
   case 2:tell('installed');break
   case 3:chosen('laptop');break
   case 4:connection?.scan();break
   case 5:
     if(connection&&state===9)connection.connect()
     else device.event(211)
     break
   case 6:case 7:tell('permission',action===6?'allow':'deny');break
   case 8:tell('again');break
   case 9:connection?.abort();break
   case 10:device.say('Link copied on Rowan’s phone');break
   case 11:{
     const link=connection?.paste()
     if(link){
       device.event(215)
       tell('copied',link)
     }else device.say('Choose Copy Pairing Link on the laptop')
     break
   }
   case 12:
     viewport.toggleAttribute('data-torch',!!device.value(10))
     window.roomTorch?.(!!device.value(10));break
   case 13:
     ambience?.toggle()
     device.request();break
   case 15:
     if(runtime.can_shell(state,policy.can_shell(phase))){device.event(214);tell('tour','shell')}
     else device.say('Approve forwarding in Activity first')
     break
   case 16:device.say('Saved to Photos on this phone');break
   case 17:
     if(connection?.valid())tell('scanned',connection.host())
     else device.event(211)
     break
   case 18:if(state===10)tell('paired',armed);break
   case 19:if(state===10)event(3);break
   case 21:
     if(!device.show(11))tell('browser')
     else device.say('SudoLoco is installed · Tap Open')
     break
   case 22:
     if(window.hangPrint?.(device.value(8)))device.say('This pair is on the apartment wall')
     break
   case 23:tell('forget');break
 }
}
function observePhone(){
 if(phoneObserver||!frame.contentDocument?.body)return
 frame.contentWindow.addEventListener('keydown',e=>{
   if(focused!=='phone'||e.isComposing||frame.inert)return
   if(e.key==='Tab'){device.tab(e);return}
   if(e.ctrlKey&&e.shiftKey&&e.code==='Slash'){
     e.preventDefault();e.stopImmediatePropagation();window.focusNavigation?.()
   }else if(e.key==='Escape'&&(e.shiftKey||!e.target.closest?.('input,textarea,[contenteditable=true]'))){
     e.preventDefault();e.stopImmediatePropagation();chosen(e.shiftKey?'Rowan':'laptop')
   }
 },true)
 // Native Enter, Space and assistive activation dispatch a trusted click on
 // the focused Rune button. A keystroke elsewhere cannot authorize a result.
 frame.contentWindow.addEventListener('click',e=>{
   if(e.isTrusted)confirmContact(response(e.target))
 },true)
 frame.contentWindow.addEventListener('focusout',markPhone,true)
 phoneObserver=new MutationObserver(markPhone)
 phoneObserver.observe(frame.contentDocument.body,{subtree:true,childList:true,attributes:true,characterData:true})
 frame.contentWindow.addEventListener('studio-present',markPhone)
 markPhone()
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){markPhone();renderer?.snapshot()}})
const computer=$('#computer')
let renderer,vm,kw,chosen,ambience,started=false
const viewport=$('#viewport')
let lastMouse
function takeover(hit){
 if(focused!=='laptop'||hit?.id!=='laptop'){hidePointer();return}
 viewport.setAttribute('data-guest-pointer','')
 lcd.point(Math.round(hit.u*1119)-2,Math.round(hit.v*699)-2)
}
export function hidePointer(){
 if(!viewport.hasAttribute('data-guest-pointer'))return
 connection?.hover(null)
 viewport.removeAttribute('data-guest-pointer')
 lcd.point()
}
export function syncPointer(){
 if(!lastMouse||focused!=='laptop'||computer.inert)return
 const [x,y]=lastMouse
 takeover(document.elementFromPoint(x,y)?.matches('#viewport>canvas')?window.displayHit?.(x,y):null)
}
addEventListener('pointermove',e=>{
 if(e.pointerType==='touch')return
 lastMouse=[e.clientX,e.clientY]
 if(!e.target.matches('#viewport>canvas'))hidePointer()
},true)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkExpiry()})
addEventListener('scroll',syncPointer,{passive:true})
addEventListener('resize',syncPointer)
export function cancelDevice(){
 // Clear pressed state inside the embedded app when a gesture is interrupted,
 // even if the browser took pointer capture before delivering pointerup.
 const last=captured
 if(last?.id==='phone'){window.rowanTouch?.(4);device.cancel()}
 captured=null
 hidePointer()
 if(!last)return
 if(last.owner?.hasPointerCapture(last.pointerId))last.owner.releasePointerCapture(last.pointerId)
 if(last.id==='phone'&&!last.rune)return
 const w=(last.id==='phone'?frame:computer).contentWindow
 const node=last.id==='phone'?rune():last.target
 if(node?.isConnected)node.dispatchEvent(new w.PointerEvent('pointercancel',{
   bubbles:true,view:w,pointerId:last.pointerId,pointerType:last.pointerType,isPrimary:true
 }))
}
viewport.addEventListener('lostpointercapture',e=>{
 if(captured?.pointerId===e.pointerId)cancelDevice()
})
// Linux and Rune initialise concurrently. Keep an off-camera iframe from
// taking the room's keyboard focus when its own first view mounts.
export function pairingHint(visible){connection?.hint(visible&&!device.show(22))}
export function focusScope(){
 const active=available('phone')
 device.active(active)
 frame.inert=!active||!device.available()||!ready
 if(!active||!device.camera())connection?.leave()
 computer.inert=!available('laptop')
 if(computer.inert)connection?.hint(false)
 if(navigation.matches(':focus-within'))cancelDevice()
}
function reclaim(){
 if(!document.hasFocus())return
 const el=document.activeElement
 if(el!==frame&&el!==computer||!el.inert)return
 if(!navigation.matches(':focus-within'))focusShell()
}
addEventListener('blur',()=>{
 // Focusing the pressed device blurs the top-level document synchronously.
 // Preserve this contact through the focus handoff on both 3D displays.
 const active=document.activeElement
 if(!(active===frame&&focused==='phone'||active===computer&&focused==='laptop'))cancelDevice()
 queueMicrotask(reclaim)
})
function setup(){
 if(!kw||started||!['laptop','phone'].includes(focused))return
 started=true
 kw.term.setFontSize(18)
 kw.windows.send(0,'sudo loco status\r')
 if(focused==='laptop')focusShell(true)
}
export function surface(view){
 cancelDevice()
 if(document.activeElement===frame||document.activeElement===computer)$('#viewport').focus({preventScroll:true})
 focused=view
 focusScope()
 syncPointer()
 if(view==='laptop')renderer?.snapshot()
 if(view==='phone'){device.request();connection?.visible()}
 else window.rowanTouch?.(4)
 setup()
 if(view==='laptop')focusShell(true)
}

export function focusShell(automatic=false){
 if(automatic&&navigation.matches(':focus-within'))return
 arrivalFocus=automatic
 if(kw&&focused==='laptop'){
   computer.focus({preventScroll:true})
   if(!computer.contentDocument.querySelector('#loco-panel:not([hidden])')&&computer.contentDocument.querySelector('.wm-win[data-focused=true] .wterm'))kw.term.focus()
 }
 else $('#viewport').focus({preventScroll:true})
}
function forward(e,x,y,down,up,inside){
 const doc=computer.contentDocument,w=computer.contentWindow
 const target=doc.elementFromPoint(x,y)
 if(!target)return
 if(e.type==='pointermove')connection?.hover(target)
 if(down){
   captured.target=target
   captured.command=connection?.press(target)
   captured.trusted=e.isTrusted&&e.button===0
   computer.focus({preventScroll:true})
 }
 const node=captured?.target||target
 const opts={bubbles:true,cancelable:true,view:w,clientX:x,clientY:y,screenX:x,screenY:y,pointerId:e.pointerId,pointerType:e.pointerType,isPrimary:true,button:e.button,buttons:e.buttons,deltaX:e.deltaX,deltaY:e.deltaY,ctrlKey:e.ctrlKey,shiftKey:e.shiftKey,altKey:e.altKey}
 if(e.type==='wheel'){
   if(node.dispatchEvent(new w.WheelEvent('wheel',opts)))for(let n=node;n;n=n.parentElement)if(n.scrollHeight>n.clientHeight){n.scrollBy(e.deltaX,e.deltaY);break}
   return
 }
 const allow=node.dispatchEvent(new w.PointerEvent(e.type,opts))
 if(allow&&e.type!=='pointercancel')node.dispatchEvent(new w.MouseEvent(e.type.replace('pointer','mouse'),opts))
 if(down){
   if(target.closest('.wterm'))kw?.term.focus()
   else target.closest('input,textarea,button,[tabindex]')?.focus({preventScroll:true})
 }
 if(up&&inside&&node===target&&e.type!=='pointercancel'){
   node.dispatchEvent(new w.MouseEvent(e.button===2?'contextmenu':'click',{...opts,detail:1}))
   if(captured?.command)connection?.release(captured.command,target,captured.trusted&&e.isTrusted&&e.button===0)
 }
}
export function deviceInput(e){
 if(navigation.matches(':focus-within'))return false
 const down=e.type==='pointerdown',up=e.type==='pointerup'||e.type==='pointercancel'
 const pointer=e.pointerId
 // A contact belongs to the glass it started on. Releasing a drag over a
 // different device, a browser cancellation, or a second finger can never
 // click a control that wasn't pressed. The wheel has no pointer identity.
 if(e.type!=='wheel'){
   if(captured&&pointer!==captured.pointerId)return true
   if(up&&!captured)return false
 }
 const hit=window.displayHit?.(e.clientX,e.clientY)
 const inside=hit?.id===focused
 const screen=inside?hit:captured
 if(!screen||!['phone','laptop'].includes(screen.id)){
   hidePointer()
   return false
 }
 if(captured&&captured.id==='phone'&&(!inside||e.type==='pointercancel')){
   cancelDevice()
   e.preventDefault()
   return true
 }
 if(captured&&inside){captured.u=hit.u;captured.v=hit.v}
 const {u,v,id}=screen
 // Never let a second tap click through into a page that is still hidden
 // under the last contact. Drags and ordinary text entry stay live.
 if(id==='phone'&&device.landing()&&!captured){
   e.preventDefault()
   return true
 }
 if(down){
   if(!e.isPrimary||captured||id==='phone'&&e.button!==0)return true
   captured={...screen,pointerId:pointer,pointerType:e.pointerType,owner:e.target,
     review:state===3&&id==='phone'&&e.isTrusted?reviewStart:null}
   e.target.setPointerCapture(pointer)
 }
 if(id==='laptop'){
   if(down)arrivalFocus=false
   const x=Math.floor(u*1119),y=Math.floor(v*699)
   takeover(e.type==='pointercancel'||e.pointerType==='touch'?null:hit)
   forward(e,x,y,down,up,inside)
 }else{
   if(captured&&e.type!=='wheel')window.rowanTouch?.(down?1:up?3:2,u,v)
   const area=device.input(e.type,u,v,e.deltaY)
   if(area?.cancel){cancelDevice();e.preventDefault();return true}
   if(area){
     const canvas=rune()
     if(canvas&&ready){
       if(down)captured.rune=true
       const w=frame.contentWindow,r=canvas.getBoundingClientRect()
       const x=u*r.width,y=(v*827-area.top)/area.height*r.height
       const opts={bubbles:true,cancelable:true,view:w,clientX:x+r.left,clientY:y+r.top,pointerId:pointer,pointerType:e.pointerType,isPrimary:true,button:e.button,buttons:e.buttons,pressure:e.pressure,deltaX:e.deltaX,deltaY:e.deltaY}
       const forwarded=e.type==='wheel'?new w.WheelEvent(e.type,opts):new w.PointerEvent(e.type,opts)
       Object.defineProperties(forwarded,{offsetX:{value:x},offsetY:{value:y}})
       if(captured?.review!=null&&(down||up)){
         const intent=responseAt(frame.contentDocument,opts.clientX,opts.clientY)
         if(down)captured.intent=intent
         if(up&&(captured.intent||intent)){
           if(!intent||intent!==captured.intent||captured.review!==reviewStart||!e.isTrusted||!captured.rune){
             cancelDevice();e.preventDefault();return true
           }
           confirmContact(intent)
         }
       }
       canvas.dispatchEvent(forwarded)
       markPhone()
     }
   }
   e.target.style.cursor='pointer'
 }
 if(up)captured=null
 e.preventDefault()
 return true
}
function tell(kind,value=''){
 if(!ready){if(queued.length<16)queued.push([kind,value]);return}
 frame.contentWindow.postMessage({kind,value,session:String(sessionId)},location.origin)
}
let state=0,phase=0,policy,sessionId=0
let reviewStart=0,contact=-1,intent='',expiry
function confirmContact(choice){
 if(choice&&state===3&&device.page()===8&&available('phone')&&!frame.inert&&!document.hidden){
   contact=performance.now()-reviewStart
   intent=choice
 }
}
function checkExpiry(){
 if(!runtime.review_due(state,performance.now()-reviewStart))return false
 phase=policy.step(phase,4)
 tell('receipt','expired')
 event(8)
 status('Request expired. Reopen SudoLoco on the phone to ask again.')
 device.say('Expired · Reopen SudoLoco to ask again')
 return true
}
function renew(){
 if(state===8&&available('phone')&&device.page()===8)event(3)
}
function event(id){
 const prev=state
 state=runtime.session(state,id)
 viewport.dataset.session=state
 window.invalidateScene?.()
 if(prev===state)return
 if(state===5&&runtime.can_shell(state,policy.can_shell(phase)))device.event(217)
 if(state===7)device.event(218)
 connection?.sync()
 clearTimeout(expiry)
 contact=-1;intent=''
 if(state===3){
   phase=policy.step(phase,1)
   reviewStart=performance.now()
   expiry=setTimeout(checkExpiry,300020)
   tell('link')
 }
}
function status(value){$('#system').textContent=value}
async function run(machine,cmd){
 const r=await machine.exec('/bin/sh',['-c',cmd])
 if(r.exitCode!==0)throw Error('Guest command failed')
 return r.stdout.trim()
}
async function send(type,data){
 const machine=vm
 if(!machine)return
 try{
   if(type==='forward'){
     const enabled=data==='allow'
     const rules=await run(machine,enabled?plan.on:plan.off)
     if(machine!==vm)return
     if(state!==4||!rules.includes(enabled?'forward=true':'forward=false'))throw Error('Guest receipt mismatch')
     status(rules)
     event(enabled?5:6)
     tell('receipt',data)
     tell('notice',enabled?'SudoLoco · Forwarding enabled':'SudoLoco · Forwarding disabled')
   }else if(type==='shell'&&typeof data==='string'&&data.length<4096&&runtime.can_shell(state,policy.can_shell(phase))){
     const r=await machine.exec('/bin/sh',['-c',data])
     if(machine===vm)tell(r.exitCode===0?'ok':'fail',(r.stdout+r.stderr).slice(0,16000))
   }
 }catch{if(machine===vm){event(7);status('Linux session ended. Reload to restart.')}}
}
let startup
function boot(){
 startup?.abort()
 startup=new AbortController()
 const {signal}=startup
 cancelDevice()
 connection?.stop();connection=null
 ready=false;armed='local';queued.length=0
 renderer?.stop()
 if(phoneObserver){phoneObserver.disconnect();phoneObserver=null}
 frame.contentWindow.removeEventListener('studio-present',markPhone)
 phoneSource=null
 delete viewport.dataset.phone
 renderer=kw=vm=null
 window.roomTorch?.(false);viewport.removeAttribute('data-torch')
 started=false
 lcd.clear();phone.clear();device.reset()
 deviceEffect(12)
 phase=policy.step(phase,0)
 event(0)
 status('Starting Unkernel…')
 const id=++sessionId,mobile=window.studioMobile
 frame.src='./phone/index.html?session='+id+(mobile?'&canvas=2d':'')+'#setup'
 computer.onload=async()=>{
   const w=computer.contentWindow
   if(id!==sessionId||new URL(w.location.href).searchParams.get('session')!==String(id))return
   try{
     renderer=workspace(computer,data=>{lcd.write(data);if(device.camera())device.request()})
     w.addEventListener('keydown',e=>{
       if(focused!=='laptop'||e.isComposing)return
       if(arrivalFocus&&e.key==='Shift')return
       // The automatic camera move focuses Linux. Keep the first Tab on
       // the website until the visitor starts operating the computer.
       if(arrivalFocus&&e.key==='Tab'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
         e.preventDefault();e.stopImmediatePropagation()
         navigation.querySelector(e.shiftKey?'#dial-knob':'a').focus()
         return
       }
       arrivalFocus=false
       if(e.ctrlKey&&e.shiftKey&&e.code==='Slash'){e.preventDefault();e.stopImmediatePropagation();window.focusNavigation?.();return}
       if(e.shiftKey&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();chosen('Rowan');return}
       if(e.ctrlKey&&e.shiftKey&&e.code==='KeyM'){
         e.preventDefault();e.stopImmediatePropagation()
         connection?.focusMenu()
         return
       }
       window.strokeKey?.(e.code)
     },true)
     const api=await new Promise((resolve,reject)=>{
       const deadline=performance.now()+plan.gui_timeout_ms
       function ready(){
         if(id!==sessionId)return reject(Error('Session superseded'))
         const guest=w.KW
         if(guest?.errors?.some(e=>e.fatal))return reject(Error('Unkernel failed to initialize'))
         if(guest?.ready)return resolve(guest)
         if(performance.now()>deadline)return reject(Error('Unkernel startup timeout'))
         requestAnimationFrame(ready)
       }
       ready()
     })
     const machine=await api.ready()
     if(id!==sessionId)return
     if(api.config.data||api.config.net)throw Error('Expected a disposable offline guest')
     async function asset(file){
       const data=await readAsset('./guest/'+file,r=>{
         const bytes=!mobile&&file.endsWith('.gz')?new Response(r.body.pipeThrough(new DecompressionStream('gzip'))):r
         return bytes.arrayBuffer()
       },signal)
       const bytes=new w.Uint8Array(data)
       // A read-only computed file lets Unkernel read directly from the
       // downloaded array instead of duplicating it in its in-memory FS.
       return mobile?()=>bytes:bytes
     }
     const [loco,site_phone,host]=await Promise.all(['loco.gz','site_phone.gz','host.sh'].map(asset))
     if(id!==sessionId)return
     const files=mobile?{'loco.gz':loco,'site_phone.gz':site_phone,host}:{loco,site_phone,host}
     const mount=await machine.mount('/mnt/studio',files,{readOnly:true})
     try{await run(machine,mobile?plan.unpack:plan.setup)}finally{await mount.unmount()}
     const rules=await run(machine,plan.status)
     if(id!==sessionId)return
     connection=companion({computer,machine,blood:runtime,device,monitor:lcd.canvas,choose:chosen,
       active:available,session:()=>state,mark:()=>{window.invalidateScene?.();renderer?.snapshot()},
       verified:mode=>{if(id===sessionId){armed=mode;event(10)}}})
     vm=machine;kw=api
     setup()
     status(rules);event(2);reclaim()
   }catch(err){
     if(id!==sessionId)return
     event(7)
     if(w.KW?.errors?.some(e=>e.fatal&&e.kind==='preflight')){
       status('This browser can’t run the Linux laptop. Try the latest version of your browser.')
     }else{
       console.error(err)
       status('Unable to start Unkernel. Reload to restart.')
     }
   }
 }
 computer.src=(mobile?plan.portable:plan.computer)+'&session='+id
}
addEventListener('message',({origin,source,data})=>{
 if(origin!==location.origin||source!==frame.contentWindow||!data||data.session!==String(sessionId))return
 if(data.phone==='ready'&&(state===0||state===2)){
   ready=true
   tell('standby')
   event(1);device.event(200);observePhone();reclaim()
   for(const [kind,value] of queued.splice(0))tell(kind,value)
 }
 if(ready&&state!==7){
   switch(data.phone){
     case 'recheck':device.event(203);break
     case 'scan':device.event(204);break
     case 'paste':device.event(205);break
     case 'rescan':device.event(216);break
     case 'connect':
       if(connection?.paste())device.event(207)
       else device.say('Copy a current pairing link first')
       break
     case 'passkey':device.event(208);break
     case 'alerts':device.event(212);break
     case 'configured':if(state===10)device.event(213);break
   }
 }
 if(data.phone==='error'){event(7);status('Phone app unavailable. Reload to restart.')}
 if(typeof data.sudoloco==='string'&&data.sudoloco.length<24)device.rune(data.sudoloco)
 if(data.sudoloco||data.phone)markPhone()
 if(state===3&&['allow','deny','reply'].includes(data.phone)){
   if(checkExpiry())return
   if(device.page()!==8||!available('phone')||intent!==data.phone||!runtime.accept_decision(state,performance.now()-reviewStart,contact)){
     tell('receipt','retry')
     return
   }
   phase=policy.step(phase,data.phone==='allow'?2:3)
   event(4)
   send('forward',data.phone)
 }
 if(data.phone==='shell'){
   if(runtime.can_shell(state,policy.can_shell(phase)))send('shell',data.data)
   else tell('fail','Approve forwarding in Activity first.')
 }
})
// WebKit can cache the room before the Unkernel worker and Rune frame
// finish starting. Replace an unfinished pair only. The existing session
// id rejects late replies, and no live pairing or decision is replayed.
addEventListener('pageshow',event=>{
 if(event.persisted&&sessionId&&(!ready||!vm))boot()
})
export async function start(choose,gate,sound){
 chosen=choose
 policy=gate
 ambience=sound
 boot()
}
