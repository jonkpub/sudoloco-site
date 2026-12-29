import {flat,ink,panel,paint} from './kit.js'

// Open approaches at both ends of the avenue and under the viaducts.
// Keep vehicle recycling out of sight behind the unlit length of the bore.
export function tunnels(base){
 for(const side of [-1,1])for(const main of [true,false]){
  const w=main?5.4:4.2,h=main?2.24:1.96
  const part=(u,y,v,a,b,d,color=ink)=>main?
   flat(base,side*(29.74+v),y,-6.3+u,d,b,a,color):
   flat(base,side*15+u,y,-18.93-v,a,b,d,color)
  part(0,h+.24,1.77,w+.39,.48,3.85,0x282835)
  part(0,h+.03,0,w+.36,.1,.47)
  part(0,h+.48,0,w+.42,.1,.35,0x77737d)
  part(0,h/2,3.6,w,h,.05,0x06060c)
  for(const s of [-1,1]){
   part(s*w/2,h/2,1.55,.22,h,3.8,0x181821)
   part(s*w/2,h/2,-.32,.26,h,.12,0x42424c)
   for(let j=0;j<5;j++)part(s*w/2,.16+j*.27,-.396,.21,.09,.02,j%2?ink:0xe4aa49)
   for(let j=0;j<4;j++)part(s*w*.24,h-.04,j*.66,.54,.04,.095,j>1?0x985425:0xffd083)
  }
  const lamp=paint(512,64,(c,W,H)=>{
   c.fillStyle='#10141c';c.fillRect(0,0,W,H);c.textAlign='center';c.font='bold 42px sans-serif'
   c.fillStyle='#ffd189';c.fillText(main?(side<0?'西口  WEST   03':'東口  EAST   07'):(side<0?'羽田   11':'湾岸   09'),256,48)
  })
  const sign=panel(base,main?29.45*side:15*side,h+.25,main?-6.3:-18.69,w*.67,.33,lamp,'Underpass')
  if(main)sign.rotation.y=-side*Math.PI/2
 }
}
