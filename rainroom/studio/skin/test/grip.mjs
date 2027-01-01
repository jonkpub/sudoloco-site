import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {studio} from '../../qa/browser.mjs'
const read=file=>readFileSync(resolve(studio,'dist',file))
const layout=JSON.parse(read('tracks.js').toString().replace('export default ',''))
const spec=JSON.parse(read('rig.json'))
const bin=gunzipSync(read('rig.bin.gz'))
const {exports:m}=new WebAssembly.Instance(new WebAssembly.Module(read('skin.wasm')))
m.__wasm_call_ctors?.()
const alloc=n=>m.blood_alloc(8*n,8)>>>0
const delta=alloc(layout.count/4),scratch=alloc(layout.tracks.R.pitch/4)
const state=alloc(Math.ceil(m.skin_state_size()/8))
m.skin_init(state)
for(const {name,start,pitch,frames} of Object.values(layout.tracks)){
 const src=gunzipSync(read(name))
 assert.equal(src.length,2*pitch*frames.length)
 new Uint8Array(m.memory.buffer,delta+2*start,src.length).set(src)
 assert(m.unpack_track(delta+2*start,src.length,pitch,scratch,2*pitch))
}
let stride=0
for(const p of spec.parts){
 const [side,off]=layout.parts[stride],track=layout.tracks[side]
 const flags=p.name.startsWith('Cuff')?8:p.name.startsWith('Sleeve')||p.name.startsWith('Drape')?6:0
 p.right=side==='R'
 p.start=stride
 p.base=off
 assert(m.skin_add_part(state,p.right?2:1,flags,p.n,stride))
 assert(m.skin_track(state,off,track.pitch,track.frames.length,layout.count))
 stride+=p.n*3
}
const rest=alloc(stride/2),pos=alloc(stride/2),frame=alloc(17)
const floats=m.grip_floats(state)
const pattern=alloc(floats/2)
const src=new Float32Array(m.memory.buffer,rest,stride)
const dst=new Float32Array(m.memory.buffer,pos,stride)
const track=new Int16Array(m.memory.buffer,delta,layout.count)
const mat=new Float64Array(m.memory.buffer,frame,17)
for(const p of spec.parts)src.set(new Float32Array(bin.buffer,bin.byteOffset+p.offset,p.n*3),p.start)
m.skin_set_buffers(state,rest,0,0,0,0,delta,pos,0,stride)
assert(m.grip_fit(state,pattern,floats))
const pose=t=>assert(m.grip_pose(state,pattern,floats,t,frame,17))
const distance=(x,y,z)=>{
 const u=Math.abs(x)-.1435,v=Math.abs(y)-.361
 const rim=Math.min(0,Math.max(u,v))+Math.hypot(Math.max(0,u),Math.max(0,v))-.067
 const solid=Math.max(rim,Math.abs(z-.0579)-.0294)
 const span=x>0?Math.abs(y-.1)-.07:Math.min(Math.abs(y-.009)-.043,Math.abs(y-.114)-.043,Math.abs(y-.219)-.024)
 const button=Math.max(Math.abs(x)-.219,span,Math.abs(z-.056)-.0115)
 const lens=Math.max(Math.abs(x-.082)-.104,Math.abs(y-.299)-.1065,Math.abs(z-.015)-.015)
 return Math.min(solid,button,lens)*365
}
const worst={},states=[]
const low=(result,key,value,t,name,x,y,z)=>{
 if(!result[key]||result[key].d>value)result[key]={t,name,d:+value.toFixed(4),xyz:[x,y,z].map(a=>+a.toFixed(3))}
}
let vertices=0
const n=+(process.env.SAMPLES||360)
const rewind=[.15,.369,.4,.68,.74,1]
const snapshot=()=>{
 const a=dst.slice()
 return [a,mat.slice()]
}
const previous=new Map()
const coords=new Float64Array(stride)
for(const phase of rewind){pose(phase);previous.set(phase,snapshot())}
for(let i=0;i<=n;i++){
 const t=i/n,stats={}
 pose(t||1e-10)
 m.grip_desk(state,20)
 const [a,b,c,,d,e,f,,g,h,j,,x0,y0,z0]=mat
 const s=.365**2
 for(const p of spec.parts){
    if(!p.right)continue
    if(p.name.startsWith('Creases'))continue
    const name=/^(Hand|Nail)/.test(p.name)?'hand':p.name.startsWith('Sleeve')?'coat':'trim'
    for(let k=p.start;k<p.start+3*p.n;k+=3){
       const x=-1.57*dst[k],y=1.57*dst[k+2]-1.18,z=1.57*dst[k+1]+2.51
       if(!Number.isFinite(x+y+z))throw Error('Invalid vertex')
       const X=x-x0,Y=y-y0,Z=z-z0
       const rx=(a*X+b*Y+c*Z)/s,ry=-(g*X+h*Y+j*Z)/s,rz=(d*X+e*Y+f*Z)/s
       const gap=distance(rx,ry,rz)
       low(stats,'case',gap,t,name,rx,ry,rz)
       if(rx>.12&&ry>-.1&&name==='hand')low(stats,'thumb',gap,t,name,rx,ry,rz)
       if(rx<-.085&&name==='hand')low(stats,'finger',gap,t,name,rx,ry,rz)
       const desk=1000*Math.max(y,z-2.0405)
       low(stats,'desk'+name,desk,t,name,x,y,z)
       low(stats,'laptop',1000*Math.max(y-.0245,z-1.978,Math.abs(x-.008)-.3024,1.555-z),t,name,x,y,z)
       if(t>.73)low(stats,'glass',365*Math.max(Math.abs(rx)-.191,Math.abs(ry)-.405,.0873-rz),t,name,rx,ry,rz)
       if(i>0){
        const speed=Math.hypot(coords[k]-x,coords[k+1]-y,coords[k+2]-z)*n/1.8
        low(stats,'speed'+name,-speed,t,name,x,y,z)
       }
       coords[k]=x;coords[k+1]=y;coords[k+2]=z
       if(!i&&name==='hand'){
         const off=p.base+k-p.start
         for(let l=0;l<3;l++)low(stats,'seam',-Math.abs(src[k+l]+.00001*track[off+l]-dst[k+l])*1570,t,name,x,y,z)
       }
       vertices++
    }
 }
 for(const [key,r] of Object.entries(stats))if(!worst[key]||worst[key].d>r.d)worst[key]=r
 states.push(stats)
 if(process.env.TRACE&&(i%Math.max(1,Math.floor(n/36))===0||stats.case.d<0))console.log(t.toFixed(3),...['case','finger','thumb','deskhand','deskcoat','desktrim','laptop','speedhand','speedcoat'].map(k=>stats[k]?.d.toFixed(1)))
}
for(const phase of rewind.reverse()){
 pose(phase)
 const [d,a]=previous.get(phase)
 assert.deepEqual(mat,a)
 assert.deepEqual(dst,d)
}
pose(0)
assert(Math.abs(mat[12]-.496)<1e-8&&Math.abs(mat[13]-.001)<1e-8&&Math.abs(mat[14]-1.793)<1e-8&&mat[16]===1)
const readFrame=states.at(-1)
for(const key of ['case','deskcoat','desktrim','deskhand','laptop','glass']){
 assert(worst[key]?.d>0,`contact intrusion ${key}: ${JSON.stringify(worst[key])}`)
}
assert(worst.seam.d>=-.005,'grip departs from neutral without a jump')
assert(worst.speedhand.d>-2.15,'wrist lunge')
assert(worst.speedtrim.d>-2.15,'trim lunge')
assert(worst.speedcoat.d>-2.5,'elbow lunge')
assert(readFrame.thumb.d<1.1&&readFrame.finger.d<1.1,'two opposed contacts in reading pose')
const loaded=states.filter(r=>r.case.t>=.4)
const maxGap=Math.max(...loaded.map(r=>r.case.d))
assert(maxGap<1,`finger support gap ${maxGap} mm`)
assert(!m.grip_pose(state,pattern,floats,-.01,frame,17))
assert(!m.grip_pose(state,pattern,floats,1.01,frame,17))
assert(!m.grip_pose(state,pattern,floats,NaN,frame,17))
assert(!m.grip_fit(state,pattern,floats-1))
console.log('sampled',states.length,'frames',vertices,'vertices; six deterministic reversals',
 {peakContactGapMm:maxGap,caseClearanceMm:worst.case.d,deskMm:Math.min(worst.deskcoat.d,worst.desktrim.d,worst.deskhand.d),
 laptopMm:worst.laptop.d,clearGlassMm:worst.glass.d,peakHandMps:-worst.speedhand.d,
 peakElbowMps:-worst.speedcoat.d,readingThumbMm:readFrame.thumb.d,readingFingersMm:readFrame.finger.d})
