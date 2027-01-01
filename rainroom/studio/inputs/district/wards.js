import portrait from './art/nous.png'
import {observatory} from './observatory.js'
import {insignia} from './spires.js'
import {T,group,flat,cyl,ink,rod,paint,panel} from './kit.js'
import marks from './art/brand-marks.json' with {type:'json'}
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Each headquarters uses just the primary drawing from the sheet, indexed from 1.
// x, roof, z, width, light, sheet ID, sign label, aspect ratio.
const lots=[
 [-34,5.4,-14.7,4.5,'#74ecfa',1,'Prime Intellect',3.8],
 [-28,11.4,-24,4.1,'#b4abff',7,'Nous Research',318/390],
 [35,5.6,-14.7,4.15,'#61baff',15,'Meta',3],
 [28,10.8,-24,4.68,'#81d9ff',20,'Microsoft',3.08],
 [-19.5,5,-14.6,3.02,'#698aff',27,'DeepSeek',3],
 [-6.7,6.65,-21.3,3.84,'#58ecce',29,'Z.ai',1.48],
 [6.8,6.2,-19.65,4.1,'#a19fff',34,'iroh',2.1]
].map(([x,y,z,w,tint,id,name,aspect])=>({x,y,z,w,tint,id,name,aspect}))
// Lower neighbours keep the former footprints occupied without repeating a logo.
// x, roof, z, width, architecture index.
export const infill=[
 [-41.4,2.3,-15.5,2.8,3],[-38,1.5,-14.7,2.6,1],[-30,2.3,-14.8,2.64,0],[-26.7,.8,-14.6,2.5,4],
 [-43.3,6,-25.1,3.1,1],[-39.4,5.6,-23.8,3.3,2],[-35.7,3.7,-25.1,2.6,3],[-32.1,6.4,-24,3.05,0],[-23.8,6.8,-24,3,9],[-20.3,3.5,-24.8,3.1,5],
 [28.3,1.9,-14.6,2.16,1],[31,3.1,-14.65,2.7,3],[39,2.55,-15.1,2.8,5],[42,.88,-14.6,2.36,6],
 [21.15,6,-24.7,2.6,9],[23.95,3.8,-23.6,2.34,2],[32.1,5.8,-23.8,2.9,1],[35.5,4.9,-25.1,3.22,0],[39.4,6,-23.85,3.1,2],[43,5.5,-24.5,2.95,4],
 [-29.65,1.6,.4,2.86,3],[-26.6,1.2,.5,2.52,0],[-19.34,1.86,.4,2.52,6],[-16.4,.85,.7,2.76,4],
 [16.1,1.75,.5,2.9,1],[18.7,.79,.35,1.92,0],[25.65,1.5,.4,2.68,4],[29.1,2.4,.7,3.05,5]
]
const footprints=[...lots,...infill.map(([x,,z,w])=>({x,z,w}))]
export const reserved=(x,z,r)=>footprints.some(l=>Math.abs(l.x-x)<l.w/2+r+.14&&Math.abs(l.z-z)<1.46+r)
const images=lots.map(({id})=>{const img=new Image();img.src=id===7?portrait:'data:image/png;base64,'+marks[id-1].icon;return img})
export const signsReady=Promise.all(images.map(img=>img.decode()))

// Convert the primary marks to neon, retaining their original silhouettes.
function face(img,{id,tint,aspect,name}){
 if(id===7)return paint(img.width,img.height,c=>c.drawImage(img,0,0))
 const dark=id===1
 const mask=document.createElement('canvas')
 const w=mask.width=img.width,h=mask.height=img.height,c=mask.getContext('2d')
 c.drawImage(img,0,0)
 const pixels=c.getImageData(0,0,w,h),a=pixels.data
 const color=tint.slice(1).match(/../g).map(v=>parseInt(v,16))
 for(let i=0;i<a.length;i+=4){
  const hi=Math.max(a[i],a[i+1],a[i+2]),lo=Math.min(a[i],a[i+1],a[i+2])
  const value=dark?hi-29:255-lo
  a[i+3]=Math.max(0,value-10)*1.68
  for(let k=0;k<3;k++)a[i+k]=hi-lo<31?color[k]:Math.max(40,255*a[i+k]/hi)
 }
 // Etch the edge around broad strokes. Leave the fine lettering in the seal solid.
 const alpha=a.slice()
 for(let i=0;i<a.length;i+=4){
  const inner=Math.min(...[-4,4,-4*w,4*w].map(k=>alpha[i+3+k]||0))
  if(inner>130)a[i+3]*=.33
  else for(let k=0;k<3;k++)a[i+k]+=(255-a[i+k])*.34
 }
 c.putImageData(pixels,0,0)
 return paint(768,Math.round(768/aspect),(q,W,H)=>{
  const scale=Math.min((id===29?W*.62:W*.9)/w,H*.9/h)
  const dw=w*scale,dh=h*scale,cx=id===29?W*.31:W*.5
  q.shadowColor=tint
  for(const blur of [32,8,0]){
   q.shadowBlur=blur
   q.drawImage(mask,cx-dw/2,(H-dh)/2,dw,dh)
   if(id===29){
    q.textAlign='center';q.textBaseline='middle'
    q.font='bold 158px "Helvetica Neue",Arial,sans-serif'
    q.fillStyle=blur?tint:'#c5fff3';q.fillText(name,W*.762,H*.5,W*.38)
   }
  }
 },true)
}

