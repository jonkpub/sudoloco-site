// Focus the actual controls in Rune's accessibility mirror. The iframe
// normally keeps these out of the tab order to manage a full-screen app.
// Here that window shares a display with Safari and the system sheets.
const blocked='[inert],[hidden],[aria-hidden="true"],[aria-disabled="true"],:disabled'
function visible(node){
 if(!node||node.closest(blocked))return false
 const r=node.getBoundingClientRect(),win=node.ownerDocument.defaultView
 return r.width>0&&r.height>0&&r.right>0&&r.left<win.innerWidth&&r.bottom>0&&r.top<win.innerHeight
}
export function appKeys(frame,viewport,actions,request){
 let selected,field,turn=0
 const root=()=>frame.contentDocument?.querySelector('[data-rune-a11y]')
 const controls=()=>[...root()?.querySelectorAll('button,a,[role="textbox"],[role="button"]')||[]].filter(visible)
 function blur(){
   if(!selected)return
   selected=null;field=null
   request()
 }
 function tab(e,standalone){
   if(e.key!=='Tab'||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||frame.inert)return
   const inside=e.target.ownerDocument===frame.contentDocument
   if(!inside&&e.target!==viewport&&e.target!==document.body&&!actions.contains(e.target))return
   const app=controls()
   // Rune removes the accessibility textbox when its native editor takes
   // over. Keep its place between the surrounding controls while typing.
   const mirrored=field&&app.findIndex(el=>el.matches('[role="textbox"]')&&el.getAttribute('aria-label')===field.label)
   if(inside&&field&&e.target.matches('input,textarea')&&!app.includes(e.target)
     &&field.label===e.target.getAttribute('aria-label')){
     if(mirrored!==-1)app[mirrored]=e.target
     else app.splice(Math.min(field.index,app.length),0,e.target)
   }else if(inside&&field&&mirrored===-1&&
     (e.shiftKey?field.after:field.before)===e.target&&field.until>performance.now()){
     // Blur hides the native editor immediately, but Rune rebuilds the
     // mirror at the next paint. Reverse Tab during that gap still belongs
     // to the field. Abandon the handoff when the user moves elsewhere.
     e.preventDefault();e.stopImmediatePropagation()
     const ticket=++turn
     const restore=()=>{
       if(ticket!==turn||frame.inert||document.activeElement!==frame||
         frame.contentDocument.activeElement!==e.target||!field)return
       const input=controls().find(el=>el.matches('[role="textbox"]')&&el.getAttribute('aria-label')===field.label)
       if(!input){
         if(performance.now()<field.until)requestAnimationFrame(restore)
         return
       }
       selected=input
       field.rect=input.getBoundingClientRect()
       input.focus({preventScroll:true})
       request()
     }
     requestAnimationFrame(restore)
     return
   }
   const os=[...actions.querySelectorAll('input,button:not(:disabled)')]
   const list=standalone?[...app,...os]:[...os,...app]
   const active=inside&&selected?.isConnected&&!app.includes(e.target)?selected:e.target
   const index=list.indexOf(active)
   if(!inside&&index<0&&e.shiftKey)return
   if(!inside&&index===list.length-1&&!e.shiftKey)return
   const next=index<0&&e.shiftKey?list.at(-1):list[index+(e.shiftKey?-1:1)]
   const target=next||(e.shiftKey?viewport:document.querySelector('.site-nav a'))
   e.preventDefault();e.stopImmediatePropagation()
   selected=app.includes(target)?target:null
   turn++
   if(selected?.matches('[role="textbox"]')){
     const index=app.indexOf(selected)
     field={rect:selected.getBoundingClientRect(),index,label:selected.getAttribute('aria-label'),
       before:app[index-1],after:app[index+1],until:0}
   }else if(field&&e.target.matches('input,textarea'))field.until=performance.now()+240
   else field=null
   target.focus({preventScroll:true})
   request()
 }
 function ring(){
   if(!selected||frame.inert||document.activeElement!==frame)return
   const el=frame.contentDocument.activeElement
   const editing=field&&el.matches('input,textarea')&&el.getAttribute('aria-label')===field.label
   if(!editing&&(el!==selected||!visible(selected)))return
   const r=editing?field.rect:selected.getBoundingClientRect()
   const w=frame.contentWindow
   return [r.left/w.innerWidth,r.top/w.innerHeight,r.width/w.innerWidth,r.height/w.innerHeight]
 }
 // Use the visible Rune control only to illuminate the pressed glass.
 // Rune still owns hit-testing and actions. Keep a rectangle, never a
 // button or a deferred activation, while a finger approaches the glass.
 function press(u,v){
   if(frame.inert)return
   const w=frame.contentWindow
   const x=u*w.innerWidth,y=v*w.innerHeight
   let rect
   for(const node of controls()){
     if(!node.matches('button,a,[role="button"]'))continue
     const r=node.getBoundingClientRect()
     if(x<r.left||y<r.top||x>=r.right||y>=r.bottom)continue
     if(!rect||r.width*r.height<rect.width*rect.height)rect=r
   }
   if(rect)return [rect.left/w.innerWidth,rect.top/w.innerHeight,rect.width/w.innerWidth,rect.height/w.innerHeight]
 }
 return {tab,blur,ring,press}
}

// Bind a release to the very same visible request button that received
// the press. A click in a tab, text field or obscured card is not a vote.
export function response(node){
 const button=node?.closest?.('[data-rune-a11y] [role="alertdialog"] button')
 if(!visible(button))return ''
 switch((button.getAttribute('aria-label')||button.textContent).trim()){
   case 'Approve':return 'allow'
   case 'Decline':return 'deny'
   case 'Reply':return 'reply'
   default:return ''
 }
}
export function responseAt(doc,x,y){
 for(const button of doc.querySelectorAll('[data-rune-a11y] [role="alertdialog"] button')){
   const rect=button.getBoundingClientRect()
   if(x>=rect.left&&x<rect.right&&y>=rect.top&&y<rect.bottom)return response(button)
 }
 return ''
}
