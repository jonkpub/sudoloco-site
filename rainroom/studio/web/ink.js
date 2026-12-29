// Preserve native hit testing, focus and accessible names while painting
// the same Blood-authored HTML through the browser's drawable API.
for(const node of document.querySelectorAll('[data-draw]')){
 const canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d')
 if(!ctx.drawElementImage)continue
 canvas.setAttribute('content','drawable')
 canvas.setAttribute('layoutsubtree','')
 canvas.setAttribute('aria-hidden','true')
 canvas.className='ink'
 canvas.inert=true
 node.before(canvas)
 function update(){
   const {width,height}=node.getBoundingClientRect()
   if(!width||!height){canvas.classList.remove('painted');return}
   const mirror=node.cloneNode(true)
   mirror.removeAttribute('data-draw')
   mirror.removeAttribute('id')
   mirror.querySelectorAll('[data-view]').forEach(el=>el.removeAttribute('data-view'))
   mirror.setAttribute('drawable','')
   mirror.style.cssText=`margin:0;width:${width}px;height:${height}px`
   mirror.querySelectorAll('[id]').forEach(el=>{el.classList.add(el.id);el.removeAttribute('id')})
   canvas.replaceChildren(mirror)
   const ratio=devicePixelRatio
   canvas.width=Math.ceil(width*ratio)
   canvas.height=Math.ceil(height*ratio)
   Object.assign(canvas.style,{width:width+'px',height:height+'px',left:node.offsetLeft+'px',top:node.offsetTop+'px'})
   canvas.onpaint=()=>{
     try{
       ctx.clearRect(0,0,canvas.width,canvas.height)
       ctx.drawElementImage(mirror,0,0,canvas.width,canvas.height)
       canvas.classList.add('painted')
     }catch{canvas.classList.remove('painted')}
   }
   canvas.requestPaint?.()
 }
 new ResizeObserver(update).observe(node)
 new MutationObserver(update).observe(node,{subtree:true,childList:true,characterData:true,attributes:true})
 addEventListener('resize',update)
}