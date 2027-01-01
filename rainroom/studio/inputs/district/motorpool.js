// One wave per light cycle. Hash the cycle and direction so seeking, replay
// and motion baking always agree, even when the viewer skips frames.
const hash=n=>{const f=Math.sin(n*72.81+21.7)*9178.127;return f-Math.floor(f)}
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const speed=3.86
export function motor(t,d,slot){
 const rank=slot%4
 const cycle=Math.floor((t+5-10*Math.floor(slot/4))/30)*3+Math.floor(slot/4)
 const seed=cycle*59+d*17
 const u=t-cycle*10
 const count=2+Math.floor(hash(seed)*3)
 const index=(rank+Math.floor(hash(seed+22)*4))%4
 if(index>=count)return null
 const n=seed+index*7
 const lag=index*(.12+.05*hash(n+1))
 const v=u-lag
 // Brake to the stop line. The second driver leaves a little more room
 // and reacts after the first. Late arrivals coast into a moving queue.
 const gap=index===0?0:index===1?3.65+hash(seed+5)*2:index===2?9.25+hash(seed+6)*2.7:14.4+hash(seed+7)*2.3
 const distance=2.78+gap
 const stop=v<3.5?v-3.925:v<4.35?-((4.35-v)**2)/1.7:v<6.3?0:v<7.15?(v-6.3)**2/1.7:v-6.725
 const through=v-6.725
 const blend=smooth((gap-4)/8)
 let s=(stop+(through-stop)*blend)*speed-distance
 // Keep a steady headway at crossings, with speed and lateral drift on the approaches.
 s+=smooth((Math.abs(s)-4)/9)*(.39*Math.sin(.93*v+n)+.29*Math.cos(.61*v+n*3))
 const x=-1.85+d*s
 if(Math.abs(x)>32)return null
 const side=Math.sign(x),inbound=d!==side
 const z=(d>0?-5.01:-7.62)+.055*Math.sin(v*.89+n)
 const yaw=d>0?0:Math.PI
 const brake=(1-blend)*smooth((v-3.28)/.33)*smooth((6.63-v)/.36)
 // Right turns peel away from the far lane without cutting across through traffic.
 if(d<0&&hash(n+(inbound?32:38))<.55){
  const lane=15*side+(inbound?-1.03:1.03),r=1.89,start=lane-side*r
  const p=(x-start)*side
  if(p>0){
   const angle=Math.min(Math.PI/2,p/r)
   return [start+side*r*Math.sin(angle),z-r*(1-Math.cos(angle))-Math.max(0,p-r*angle)*.86,
    yaw+side*angle,brake,Math.min(1,(32-Math.abs(x))*.5)]
  }
 }
 return [x,z,yaw,brake,Math.min(1,(32-Math.abs(x))*.5)]
}
