// Dimensions are local to each hand-lettered piece. Blur stays in device pixels.
function glass(c,color,width,draw){
 const m=c.getTransform(),px=Math.hypot(m.a,m.b)*width
 c.save()
 c.lineCap='round';c.lineJoin='round';c.shadowColor=color
 for(const [k,b,col] of [[2.2,0,'#07060e'],[1.58,4.1,color+'ac'],[1,.98,color],[.39,0,'#fff6e7']]){
  c.shadowBlur=px*b;c.lineWidth=k*width;c.strokeStyle=col;draw()
 }
 c.restore()
}
export function tube(c,path,color,width=8){
 const p=typeof path==='string'?new Path2D(path):path
 glass(c,color,width,()=>c.stroke(p))
}
export function label(c,text,x,y,size,maxWidth,color,font='Arial'){
 c.save();c.font='900 '+size+'px '+font
 c.textAlign='center';c.textBaseline='middle'
 c.fillStyle='#130e18';c.fillText(text,x,y,maxWidth)
 glass(c,color,Math.max(3,size*.052),()=>c.strokeText(text,x,y,maxWidth))
 c.restore()
}
export function mark(c,art,x,y,w,h,color){
 const mask=document.createElement('canvas')
 const s=Math.min(w/art.width,h/art.height)
 mask.width=Math.ceil(art.width*s);mask.height=Math.ceil(art.height*s)
 const q=mask.getContext('2d')
 q.drawImage(art,0,0,mask.width,mask.height)
 if(color){
  q.globalCompositeOperation='source-in';q.fillStyle=color;q.fillRect(0,0,mask.width,mask.height)
 }
 c.save();c.shadowColor=color||'#ff3988'
 for(const blur of [26,6]){
  c.shadowBlur=blur;c.drawImage(mask,x-mask.width/2,y-mask.height/2)
 }
 c.restore()
}