// Combine ribs, antennae and mechanical decks per building.
function finish(root){
 const parts=[]
 for(const o of [...root.children]){
  if(!o.isMesh||o.material.map)continue
  o.updateMatrix()
  const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
  g.applyMatrix4(o.matrix);g.deleteAttribute('uv');g.deleteAttribute('normal')
  const colors=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<colors.length;i+=3)o.material.color.toArray(colors,i)
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  root.remove(o);parts.push(g)
 }
 const shell=new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({vertexColors:true}))
 shell.name='Roof and structure';root.add(shell)
 parts.forEach(g=>g.dispose())
}
export function brandWards(city,maps){
 if(new Set(lots.map(({id})=>marks[id-1].company)).size!==lots.length)throw Error('Duplicate brand landmark')
 const district=group(city,'Neon wards')
 const glow=paint(128,128,q=>{
  const grad=q.createRadialGradient(64,64,4,64,64,64)
  grad.addColorStop(0,'#ffffffab');grad.addColorStop(1,'#ffffff00')
  q.fillStyle=grad;q.fillRect(0,0,128,128)
 },true)
 lots.forEach((entry,d)=>{
  const {x,y,z,w,name,tint,id,aspect}=entry
  const lot=group(district,marks[id-1].company,x,y,z)
  lot.userData.brandId=id
  lot.rotation.y=[.78,.64,-.78,-.64,.67,.34,-.37][d]
  const h=y+12.15,depth=2.42,slate=0x34343d,rim=0x777780
  flat(lot,0,-h/2,0,w,h,depth,maps[(d*5)%9],'Glazing')
  const slab=(dy,width=w+.12,height=.12,color=ink)=>flat(lot,0,dy,0,width,height,depth+.14,color)
  slab(0);slab(.08,w,.04,rim)
  for(const side of [-1,1]){
   flat(lot,side*(w/2-.03),-h/2,1.23,.075,h,.12,ink)
   flat(lot,side*w*.32,.26,0,.48,.33,.86,slate)
   cyl(lot,side*w*.32,.44,0,.207,.05,ink)
  }
  const sw=w*(id===7?.79:.922),sh=sw/aspect,sy=-sh/2-.52
  switch(d){
   case 0: // external diagonal bracing
    for(let k=4;k<h-2;k+=2.1){
     slab(-k)
     const a=w*.48*(k%4.2<2.1?1:-1)
     rod(lot,[a,-k,1.27],[-a,-k-2.1,1.27],.067,ink)
    }
    break
   case 1:
    observatory(lot,w,sy,sh)
    break
   case 2:
    for(let k=3.6;k<h;k+=.83)slab(-k,w+.25,.09,slate)
    cyl(lot,0,.7,0,.7,1.24,maps[d%9])
    for(const dy of [.14,1.33])cyl(lot,0,dy,0,.76,.09,ink)
    break
   case 3:
    for(let k=-2;k<=2;k++)flat(lot,k*w*.208,-h/2,1.26,.065,h,.16,ink)
    flat(lot,-.51,.6,0,1.18,1.1,2.1,maps[1])
    break
   case 4:
    for(let k=0;k<4;k++)slab(.23+k*.22,w-.34*k,.17,slate)
    for(let k=4;k<h;k+=2)slab(-k)
    break
   case 5:
    for(let k=0;k<4;k++)slab(-k*3.2,w+.28,.21,slate)
    break
   case 6:
    for(let k=0;k<2;k++)flat(lot,(k-.5)*w*.44,.78,0,.48,1.45,1.66,maps[2])
    for(let side of [-1,1])flat(lot,side*w*.4,-h/2,1.26,.13,h,.13,slate)
  }
  // Recessed strips carry the colour of each marquee into its architecture.
  const trim=new T.Color(tint).multiplyScalar(.56)
  if(d===0||d===3||d===6){
   const side=d%2?1:-1
   flat(lot,side*(w/2-.08),-2.55,1.34,.024,5.1,.026,trim)
   flat(lot,side*(w/2-.16),-1.35,1.34,.018,2.7,.024,trim)
  }else{
   flat(lot,0,.018,1.29,w*.94,.038,.034,trim)
   if(d===4||d===5)flat(lot,0,-3.19,1.36,w*.95,.023,.03,trim)
  }
  const mast=1.3+(id%4)*.42
  flat(lot,.14,mast/2,-.35,.039,mast,.039,ink)
  flat(lot,.14,mast,-.35,.072,.087,.072,0xff747c)
  // Projecting housings, mounting rails, and a sliver of reflected light below.
  for(const side of [-1,1]){
   flat(lot,side*sw*.42,sy,1.32,.075,sh+.4,.2,ink)
   flat(lot,0,sy+side*(sh/2+.035),1.4,sw+.13,.05,.135,slate)
  }
  insignia(lot,d,sw*.88,sy-sh/2-.13,tint)
  flat(lot,0,sy-sh/2-.058,1.445,sw*.89,.019,.03,trim)
  finish(lot)
  const sign=panel(lot,0,sy,1.46,sw,sh,face(images[d],entry),'Neon • '+name+' '+id)
  const m=glow.clone();m.color.set(tint);m.opacity=id===7?.076:.19;m.blending=T.AdditiveBlending
  panel(lot,0,sy,1.49,sw*1.66,sh*1.77,m,'Corona '+id)
  sign.userData.tube=id
 })
}
