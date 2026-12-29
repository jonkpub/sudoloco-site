import {west} from './west-neon.js'
import {center} from './center-neon.js'
import {east} from './east-neon.js'
import {T,rod,flat,paint,panel,ink} from './kit.js'
import {neonWater} from './neon-water.js'
import products from './art/product-marks.json' with {type:'json'}

// The three illustrated tube signs have their own paths in tokyo / psychoscript.
const drawn = new Set([9,14,20])
const marks = new Map()
export const arcadeReady=Promise.all(products.filter(p=>!drawn.has(p.id)).map(async p=>{
 const image=new Image()
 image.src=p.src
 await image.decode()
 marks.set(p.id,{...p,image})
}))

function enamel({image},aspect,id){
 const width=Math.round(Math.min(1152,1440*aspect))
 return paint(width,Math.round(width/aspect),(c,w,h)=>{
  c.scale(w/1000,w/1000)
  c.lineJoin=c.lineCap='round'
  const artist=[1,2,6,17,18,19].includes(id)?west:[4,7,8,15].includes(id)?center:east
  artist(id,c,1000,1000/aspect,image)
 },true)
}

export function arcade(road,pulse,halo){
 const cord=new T.MeshBasicMaterial({color:0x0a090f})
 const heights=road.userData.shopHeights
 function hang(id,x,y,w,h,roof=false){
  const p=marks.get(id)
  if(!p)throw Error('Missing product '+id)
  const z=roof?-9.94:-9.77+.04*(id%3)
  const tilt=({1:-.143,2:.046,4:.067,8:-.052,10:-.12,11:.082,12:-.15,16:.11,13:.16,5:-.08,18:-.105,3:.08,17:.061,7:-.047,19:-.025})[id]||0
  if(roof){
   const base=heights[Math.floor(x/6)*6+3]
   for(const s of [-1,1])flat(road,x+s*w*.36,(y+base)/2,z-.14,.048,y-base,.08,ink)
   for(const s of [-1,1]){
    rod(road,[x+s*w*.36,base,z-.17],[x-s*w*.36,y+.25*h,z-.17],.016,ink)
    flat(road,x,y+s*h*.23,z-.12,w*.85,.04,.05,ink).rotation.z=tilt
   }
  }else{
   for(const s of [-1,1])flat(road,x,y+s*h*.31,z-.21,w*.76,.044,.35,ink)
  }
  // Slack braided power lead on the broken side of each projecting frame.
  const cable=new T.CatmullRomCurve3([[x-.34*w,y,z-.13],[x-.18*w,y-.48*h,z-.08],[x+.26*w,y-.39*h,z-.1]].map(a=>new T.Vector3(...a)))
  road.add(new T.Mesh(new T.TubeGeometry(cable,12,.012,4),cord))
  const face=panel(road,x,y,z,w,h,enamel(p,w/h,id),'Arcade '+id+' · '+p.name)
  face.rotation.z=tilt
  face.renderOrder=4
  const aura=panel(road,x,y,z+.013,w+.96,h+.7,halo(p.color),'Spill '+id)
  aura.material.opacity=.23; aura.renderOrder=5
  const current=t=>{
   const brownout=(t+id*1.91)%9.63
   if((id===18||id===3||id===8)&&brownout<.39)return Math.sin(62*brownout)>.3?.87:.055
   return .97+.065*Math.sin(t*2.3+id)-.19*Math.max(0,Math.cos(t*1.92+id))**180
  }
  pulse(face,current);pulse(aura,current)
  if(!roof&&w>2)neonWater(road,face,pulse)
 }
 // Adjacent marquees share a steel frame above the parapet.
 function crown(x,ids,span,h){
  let left=x===9?7.16:x-2.9
  ids.forEach((id,i)=>{
   const w=span[i]
   hang(id,left+w/2,heights[x]+h/2+([1,4,13].includes(id)?.63:.18),w,h,true)
   left+=w+.12
  })
 }
 crown(-3,[2,1],[3.26,2.4],1.21)
 crown(3,[4,8],[3.03,2.6],1.06)
 crown(9,[5,13],[1.94,2.73],1.18)
 hang(19,-3.58,2.43,4.56,.75)
 hang(18,-.56,3.14,.94,2.21)
 hang(6,-4.48,4.35,2.61,.73)
 hang(17,-2.12,4.35,1.91,.73)
 hang(15,1.61,2.16,2.63,.58)
 hang(7,4.36,2.16,2.65,.58)
 hang(3,11.47,3.33,.95,2.57)
 hang(10,8.14,2.64,1.83,.79)
 hang(16,9.98,2.64,1.84,.85)
 hang(11,8.14,3.76,1.83,.87)
 hang(12,9.98,3.76,1.84,.95)
}
