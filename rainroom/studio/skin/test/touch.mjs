// Real, released hand geometry over the full reading pose, including the
// nail, wrist and sleeves. Distances are world mm except for the pad fit,
// which is in the original pattern (1 pattern mm = 1.57 world mm).
import assert from 'node:assert/strict'
import {hands,distance,glass} from './hands.mjs'
const rig=await hands({binary:process.env.SKIN_WASM})
const {dst,desk,held,palm,left,moving,part,mat,touch,step,arms,watch,mount,prefs}=rig
const full=process.env.DENSE==='1'
const motions=full?18:10
const points=full?
 Array.from({length:9},(_,i)=>.5+i/16).flatMap(x=>[0,.035,.15,.26,.42,.54,.69,.8,.89,.96,1].map(y=>[x,y])):
 [[.5,0],[.5,1],[1,0],[1,1],[.98,.47],[.63,.89],[.74,.13],[.8,.45],[.54,.68]]
const other=[[.04,.07],[.04,.47],[.47,.05],[.49,.5],[.43,.91],[.02,.98],[.02,.66]]
const tri=palm.faces,words=palm.grid
const isWeb=new Uint8Array(palm.n)
for(let k=1;k<words.length;k+=1+(words[k]>>16&255))isWeb[words[k]&65535]=1
const faces=[],edges=[],pairs=new Map()
for(let k=0;k<tri.length;k+=3){
 const a=tri[k],b=tri[k+1],c=tri[k+2]
 if(!isWeb[a]&&!isWeb[b]&&!isWeb[c])continue
 const u=faces.length
 faces.push(3*a+palm.start,3*b+palm.start,3*c+palm.start)
 for(const [i,j] of [[a,b],[b,c],[c,a]]){
    const rev=j*palm.n+i
    if(pairs.has(rev)){edges.push(u,pairs.get(rev));pairs.delete(rev)}
    else pairs.set(i*palm.n+j,u)
 }
}
const normals=new Float64Array(faces.length)
function folds(){
 let low=1,which=0,bad=0
 for(let i=0;i<faces.length;i+=3){
   const a=faces[i],b=faces[i+1],c=faces[i+2]
   const ux=dst[b]-dst[a],uy=dst[b+1]-dst[a+1],uz=dst[b+2]-dst[a+2]
   const vx=dst[c]-dst[a],vy=dst[c+1]-dst[a+1],vz=dst[c+2]-dst[a+2]
   const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
   const d=1/Math.sqrt(x*x+y*y+z*z)
   normals[i]=x*d;normals[i+1]=y*d;normals[i+2]=z*d
 }
 for(let i=0;i<edges.length;i+=2){
   const a=edges[i],b=edges[i+1]
   const dot=normals[a]*normals[b]+normals[a+1]*normals[b+1]+normals[a+2]*normals[b+2]
   if(!Number.isFinite(dot))throw Error("Degenerate thumb face")
   if(dot<0)bad++
   if(dot<low){low=dot;which=faces[a]}
 }
 return [low,bad,which]
}
const testParts=moving.filter(p=>!/^(Creases|Drape)/.test(p.name))
const tip=new Uint8Array(palm.n)
for(let i=0;i<palm.n;i++){
 const x=-palm.rest[3*i]*1000,y=-palm.rest[3*i+1]*1000,z=palm.rest[3*i+2]*1000
 const q=.64*(44-x)+.768*(y-400),r=.768*(x-44)+.64*(y-400),a=z-802+.204*q
 if(q>34&&r<22&&a<18)tip[i]=1
}
const last=held.slice()
// Track the supporting pads in the frame of the phone. A full-height swipe
// used to drag them over 60 pattern mm across the edge of the laptop.
const pads=[]
for(let k=palm.start;k<palm.start+3*palm.n;k+=3){
 const [x,y,z]=glass(rig,k)
 if(x< -45)pads.push([k,x,y,z])
}
assert(pads.length>0)
const stats={case:1e3,eye:1e3,desk:1e3,laptop:1e3,speed:0,gap:0,touch:0,watchMin:1e3,watchMax:-1e3,ink:0,fold:1,slide:0}
const where={}
let frames=0,vertices=0
function check(key,x,label,max=false){
 assert(Number.isFinite(x),key)
 if(max?x>stats[key]:x<stats[key]){stats[key]=x;where[key]=label}
}
function stroke(){
 const {pins,attr}=palm.hatch,weights=new Float32Array(pins.buffer,pins.byteOffset,pins.length)
 const out=attr.array,n=palm.normals.array,src=palm.position.array
 let peak=0
 for(let i=0;i<out.length;i++){
   const j=Math.floor(i/3)*6
   let sum=0
   for(let u=0;u<3;u++){
     const k=pins[j+u]*3+i%3
     sum+=weights[j+u+3]*(src[k]+n[k]*.000165)
   }
   peak=Math.max(peak,Math.abs(out[i]-sum))
 }
 return peak*1570
}
function inspect(dt,label,endpoint){
 frames++
 const [A,B,C,,D,E,F,,Q,R,T,,cx,cy,cz]=mat,s=.365*.00157,t=.00157/.365
 const inv=watch.matrix.clone().invert().elements
 let gap=1e3,eye=1e3,floor=1e3,mac=1e3,vel=0,support=1e3
 let high=-Infinity,mass=0,xx=0,yy=0,lowest=1e3
 for(const p of testParts){
   const right=p===palm,other=p===left
   vertices+=p.n
   for(let j=0,k=p.start;j<3*p.n;j+=3,k+=3){
     const a=dst[k],b=dst[k+1],c=dst[k+2]
     const X=-1.57*a,Y=1.57*c-1.18,Z=1.57*b+2.51
     const x=(A*(X-cx)+B*(Y-cy)+C*(Z-cz))/s
     const y=-(Q*(X-cx)+R*(Y-cy)+T*(Z-cz))/s
     const z=(D*(X-cx)+E*(Y-cy)+F*(Z-cz))/s
     if(x> -67&&x<67&&y> -112&&y<112&&z<38&&z> -9){
       const d=distance(x*t,y*t,z*t)
       gap=Math.min(gap,d)
       if(right&&x< -30)support=Math.min(support,d)
     }
     vel=Math.max(vel,(a-last[k])**2+(b-last[k+1])**2+(c-last[k+2])**2)
     eye=Math.min(eye,(X-.162982)**2+(Y-.549704)**2+(Z-2.332068)**2)
     floor=Math.min(floor,Math.max(Y,Z-2.045))
     mac=Math.min(mac,Math.max(Y-.026,Z-1.98))
     if(other&&p.rest[j+1]>-.407){
       const u=inv[0]*a+inv[4]*b+inv[8]*c+inv[12],w=inv[2]*a+inv[6]*b+inv[10]*c+inv[14]
       if(Math.abs(u)<.015&&Math.abs(w)<.021)high=Math.max(high,inv[1]*a+inv[5]*b+inv[9]*c+inv[13])
     }
     if(endpoint){
       const isTip=endpoint[0]>=.5?right&&tip[j/3]&&z<21:other&&z<20.86&&x> -60&&x<58&&desk[k]<.055&&desk[k+1]<-.487
       if(isTip){xx+=x;yy+=y;mass++;lowest=Math.min(lowest,z)}
     }
   }
 }
 if(endpoint){
   if(endpoint[0]>=.5){
     let slide=0
     for(const [k,x,y,z] of pads){
       const [u,v,w]=glass(rig,k)
       assert(Math.abs(u-x)<.001&&Math.abs(w-z)<.001,'support left its rail at '+label)
       slide=Math.max(slide,Math.abs(v-y))
     }
     check('slide',slide,label,true)
   }
   assert(mass>0,'missing pad at '+label)
   const error=Math.hypot(xx/mass-(endpoint[0]-.5)*88.81,yy/mass-(.5-endpoint[1])*188.31)
   const {optics}=rig
   assert.equal(optics.length,26)
   assert.equal(optics[15],1)
   const side=endpoint[0]>=.5?0:1,k=16+4*side
   assert.equal(optics[24+side],1)
   assert.equal(optics[25-side],0)
   assert(Math.hypot(xx/mass-optics[k],yy/mass+optics[k+1])<.5,'contact print missed the pad')
   const v=side?left.start:palm.start
   const projected=[0,1,2].map(j=>optics[j]*dst[v]+optics[j+4]*dst[v+1]+optics[j+8]*dst[v+2]+optics[j+12])
   const [gx,gy,gz]=glass(rig,v)
   assert(Math.hypot(projected[0]-gx,projected[1]+gy,projected[2]-gz+.0873*.365/.00157)<.001,'hand illumination left the glass')
   check('touch',error,label,true)
   assert(lowest<20.5,'hovering above glass at '+label)
 }
 check('watchMin',20.57-1000*high,label)
 check('watchMax',20.57-1000*high,label,true)
 check('case',gap,label)
 check('gap',support,label,true)
 check('desk',floor*1000,label)
 check('laptop',mac*1000,label)
 check('eye',Math.sqrt(eye)*1000,label)
 check('speed',Math.sqrt(vel)*1.57/dt,label,true)
 check('ink',stroke(),label,true)
 check('fold',folds()[0],label)
 last.set(dst)
}
function same(a,b,label){
 const i=a.findIndex((x,j)=>x!==b[j])
 assert.equal(i,-1,`${label}: first different vertex ${i}`)
}
function settle(){
 let count=0
 while(step(1/30))assert(++count<40)
 same(dst,held,'release must restore both hands')
 assert(rig.optics.subarray(16).every(v=>v===0),'contact print survived release')
 assert.equal(step(.05),0)
 last.set(dst)
}
for(const [u,v] of [...points,...other]){
 const right=u>=.5,dirty=right?20:10
 const n=right?motions:Math.ceil(motions*1.95)
 const dt=(right ? .18 : .348)/n
 assert(touch(1,u,v))
 for(let i=1;i<=n;i++){
   assert.equal(step(dt),dirty,'one hand at a time')
   inspect(dt,[u,v,i],i===n?[u,v]:null)
 }
 const version=[palm.position.version,left.position.version,palm.hatch.attr.version]
 for(let i=0;i<6;i++)assert.equal(step(),0)
 assert.deepEqual([palm.position.version,left.position.version,palm.hatch.attr.version],version)
 assert(touch(3,u,v))
 for(let i=0;step(1/30);i++){
   assert(i<18)
   inspect(1/30,[u,v,'release',i])
 }
 settle()
}
console.log('Frames',frames,'surface samples',vertices,'targets',points.length+other.length)
console.table(Object.entries(stats).map(([field,x])=>({field,value:+x.toFixed(6),at:where[field]?.join(',')})))
assert(stats.case>0&&stats.gap<1.1)
assert(stats.eye>200&&stats.desk>0&&stats.laptop>0)
assert(stats.speed<4&&stats.touch<.5)
assert(stats.slide>0&&stats.slide<23)
assert(stats.fold>0&&stats.ink<.001)
assert(stats.watchMin>0&&stats.watchMax<1)
assert(mount.equals(watch.matrix))
for(const u of [.24,.82]){
 for(const time of [.008,.09,.17,.28,.42]){
   assert(touch(1,u,.64))
   for(let t=0;t<time;t+=1/60)step()
   assert(touch(4))
   assert(!touch(3,u,.64))
   settle()
 }
 assert(touch(1,u,.9))
 step(.04)
 prefs.matches=true
 step()
 assert(!touch(1,u,.9))
 same(dst,held,'reduced motion')
 assert.equal(step(),0)
 prefs.matches=false
 assert(touch(1,u,.55))
 step(.048)
 assert(touch(4))
 for(let i=19;i>=0;i--)step(.03,i/20)
 same(dst,desk,'put down')
 assert(!touch(1,u,.4))
 assert(!palm.hatch.line.visible&&palm.line.line.visible&&part('Creases.R').mesh.visible)
 assert.equal(step(.03,0),0)
 arms[7]=arms[27]=.002
 assert.equal(step(1/60,0),30)
 assert.notEqual(dst[palm.start],desk[palm.start])
 assert.notEqual(dst[left.start],desk[left.start])
 arms[7]=arms[27]=0
 assert.equal(step(1/60,0),30)
 same(dst,desk,'keyboard restored')
 step(.02,1)
 assert(palm.hatch.line.visible&&!palm.line.line.visible&&!part('Creases.R').mesh.visible)
 settle()
}
console.log('Normal-bound ink, settled uploads, cancellation, reduced motion and typing restoration passed')
