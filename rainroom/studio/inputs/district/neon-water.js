import {T,paint,top} from './kit.js'

// Scatter thin slices of the actual signs across the wet paving. Bake once,
// then follow the corresponding sign's intensity without reading pixels back.
export function neonWater(road,sign,pulse){
 const image=sign.material.map.image
 const width=sign.scale.x
 let seed=721+Math.round(width*100)
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(const sidewalk of [false,true]){
  const m=paint(768,sidewalk?96:512,(ctx,w,h)=>{
   // A small intermediate canvas averages the tube cores into colored bands.
   const strip=document.createElement('canvas')
   strip.width=96;strip.height=24
   const src=strip.getContext('2d')
   src.drawImage(image,0,0,96,24)
   ctx.globalCompositeOperation='lighter'
   for(let row=0;row<h;row++){
    const u=row/h,fade=sidewalk?.54:Math.pow(1-u,1.35)
    const jitter=(random()-.5)*w*(.03+.18*u)
    const y=Math.max(0,Math.min(23,Math.floor(18-u*12+10*(random()-.5))))
    const span=w*(.62+.22*u)
    const x0=(w-span)/2+jitter
    ctx.globalAlpha=fade*(.12+.29*random())
    ctx.drawImage(strip,0,y,96,1,x0,row,span,1)
    for(let i=0;i<6;i++){
     const start=random()*88
     ctx.globalAlpha=fade*random()**2
     ctx.drawImage(strip,start,y,5,1,x0+span*start/96,row,span*(.016+.10*random()),1+random()*1.3)
    }
   }
  },true)
  m.blending=T.AdditiveBlending
  const reflection=top(road,sign.position.x,sidewalk?.114:.004,sidewalk?-9.48:-6.52,width*1.58,sidewalk?.94:4.9,m,
   sign.name+(sidewalk?' • wet paving':' • asphalt'))
  pulse(reflection,t=>sign.material.color.r*(.55+.06*Math.sin(12*t+width)))
 }
}
