// A right-start swipe may cross to the left index. Include the instant the
// selector changes sides and the return from the opposite edge. Use a spatial
// hash to check both actual skin buffers at each rendered step.
import assert from 'node:assert/strict'
import {hands,glass} from './hands.mjs'
const r=await hands({binary:process.env.SKIN_WASM})
const {palm,left,touch,step,dst,held}=r
const position=i=>glass(r,i)
const N=64,S=5.4
const cells=new Int32Array(N*N*N)
const visited=new Int32Array(palm.n),link=new Int32Array(palm.n)
const cell=(x,y,z)=>(x&63)+64*(y&63)+4096*(z&63)
const grid=1000/S
let all=0
function compare(){
  let changed=0,min=1,ik=-1,jk=-1
  const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
  for(let j=0,k=palm.start;j<palm.n;j++,k+=3){
    const x=Math.floor(dst[k]*grid),y=Math.floor(dst[k+1]*grid),z=Math.floor(dst[k+2]*grid)
    if(x<bounds[0])bounds[0]=x;if(y<bounds[1])bounds[1]=y;if(z<bounds[2])bounds[2]=z
    if(x>bounds[3])bounds[3]=x;if(y>bounds[4])bounds[4]=y;if(z>bounds[5])bounds[5]=z
    const c=cell(x,y,z)
    if(!cells[c])visited[changed++]=c
    link[j]=cells[c];cells[c]=j+1
  }
  for(let i=left.start;i<left.start+3*left.n;i+=3){
    const xx=dst[i],yy=dst[i+1],zz=dst[i+2]
    const x=Math.floor(xx*grid),y=Math.floor(yy*grid),z=Math.floor(zz*grid)
    if(x<bounds[0]-1||x>bounds[3]+1||y<bounds[1]-1||y>bounds[4]+1||z<bounds[2]-1||z>bounds[5]+1)continue
    for(let a=x-1;a<=x+1;a++)for(let b=y-1;b<=y+1;b++)for(let c=z-1;c<=z+1;c++){
      for(let j=cells[cell(a,b,c)]-1;j>=0;j=link[j]-1){
        const k=palm.start+3*j
        const dx=dst[k]-xx,dy=dst[k+1]-yy,dz=dst[k+2]-zz
        const d2=dx*dx+dy*dy+dz*dz
        if(d2<min){min=d2;ik=i;jk=k}
      }
    }
  }
  for(let j=0;j<changed;j++)cells[visited[j]]=0
  all++
  const d=1570*Math.sqrt(min)
  if(d>=10)return [d]
  return [d,position(ik).map(n=>+n.toFixed(1)),position(jk).map(n=>+n.toFixed(1))]
}
const trials=[]
for(const v of [0,.14,.22,.27,.32,.36,.4,.5,.62,.78,.92,1]){
  trials.push(['across',v,[[1,.15,v,.42],[2,1,v,.4],[3,1,v,.5]]])
  trials.push(['return',v,[[1,.88,v,.21],[2,.15,v,.24],[2,1,v,.34],[3,1,v,.48]]])
}
for(const v of [.15,.36,.52,.85]){
 trials.push(['back-to-back',v,[[1,.49,v,.37],[3,.49,v,.01],[1,.5,v,.2],[3,.5,v,.5]]])
 trials.push(['reverse',v,[[1,.5,v,.19],[3,.5,v,.01],[1,.49,v,.38],[3,.49,v,.5]]])
}
for(const end of [0,.24,.47,.54,.99]){
 trials.push(['diagonal',end,[[1,.93,.98,.10],[2,.02,end,.22],[2,.98,.02,.18],[3,.98,.02,.60]]])
 trials.push(['partial',end,[[1,.14,end,.19],[4,.14,end,.02],[1,.5,.94,.16],[4,.50,.94,.60]]])
 trials.push(['alternate',end,[[1,.94,.05,.09],[3,.94,.05,.08],[1,.07,end,.08],[3,.07,end,.10],[1,.55,.94,.09],[3,.55,.94,.65]]])
}
const rate=Number(process.env.RATE||30)
const prev=dst.slice()
let closest=Infinity,clue,fast=0,sprint
for(const [name,v,steps] of trials){
 let u0=0,v0=0,low=[1e4],n=0
 for(const [kind,u,y,seconds] of steps){
    const frames=Math.ceil(seconds*rate)
    for(let i=1;i<=frames;i++){
      if(kind===2)assert(touch(2,u0+(u-u0)*i/frames,v0+(y-v0)*i/frames))
      else if(i===1)assert(touch(kind,u,y))
      const dirty=step(seconds/frames)
      if(!dirty)continue
      const result=compare()
      n++
      if(result[0]<low[0])low=[result[0],kind,i,...result.slice(1)]
      for(const p of [palm,left]){
        let max=0
        for(let k=p.start;k<p.start+3*p.n;k+=3){
          const x=prev[k]-dst[k],y=prev[k+1]-dst[k+1],z=prev[k+2]-dst[k+2]
          max=Math.max(max,x*x+y*y+z*z)
        }
        const speed=Math.sqrt(max)*1.57*frames/seconds
        if(speed>fast){fast=speed;sprint=[name,v,kind,i,p.side]}
      }
      prev.set(dst)
    }
    u0=u;v0=y
 }
 if(low[0]<closest){closest=low[0];clue=[name,v,...low.slice(1)]}
 assert.equal(step(),0)
 assert.equal(dst.findIndex((x,i)=>x!==held[i]),-1,'a swipe must finish in the supported grip')
}
console.log({frames:all,trials:trials.length,rate,closest,clue,fast,sprint})
assert(closest>1.4,'both hands must stay separate')
assert(fast<4.2,'retargeting should preserve continuous motion')
