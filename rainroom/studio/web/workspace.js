// Unkernel's actual React document stays interactive at its native resolution.
// A shadow tree avoids duplicate IDs in React's DOM. Content is mirrored only
// when the guest document actually changes: an idle desktop costs no DOM
// clones, no repaint and no texture upload.
export function workspace(source,write){
 const doc=source.contentDocument,out=document
 const surface=document.createElement('canvas')
 surface.width=1120;surface.height=700
 surface.setAttribute('layoutsubtree','');surface.setAttribute('content','drawable')
 surface.style.cssText='position:absolute;left:0;top:0'
 const layer=document.createElement('div')
 layer.setAttribute('drawable','')
 layer.style.cssText='position:relative;width:1120px;height:700px;overflow:hidden'
 surface.append(layer);source.after(surface)
 const shadow=layer.attachShadow({mode:'open'})
 const html=document.createElement('div'),body=document.createElement('div'),styleNode=document.createElement('style')
 html.id='os-root';body.id='os-body'
 shadow.append(styleNode,html);html.append(body)
 const root=document.createElement('div')
 root.inert=true
 root.style.cssText='position:relative;width:1120px;height:700px;contain:layout paint;overflow:hidden'
 body.append(root)
 const ctx=surface.getContext('2d')
 const native=!!(ctx.drawElementImage&&surface.requestPaint&&CanvasRenderingContext2D.prototype.drawElementImage)
 let pending=false,css='',signature='',done=false,version=0
 const syncStyles=()=>{
   // Unkernel adds WTerm's stylesheet when the guest boots. A link can
   // already exist while the CSSOM still has no rules for it.
   const sheets=[...doc.styleSheets]
   const key=sheets.map(s=>(s.href||s.ownerNode?.textContent||'')+':'+s.cssRules.length).join('\n')
   if(signature===key)return
   signature=key
   domDirty=true

   const freeze=out.createElement('style')
   freeze.textContent='*,*::before,*::after{animation:none!important;transition:none!important}html,body{margin:0;width:1120px;height:700px}'

   css=Array.from(doc.styleSheets,s=>Array.from(s.cssRules||[],r=>r.cssText).join('\n')).join('\n')+freeze.textContent
   styleNode.textContent=css.replaceAll(':root','#os-root').replace(/(?<![\w.-])html\b/g,'#os-root').replace(/(?<![\w.-])body\b/g,'#os-body')+'#os-root,#os-body{width:1120px;height:700px;margin:0;overflow:hidden}'
 }
 surface.onpaint=()=>{
   if(!native||done)return
   try{ctx.drawElementImage(layer,0,0,1120,700)}catch{return}
   surface.dataset.ready=1;write(surface)
 }
 // Maintain a map of source nodes, so a clock tick, cursor or window drag
 // can be painted without making a new copy of the whole desktop.
 let dirty=true,domDirty=true,queued=false
 const clones=new WeakMap(),scrollers=new Set(),canvases=new Map()
 const queue=()=>{if(queued||done||document.hidden)return;queued=true;requestAnimationFrame(()=>{queued=false;snapshot()})}
 const invalidate=()=>{dirty=true;queue()}
 const observer=new MutationObserver(changes=>{
   for(const change of changes){
     const node=change.target
     const copy=clones.get(node)
     if(!copy||change.type==='childList'||node===doc.documentElement||node===doc.body){
       domDirty=true;break
     }
     if(change.type==='characterData'){copy.nodeValue=node.nodeValue;continue}
     const key=change.attributeName
     if(change.attributeNamespace||key.startsWith('on')){domDirty=true;break}
     if(node.hasAttribute(key))copy.setAttribute(key,node.getAttribute(key))
     else copy.removeAttribute(key)
   }
   invalidate()
 })
 observer.observe(doc.documentElement,{subtree:true,childList:true,attributes:true,characterData:true})
 const onStyle=e=>{if(e.target.localName==='link'){signature='';invalidate()}}
 doc.addEventListener('load',onStyle,true)
 const onScroll=e=>{if(e.target.nodeType===1)scrollers.add(e.target);invalidate()}
 doc.addEventListener('scroll',onScroll,true)
 function cloneTree(){
   scrollers.clear();canvases.clear()
   for(const el of [doc.documentElement,doc.body]){
     const dest=el===doc.body?body:html
     for(const a of [...dest.attributes])if(a.name!=='id'&&!el.hasAttribute(a.name))dest.removeAttribute(a.name)
     for(const a of el.attributes)dest.setAttribute(a.name,a.value)
   }
   const live=[...doc.body.children].filter(e=>!e.matches('script,noscript,iframe,link'))
   const copies=live.map(el=>el.cloneNode(true))
   for(let i=0;i<live.length;i++){
     const src=doc.createTreeWalker(live[i]),dst=out.createTreeWalker(copies[i])
     do{
       const node=src.currentNode,copy=dst.currentNode
       clones.set(node,copy)
       if(node.nodeType!==1)continue
       if(node.scrollTop||node.scrollLeft)scrollers.add(node)
       if(node.localName==='canvas'){
         if(native)canvases.set(node,copy)
         else{
           const img=out.createElement('img')
           for(const a of copy.attributes)img.setAttribute(a.name,a.value)
           canvases.set(node,img)
         }
       }
     }while(src.nextNode()&&dst.nextNode())
   }
   for(const el of copies)el.querySelectorAll('script,iframe,object,embed').forEach(x=>x.remove())
   root.replaceChildren(...copies)
   if(!native)for(const [node,img] of canvases)clones.get(node).replaceWith(img)
 }
 function syncScroll(){
   for(const el of scrollers){
     const copy=clones.get(el)
     if(!copy)continue
     if(native){copy.scrollTop=el.scrollTop;copy.scrollLeft=el.scrollLeft}
     else for(const child of copy.children)child.style.translate=`${-el.scrollLeft}px ${-el.scrollTop}px`
   }
   scrollers.clear()
 }
 function snapshot(){
   if(pending||done)return
   if(!doc.getElementById('workspace')){dirty=true;return}
   if(!dirty)return
   dirty=false
   syncStyles()
   if(domDirty){domDirty=false;cloneTree()}
   for(const [c,copy] of canvases){
     if(!c.width||!c.height)continue
     if(native)copy.getContext('2d').drawImage(c,0,0)
     else copy.src=c.toDataURL()
   }
   syncScroll()
   if(native){surface.requestPaint();return}
   // Browsers without HTML-in-canvas rasterize the same DOM with foreignObject.
   const tree=doc.documentElement.cloneNode(false)
   const style=out.createElement('style')
   style.textContent=css.replaceAll(':root','html')
   const copyBody=doc.body.cloneNode(false)
   copyBody.append(root.cloneNode(true))
   tree.append(style,copyBody)
   const xml=new XMLSerializer().serializeToString(tree).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'')
   const image=new Image()
   const token=++version
   pending=true
   image.onload=()=>{pending=false;if(!done&&token===version)write(image);if(!done&&dirty)queue()}
   image.onerror=()=>{pending=false;surface.dataset.err='svg';if(!done&&dirty)queue()}
   image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="700"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`)
 }
 snapshot()
 return {snapshot,stop(){done=true;surface.onpaint=null;observer.disconnect();doc.removeEventListener('scroll',onScroll,true);doc.removeEventListener('load',onStyle,true);surface.remove()}}
}
