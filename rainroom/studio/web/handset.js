// Host input, screen readers and the Rune iframe. The Blood state machine
// owns every navigation and authorization transition, including swipes.
import {appKeys} from './focus.js'
import {moduleAt,readAsset} from './wasm.js'
import {glassPainter} from './glass.js'
const json=path=>readAsset(path,r=>r.json())
const [M,pages,posters]=await Promise.all([moduleAt('handset'),json('./handset.json'),json('./catalog.json')])
const LOCK=0,HOME=1,ADDRESS=3,SITE=4,SHARE=6,ADD=7,APP=8,SCAN=10,COMPARE=13,PHOTO=20,TOOLS=21,PREVIEW=22,FINDER=25
const W=390,H=827
const allocate=n=>M.blood_alloc(n,8)>>>0
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
function prepare(p){
 const rows=[]
 let scroll=0
 for(const m of p.marks){
   if(m.kind==='scroll')scroll=1
   if(m.kind==='end')scroll=0
   if(m.kind!=='tap')continue
   const [x,y,w,h,key]=m.a
   rows.push(key,x,y,w,h,m.show,scroll)
   m.offset=scroll
 }
 p.glaze=p.marks.some(m=>m.kind==='glass')
 p.ptr=allocate(rows.length*8)
 p.n=rows.length
 new Float64Array(M.memory.buffer,p.ptr,rows.length).set(rows)
}
pages.forEach(prepare)
const localActions={
 31:['Find on Page','The page shows SudoLoco setup.','Open Installation Help to find the steps.'],
 56:['Nearby Devices','This phone is inside the Rain Room.','Use the laptop menu to pair it.'],
 57:['Print Preview','No printers in this apartment.','You can still save the app to Home.'],
 58:['Options','Share as a link','https://sudolo.co/'],
 59:['Markup','This page is a live app.','Open it from your Home Screen.'],
 66:['AirDrop','No devices nearby.','Pair with the laptop from SudoLoco.'],
 67:['Mail','No account on this guest phone.','Use Copy for a local copy of the link.'],
 68:['Nearby Devices','No shared destinations.','Your real network is never contacted.'],
 69:['Page Zoom','100% · Mobile layout','Open as Web App to use the full screen.'],
 70:['Hide Distractions','The only item here is the app.','Add it to Home to hide Safari’s toolbar.'],
 71:['Privacy & Security','This phone lives in the Rain Room.','No access to your camera or credentials.']
}
export function createHandset({viewport,frame,paint,app,monitor,scanner,effect,fields,scope,onReopen}){
 const ptr=allocate(M.handset_size()),motion=allocate(14*8)
 const channel=new Float64Array(M.memory.buffer,motion,14)
 const value=i=>M.handset_value(ptr,i)
 const show=i=>!!M.handset_show(ptr,i)
 const text=field=>{
   let s=''
   for(let n=0;n<value(6+field);n++)s+=String.fromCharCode(M.handset_text(ptr,field,n))
   return s
 }
 const actions=document.getElementById('phone-actions')
 const keys=appKeys(frame,viewport,actions,request)
 const artwork=glassPainter({paint,request,app,monitor,scanner,posters,lock:pages[LOCK],home:pages[HOME],fields:k=>{
   const [title,a,b]=localActions[k]||[]
   return {'@option':title,'@detail':a,'@detail2':b,...fields()}
 }})
 let active=false,current,stamp=-1000,raf=0,minute,pressed,focusMark,signature='',lastButton=0
 let alertAt=0,cueTimer
 const assistance=allocate(16)
 const lesson=new Float64Array(M.memory.buffer,assistance,2)
 function quiet(){
   alertAt=performance.now()
   clearTimeout(cueTimer)
   if(viewport.hasAttribute('data-prompt'))request()
 }
 function reminder(){
   clearTimeout(cueTimer)
   let id=0
   if(active&&!pressed&&!focusMark&&!document.hidden&&!document.querySelector('dialog[open]')){
     id=M.handset_hint(ptr,performance.now()-alertAt,reduce.matches,assistance,2)
     if(lesson[1]===0)request()
     else if(lesson[1]>0)cueTimer=setTimeout(request,Math.ceil(lesson[1]))
   }
   if(id){
     if(viewport.dataset.prompt!==String(id))viewport.dataset.prompt=String(id)
   }else if(viewport.hasAttribute('data-prompt'))delete viewport.dataset.prompt
   return id
 }
 function request(){
   if(!raf&&!document.hidden&&current)raf=requestAnimationFrame(draw)
 }
 // Release is handled immediately by Blood or Rune. Only the pixels wait
 // for the hand: there is no callback, decision or click to replay later.
 let released=-1,appView=''
 function reveal(){
   if(released<0)return
   stamp=performance.now()
   released=-1
   delete viewport.dataset.landing
   request()
 }
 function present(){
   if(viewport.dataset.page!==String(current.id)){
     viewport.dataset.handset=current.name
     viewport.dataset.page=String(current.id)
   }
   if(appView&&viewport.dataset.phone!==appView)viewport.dataset.phone=appView
 }
 function draw(){
   raf=0
   const now=performance.now()
   if(released>=0){
     if(active&&!reduce.matches&&window.rowanAirborne?.(now-released)){request();return}
     reveal()
   }
   present()
   M.handset_motion(ptr,now-stamp,reduce.matches||!active,motion,14)
   artwork.draw(current,channel,value,show,text,focusMark,active,reminder(),lesson[0],keys.ring(),pressed?.control)
   if(active&&channel[8])request()
 }
 function imprint(x,y,web){
   if(!M.handset_tap(ptr,x,y)||reduce.matches||!window.rowanAirborne?.(0))return
   // A mouse press and release can arrive between two animation frames.
   if(raf){cancelAnimationFrame(raf);draw()}
   released=performance.now()
   viewport.dataset.landing=web?'app':'glass'
   request()
 }
 function controls(){
   const tappable=current.marks.filter(m=>m.kind==='tap'&&m.a[4]&&show(m.show))
   const editing=show(9)
   const key=current.id+':'+tappable.map(m=>m.a[4]).join('.')+':'+show(3)+':'+show(5)
   const field=current.id===ADD?text(0):text(1)
   if(key!==signature){
     const focused=actions.contains(document.activeElement)
     signature=key;focusMark=null
     const label=document.createElement('span')
     label.setAttribute('aria-live','polite')
     const cue=current.id===HOME&&show(24)?'Open '+text(0):show(11)?'':current.cue
     label.textContent=[current.name,cue].filter(Boolean).join('. ')
     actions.replaceChildren(label)
     if(editing){
       const edit=document.createElement('input')
       edit.type='text';edit.autocomplete='off';edit.spellcheck=false
       edit.setAttribute('aria-label',current.id===ADD?'App name':'Address or search')
       edit.maxLength=current.id===ADD?24:64
       edit.oninput=()=>{
         const content=edit.value
         M.handset_action(ptr,95)
         for(const ch of content)M.handset_action(ptr,1000+ch.codePointAt(0))
         sync()
       }
       edit.onfocus=()=>{focusMark=null;request()}
       actions.append(edit)
     }
     for(const mark of tappable){
       const id=mark.a[4]
       if(id>=1000||id===93||id===94)continue
       const button=document.createElement('button')
       button.type='button';button.textContent=id===4&&show(1)&&current.id===HOME?text(0):mark.text
       button.dataset.action=String(id)
       button.onfocus=()=>{
         focusMark=mark
         if(mark.offset){
           const y=mark.a[1]-value(3)
           if(y<154||y+mark.a[3]>792)M.handset_wheel(ptr,y-394)
         }
         request()
       }
       button.onblur=()=>{if(focusMark===mark){focusMark=null;request()}}
       button.onclick=e=>{if(e.isTrusted&&active&&show(mark.show))perform(id)}
       actions.append(button)
     }
     if(focused){
       const first=actions.querySelector('input')||actions.querySelector(`[data-action="${lastButton}"]`)||
         actions.querySelector(`[data-action="${current.focus}"]`)
       // A fresh permission sheet starts without an affirmative selection.
       ;(first||viewport).focus({preventScroll:true})
     }
   }
   const input=actions.querySelector('input')
   if(input&&input.value!==field)input.value=field
 }
 function sync(){
   const next=pages[value(0)]
   if(current!==next){
     quiet()
     artwork.remember();stamp=current?performance.now():-1000
     current=next;pressed=null;focusMark=null;lastButton=0
     if(released<0)present()
     if(next.id===SITE&&!show(11))frame.style.height='670px'
     if(next.id===APP)frame.style.height='752px'
     if(next.id===COMPARE||next.id===SCAN)clock()
   }
   viewport.dataset.pairing=String(value(2))
   controls()
   scope()
   request()
 }
 function change(key,event=false){
   const result=event?M.handset_event(ptr,key):M.handset_action(ptr,key)
   sync()
   if(result)effect(result)
 }
 function perform(key){
   lastButton=key
   if(key===36&&current.id===PREVIEW&&!artwork.capture()){
      artwork.notice('The laptop is still starting');return
   }
   // Expiry never silently restarts a review. A deliberate launch from the
   // installed icon can request a fresh one, which still needs a new choice.
   const reopen=current.id===HOME&&key===4&&show(1)
   change(key)
   if(reopen&&current.id===APP)onReopen()
   if(key===50)artwork.notice(show(22)?'Setup hints paused':'Setup hints on')
 }
 function clock(){
   clearTimeout(minute)
   if(!active&&current?.id!==LOCK)return
   const delay=current?.id===COMPARE?1000:60000-Date.now()%60000+20
   minute=setTimeout(()=>{request();clock()},delay)
 }
 function available(){return current?.id===APP||current?.id===SITE&&!show(11)}
 function inner(y){
   if(!available())return null
   const top=current.id===APP?50:53,height=current.id===APP?752:670
   return y>=top&&y<top+height&&y<783?{top,height}:null
 }
 function cancel(){
   reveal()
   if(pressed&&current.id===LOCK&&value(4)>0)stamp=performance.now()
   pressed=null
   M.handset_cancel(ptr)
   request()
 }
 function input(type,u,v,deltaY=0){
   if(!active)return
   const x=u*W,y=v*H,web=inner(y),panel=current
   const button=M.handset_pick(ptr,panel.ptr,panel.n,x,y)
   if(type!=='pointermove')quiet()
   if(type==='wheel'){
     if(web)return web
     if(M.handset_wheel(ptr,deltaY))request()
     return
   }
   if(type==='pointerdown'){
     focusMark=null;keys.blur()
     pressed={panel,web:button?null:web}
     M.handset_down(ptr,button,x,y)
     if(pressed.web)pressed.control=keys.press(u,(y-web.top)/web.height)
     request()
   }else if(!pressed)return type==='pointermove'?web:null
   if(pressed?.panel!==panel){cancel();return}
   if(pressed.web){
     const captured=pressed.web
     if(!web)return {...captured,cancel:true}
     if(type==='pointermove')M.handset_move(ptr,x,y)
     if(type==='pointerup'){
       imprint(x,y,true)
       M.handset_cancel(ptr)
       pressed=null
     }
     return captured
   }
   if(type==='pointermove'){M.handset_move(ptr,x,y);request()}
   if(type==='pointerup'){
     imprint(x,y,false)
     const action=M.handset_up(ptr,button,x,y)
     pressed=null
     if(action)perform(action)
     else {
       if(panel.id===LOCK)stamp=performance.now()
       request()
     }
     if(current===panel)reveal()
   }
 }
 function keyboard(e){
   if(!active||!current||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented||e.target.closest?.('.site-nav'))return
   if(e.target.closest?.('button,input,textarea,a')&&!actions.contains(e.target))return
   reveal();quiet()
   if(e.key==='Tab')return keys.tab(e,current.id===APP)
   if(e.key==='Escape'&&e.shiftKey)return
   if(e.target.matches?.('#phone-actions input')&&!['Escape','Enter'].includes(e.key))return
   if(e.target.matches?.('#phone-actions button')&&['Enter',' '].includes(e.key))return
   let key=0
   if(e.key==='Escape'&&current.id!==LOCK)key=90
   else if(e.key==='Home'&&current.id!==LOCK)key=91
   else if(e.key==='ArrowUp'&&current.id===LOCK)key=1
   else if(e.key==='ArrowRight'&&current.id===PHOTO)key=37
   else if(e.key==='ArrowLeft'&&current.id===PHOTO)key=38
   else if(show(9)){
     if(e.key==='Enter')key=96
     else if(e.key==='Backspace')key=1008
     else if(e.key.length===1)key=e.key.codePointAt(0)+1000
   }else if(e.key==='Enter'&&!e.repeat)key=current.id===HOME&&show(1)?4:current.focus
   if(key){
     e.preventDefault();e.stopImmediatePropagation()
     if(!e.repeat||key>=1000)perform(key)
   }
 }
 window.addEventListener('keydown',keyboard,true)
 reduce.addEventListener('change',request)
 document.addEventListener('visibilitychange',()=>{if(document.hidden){quiet();cancel()}else{quiet();request();clock()}})
 return {
   reset(){
     M.handset_init(ptr);artwork.clear()
     reveal();appView=''
     signature='';current=null;pressed=null
     frame.style.height='670px'
     sync();clock()
   },
   active(on){
     actions.inert=!on
     if(active===on)return
     active=on
     quiet()
     if(!on){keys.blur();cancel()}
     else request()
     clock()
   },
   input,cancel,available,request,show,value,
   page:()=>current?.id,
   event:id=>change(id,true),
   camera:()=>current?.id===SCAN||current?.id===PREVIEW,
   tab(e){reveal();quiet();keys.tab(e,current.id===APP)},
   landing:()=>released>=0,
   rune(view){
     if(view){appView=view;if(released<0)present()}
     if(available())request()
   },
   say:artwork.notice,
   get cue(){return current?.cue||''}
 }
}
