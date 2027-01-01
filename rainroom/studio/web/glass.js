// Canvas implementation of the retained Blood drawing list. Geometry is
// in phone points; neither the hit map nor the simulated OS uses host DPI.
const W=390,H=827
const font='system-ui,-apple-system,BlinkMacSystemFont,"Helvetica Neue",sans-serif'
const mono='"SF Mono",Menlo,Consolas,monospace'
const stamp=new Intl.DateTimeFormat('en-US',{weekday:'long',month:'long',day:'numeric'})
const clock=new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',hour12:true})
const time=t=>clock.format(t).replace(/\s*[AP]M$/i,'')
const align=['left','center','right']
const board=(alpha=false)=>{
 const el=document.createElement('canvas')
 el.width=W;el.height=H
 return el.getContext('2d',{alpha})
}
function clip(c,x,y,w,h,r){
 c.beginPath()
 c.roundRect(x,y,w,h,r)
}
function cover(c,image,x,y,w,h,r){
 if(!image?.width||!image.height)return
 const a=Math.max(w/image.width,h/image.height)
 const sw=w/a,sh=h/a
 c.save()
 clip(c,x,y,w,h,r);c.clip()
 c.drawImage(image,(image.width-sw)*.5,(image.height-sh)*.5,sw,sh,x,y,w,h)
 c.restore()
}
function letter(c,message,x,y,sz,weight,color,anchor=1,width=0,family=font){
 if(message==null||message==='')return
 c.font=`${weight} ${sz}px ${family}`
 c.fillStyle=color
 c.textAlign=align[anchor]
 c.textBaseline='middle'
 if(width)c.fillText(message,x,y,width)
 else c.fillText(message,x,y)
}
function drawClock(c,x,y,now){
 for(const [angle,r,l,color] of [[(now.getHours()+now.getMinutes()/60)/12,12.5,2.3,'#101011'],[now.getMinutes()/60,19,1.9,'#101011']]){
   c.beginPath();c.moveTo(x,y);c.lineWidth=l;c.lineCap='round'
   c.lineTo(x+Math.sin(angle*2*Math.PI)*r,y-Math.cos(angle*2*Math.PI)*r)
   c.strokeStyle=color;c.stroke()
 }
 c.beginPath();c.arc(x,y,1.9,0,7);c.fillStyle='#ff8234';c.fill()
}
export function glassPainter({paint,request,app,monitor,scanner,posters,fields,lock,home}){
 const page=board(),previous=board(),scene=board(),shade=board(),safari=board()
 const images=new Map(),paths=new Map()
 let photograph,notification='',timer,painting=false,hasPage=false,lastApp=''
 function load(path){
   if(!images.has(path)){
     const image=new Image()
     image.decoding='async'
     image.onload=()=>{revision++;request()}
     image.src=path
     images.set(path,image)
   }
   const image=images.get(path)
   return image.complete&&image.naturalWidth?image:null
 }
 function source(name,index){
   if(name==='scanner')return scanner()
   if(name==='monitor')return monitor()
   if(name==='icon')return load('./icon.png')
   if(name==='capture'||name==='poster'&&index===6)return photograph
   const n=name==='poster'?index:name==='ferry'?5:+name.slice(5)
   const poster=posters[n]
   return poster?load('./'+poster.src):null
 }
 function tint(c,color){c.fillStyle=color;c.fillRect(0,0,W,H)}
 function diffuse(c,image,blur,w=W,h=H){
   c.save()
   c.filter=`blur(${blur}px)`
   c.drawImage(image,-blur,-blur,w+blur*2,h+blur*2)
   c.restore()
 }
 function live(c,web,launched){
   const bitmap=app()
   const y=web?53:50,h=web?670:752
   tint(c,'#101115')
   if(web&&launched){c.drawImage(safari.canvas,0,0);return}
   if(bitmap?.width&&bitmap.height){
     c.drawImage(bitmap,0,y,W,h)
     const key=web?'browser':'standalone'
     if(web&&!launched)safari.drawImage(c.canvas,0,0)
     lastApp=key
   }else{
     cover(c,load('./icon.png'),158,346,74,74,17)
     letter(c,'Opening SudoLoco…',195,460,16,560,'#ceced2')
   }
 }
 function background(p,show){
   const base=p.base,c=page
   tint(c,'#101115')
   const slide=base.startsWith('site-')||base==='app-soft'
   if(slide){
     const web=base.startsWith('site-')
     if(web&&lastApp==='browser'&&hasPage)c.drawImage(safari.canvas,0,0)
     else live(c,web,show(11))
     if(base!=='site-dim'){
       shade.drawImage(c.canvas,0,0)
       diffuse(c,shade.canvas,base==='site-frost'?14:8)
     }
     tint(c,base==='site-dim'?'#0006':'#0009')
   }else if(base==='browser'||base==='rune')live(c,base==='browser',show(11))
   else if(base==='paper'||base==='search'||base==='start'){
     const img=load('./art/receiver.webp')
     if(base==='paper'){
       cover(c,img,0,0,W,H,0)
       if(p.id===1)tint(c,'#13040817')
     }else{
       if(img)diffuse(c,img,31)
       if(base==='start'){
         const bg=c.createLinearGradient(0,0,W,H)
         bg.addColorStop(0,'#151e36e0');bg.addColorStop(.48,'#333049d9');bg.addColorStop(1,'#11141fef')
         tint(c,bg)
       }else tint(c,'#0a0e16af')
     }
   }else tint(c,base==='camera'?'#060607':'#101013')
   if(p.glaze){
     shade.save()
     shade.fillStyle='#36343d';shade.fillRect(0,0,W,H)
     diffuse(shade,c.canvas,10)
     shade.restore()
   }
 }
 function marks(c,p,t,v,show,text,forFocus,controls){
   const now=new Date(),idx=v(8),title=posters[idx]?.title
   const address=text(1),name=text(0)
   const values={
     '@clock':time(now),'@date':stamp.format(now),'@address':address,
     '@name':name,'@quoted':name?'“'+name+'”':'','@query':address?'“'+address+'”':'sudolo.co',
     '@printTitle':idx===6?'Laptop':title,
     '@printNumber':idx===6?'Rain Room · Latest photo':`${idx+1} of ${posters.length}  ·  Rain Room`,
     ...fields(v(9))
   }
   let scroll=0
   c.save()
   for(const m of p.marks){
     if(!show(m.show))continue
     const [x,y,w,h,r,s]=m.a,ink=m.ink
     switch(m.kind){
       case 'fill':case 'glass':case 'gradient':case 'edge':{
         clip(c,x,y,w,h,r)
         if(m.kind==='edge'){c.strokeStyle=ink;c.lineWidth=s;c.stroke();break}
         if(m.kind==='gradient'){
           const g=c.createLinearGradient(x,y,x,y+h)
           g.addColorStop(0,ink);g.addColorStop(1,m.text)
           c.fillStyle=g
         }else{
           if(m.kind==='glass'){
             c.save();c.clip()
             c.globalAlpha*=.58;c.drawImage(shade.canvas,0,scroll)
             c.restore()
           }
           c.fillStyle=ink
         }
         c.fill()
         break
       }
       case 'path':{
         let path=paths.get(m.text)
         if(!path){path=new Path2D(m.text);paths.set(m.text,path)}
         c.save();c.translate(x,y);c.scale(w/24,w/24)
         if(h>0){c.strokeStyle=ink;c.lineWidth=h;c.lineCap='round';c.lineJoin='round';c.stroke(path)}
         else{c.fillStyle=ink;c.fill(path)}
         c.restore()
         break
       }
       case 'image':cover(c,source(m.text,idx),x,y,w,h,r);break
       case 'oval':
         c.fillStyle=ink;c.beginPath();c.ellipse(x,y,w,h,r,0,Math.PI*2);c.fill();break
       case 'clock':drawClock(c,x,y,now);break
       case 'dial':
         c.save();c.letterSpacing='-3px'
         letter(c,values['@clock'],x,y,w,540,ink,1,314)
         c.restore()
         break
       case 'key':case 'text':case 'mono':{
         const msg=m.kind==='key'&&show(16)?m.text.toUpperCase():values[m.text]??m.text
         letter(c,msg,x,y,w,h,ink,r,s,m.kind==='mono'?mono:font)
         if(show(9)&&(m.text==='@name'||m.text==='@address'&&!show(15))){
           c.fillStyle='#408ffb'
           c.fillRect(x+Math.min(s,c.measureText(msg).width)+1,y-w*.66,1.7,w*1.32)
         }
         break
       }
       case 'shadow':c.shadowBlur=x;c.shadowOffsetY=y;c.shadowColor=ink;break
       case 'scroll':
         c.save();c.beginPath();c.rect(x,y,w,h);c.clip()
         scroll=v(3);c.translate(0,-scroll);break
       case 'end':scroll=0;c.restore();break
       case 'scan':
         c.fillStyle=ink;c.fillRect(x,y+t[7]*h,w,1.5);break
       case 'verify':
         c.strokeStyle=ink;c.lineWidth=3
         c.beginPath();c.arc(x,y,w*.5,-Math.PI/2,Math.PI*(2*t[7]-.5));c.stroke()
         c.fillStyle=ink
         for(const d of [-1,1]){c.beginPath();c.roundRect(x-9*d-1.4,y-11,2.8,7,1.4);c.fill()}
         c.beginPath();c.arc(x,y,13,.61,2.53);c.stroke()
         break
       case 'tap':{
         if(!r)break
         // More than one row can lead to the same destination. Only the
         // rectangle that actually received this contact depresses.
         if(v(5)===r&&t[5]&&h>0&&v(14)>=x&&v(14)<x+w&&v(15)+scroll>=y&&v(15)+scroll<y+h){
           clip(c,x,y,w,h,Math.min(15,h/2));c.fillStyle='#ffffff24';c.fill()
         }
         if(forFocus===m&&controls){
           outline(c,x,y,w,h)
         }
         break
       }
     }
   }
   c.restore()
 }
 // Highlight the original control after a pause without intercepting a tap.
 // All positions come from the same hit marks as pointer and key navigation.
 function guide(p,show,v,id,opacity,text){
   if(!id||!opacity)return
   const mark=p.marks.find(m=>m.kind==='tap'&&m.a[4]===id&&show(m.show))
   if(!mark)return
   const [x,y0,w,h]=mark.a
   const y=y0-(mark.offset?v(3):0)
   if(y<0||y+h>H)return
   const c=page
   c.save()
   c.globalAlpha=opacity
   const radius=h>=50?Math.min(21,h/2):12
   clip(c,x+2.5,y+2.5,w-5,h-5,radius)
   c.shadowColor='#ffce69b0';c.shadowBlur=10
   c.strokeStyle='#ffdc90'
   c.lineWidth=1.7
   c.stroke()
   if(id===3||id===4||id===10||id===12){
     const title=id===4?'Open '+text(0):p.cue
     c.font=`550 14.5px ${font}`
     const width=Math.min(346,c.measureText(title).width+30)
     const mid=Math.max(16+width/2,Math.min(W-16-width/2,x+w/2))
     const baseline=y-31
     c.shadowColor='#0004';c.shadowBlur=12;c.shadowOffsetY=3
     clip(c,mid-width/2,baseline-18,width,36,16)
     c.fillStyle='#201e1af5';c.fill()
     c.shadowColor='transparent'
     c.beginPath();c.moveTo(x+w/2-7,baseline+17)
     c.lineTo(x+w/2,baseline+24);c.lineTo(x+w/2+7,baseline+17);c.fill()
     letter(c,title,mid,baseline,14.5,550,'#fff6df',1,width-26)
   }
   c.restore()
 }
 function outline(c,x,y,w,h){
   clip(c,x+1.5,y+1,w-3,Math.max(h-2,9),Math.min(16,h/2))
   c.lineWidth=4.4;c.strokeStyle='#0009';c.stroke()
   c.lineWidth=2.6;c.strokeStyle='#79c4ff';c.stroke()
 }
 // Lock and Home share one stationary illustration. Build only two
 // transparent layers on demand and reuse them through a reversal. Loading
 // a late image invalidates the pair. Neither layer contains an app frame.
 let lockLayer,homeLayer,unlockKey='',revision=0
 function unveil(t,v,show,text){
   const key=[revision,Math.floor(Date.now()/60000),show(1),show(5)].join(':')
   if(key!==unlockKey){
     lockLayer??=board(true);homeLayer??=board(true)
     for(const [c,p] of [[lockLayer,lock],[homeLayer,home]]){
       c.clearRect(0,0,W,H)
       background(p,show)
       marks(c,p,t,v,show,text,null,false)
     }
     unlockKey=key
   }
   tint(scene,'#101115')
   cover(scene,load('./art/receiver.webp'),0,0,W,H,0)
   scene.save()
   scene.globalAlpha=t[9]
   tint(scene,'#13040817')
   scene.globalAlpha=t[11]
   if(t[11]>0)scene.drawImage(lockLayer.canvas,0,t[10])
   scene.globalAlpha=t[13]
   scene.translate(W/2,H/2)
   scene.scale(t[12],t[12])
   if(t[13]>0)scene.drawImage(homeLayer.canvas,-W/2,-H/2)
   scene.restore()
 }
 function draw(p,t,v,show,text,focus,controls,id,opacity,ring,pressed){
   if(painting)return
   painting=true
   try{
     if(t[9]>=0){
       unveil(t,v,show,text)
       paint(scene.canvas)
       hasPage=true
       return
     }
     background(p,show)
     marks(page,p,t,v,show,text,focus,controls)
     if((ring||pressed&&t[5])&&(p.base==='rune'||p.base==='browser')){
       const web=p.base==='browser',top=web?53:50,area=web?670:752
       if(ring){
         const [x,y,w,h]=ring
         page.save();outline(page,x*W,top+y*area,Math.max(w*W,12),Math.max(h*area,16));page.restore()
       }else{
         const [x,y,w,h]=pressed
         page.save()
         page.beginPath();page.rect(0,top,W,area);page.clip()
         clip(page,x*W,top+y*area,w*W,h*area,Math.min(15,h*area*.5))
         page.fillStyle='#ffffff24';page.fill()
         page.restore()
       }
     }
     guide(p,show,v,id,opacity,text)
     if(hasPage&&t[8])scene.drawImage(previous.canvas,0,0)
     else tint(scene,'#101115')
     scene.save()
     scene.globalAlpha=t[0]
     scene.translate(t[2],t[3]+t[4]);scene.scale(t[1],t[1]);scene.translate(-t[2],-t[3])
     scene.drawImage(page.canvas,0,0)
     scene.restore()
     if(notification){
       clip(scene,29,55,332,53,26)
       scene.fillStyle='#16161af2';scene.fill()
       letter(scene,notification,195,82,15,590,'#fff',1,297)
     }
     paint(scene.canvas)
     hasPage=true
   }finally{painting=false}
 }
 return {
   draw,
   remember(){
     clearTimeout(timer);notification=''
     previous.drawImage(scene.canvas,0,0)
   },
   capture(){
     const m=monitor()
     if(!m?.width||!m.height)return false
     photograph??=document.createElement('canvas')
     // Preserve exactly the centre crop visible through the viewfinder,
     // including its aspect ratio. No browser camera or image export.
     photograph.width=390;photograph.height=470
     cover(photograph.getContext('2d'),m,0,0,390,470,0)
     return true
   },
   notice(message){
     clearTimeout(timer);notification=message
     if(message)timer=setTimeout(()=>{notification='';request()},2200)
     request()
   },
   clear(){
     clearTimeout(timer);notification='';hasPage=false;lastApp='';photograph=null;unlockKey=''
     for(const c of [page,scene,previous,safari,shade])tint(c,'#101115')
   }
 }
}
