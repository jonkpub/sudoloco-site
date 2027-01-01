import {fitEars} from './ear.js'
import * as T from 'three'

// The baked portrait is a loft with 120 samples per ring. Pin the brushwork to
// that surface so it stays registered through head turns and idle motion.
export function profile(model,moving){
 const part=name=>moving.find(p=>p.name===name)
 const head=part('Portrait • profile'),hair=part('Hair • undercut')
 if(!head||!hair)return ()=>{}
 const bell=(v,s)=>Math.exp(-(v*v)/(s*s))
 const rim=(name,tones)=>{
  const mesh=model.getObjectByName(name)
  if(!mesh||Array.isArray(mesh.material))return
  const n=mesh.geometry.attributes.position.count,colors=new Float32Array(n*3)
  for(let i=0;i<n;i++)colors.set(tones(i),3*i)
  mesh.geometry.setAttribute('color',new T.BufferAttribute(colors,3))
  mesh.material.vertexColors=true
 }
 // Tip the visor back about the ears, preserving the emblem and stitch rows.
 const tilt=-.055,c=Math.cos(tilt),s=Math.sin(tilt)
 for(const name of ['Camper • five panels and visor','Patch • Crest']){
  const p=part(name)
  if(!p)continue
  for(let i=0;i<p.rest.length;i+=3){
   const y=p.rest[i+1]+.135,z=p.rest[i+2]-1.265
   p.rest[i]*=.935
   p.rest[i+1]=(c*y-s*z-.135+.165)*.953-.165
   p.rest[i+2]=s*y+c*z+1.262
  }
 }
 // Compress the scalp and cropped hair under the fitted sweatband.
 for(const mesh of [head,hair]){
  const v=mesh.rest
  for(let i=0;i<v.length;i+=3){
   const fit=T.MathUtils.smoothstep(v[i+2]+.28*(v[i+1]+.16),1.247,1.283)
   v[i]*=1-.105*fit
   v[i+1]+=(v[i+1]+.165)*(-.103*fit)
   v[i+2]-=.009*fit
  }
 }
 // Carry the chin into the mandibular angle and soften the notch above it.
 // The ear is held close to the skull, including all its internal lines.
 for(const p of moving){
  if(/^(Auricle|Helix|Concha)/.test(p.name)){
   for(let i=0;i<p.rest.length;i+=3){
    p.rest[i]*=.958
    p.rest[i+2]-=.004
   }
  }
  if(!/^(Portrait|Mouth|Chin|Jaw angle|Nasal bridge|Nose tip|Nostril|Ala)/.test(p.name))continue
  for(let i=0;i<p.rest.length;i+=3){
   const x=p.rest[i],y=p.rest[i+1],z=p.rest[i+2]
   const jaw=bell(z-1.133,.041)*bell(y+.189,.058)
   const chin=bell(z-1.122,.022)*bell(y+.209,.031)
   const lip=bell(z-1.151,.009)*bell(y+.235,.019)
   const nose=bell(z-1.191,.014)*bell(y+.273,.012)*bell(x,.014)
   p.rest[i]=x*(1+.056*jaw)
   p.rest[i+1]+=-.005*chin-.0024*lip+.0027*nose
   p.rest[i+2]+=.002*chin-.002*jaw
  }
 }
 rim(head.name,i=>{
  const row=Math.floor(i/120),a=Math.min(i%120,120-i%120)
  const shadow=.19*bell(row-61,6)*bell(a-10,6)+.14*bell(row-41,13)*bell(a-19,7)+.24*bell(row-4,6)
  const lip=.25*bell(row-26,2)*bell(a,7)
  return [1-shadow,1-shadow-lip,1-shadow-lip*.78]
 })
 rim('Neck',i=>{
  const p=part('Neck').rest
  const shadow=.31*bell(p[3*i+2]-1.155,.063)*bell(p[3*i+1]+.145,.071)
  return [1-shadow,1-shadow,1-shadow]
 })
 // A cropped, dark undercut. Let the lower edge fade to a warm graphite.
 rim(hair.name,i=>{
  const v=[.24,.17,.087,.045,.03,.026,.028][Math.floor(i/72)]??.05
  return [v,v*.94,v*.98]
 })
 // Measure the nape separately from the throat in the seated bind pose.
 // Start the jaw transition lower, then bury the top ring inside the
 // occiput. Keep the collar fixed and move the whole portrait as a unit.
 const smooth=T.MathUtils.smoothstep
 for(const part of moving){
  const v=part.rest
  if(part.name==='Neck'){
   for(let i=0;i<v.length;i+=3){
    const y=v[i+1],z=v[i+2]
    const rear=smooth(y,-.175,-.079)
    const taper=smooth(z,1.054,1.183)
    v[i]*=1-.19*taper
    v[i+1]+=.022*(1-rear)*smooth(z,1.09,1.172)
              -rear*(.009*smooth(z,1.058,1.166)+.022*smooth(z,1.15,1.232))
    // Round the upper cervical arc without lifting the collar or the throat.
    v[i+1]+=.0073*rear*smooth(z,1.152,1.20)*(1-smooth(z,1.20,1.227))
   }
  }else if(!/^(Sleeve|Drape|Cuff|Hand|Nail|Creases)/.test(part.name)){
   for(let i=0;i<v.length;i+=3){
    const occiput=smooth(v[i+1],-.15,-.075)*bell(v[i+2]-1.206,.051)
    v[i+1]+=.010+.006*occiput
    if(part===head){
     // Bring the lower skull tangent to the neck in the neutral pose.
     // Let the jaw keep its original profile below and ahead of the join.
     const x=v[i],y=v[i+1],z=v[i+2]
     const blend=smooth(y,-.122,-.088)*smooth(z,1.14,1.178)*(1-smooth(z,1.207,1.235))
     const nape=-.06275+10*Math.min(0,z-1.1985)**2+.004*smooth(z,1.1985,1.232)-12*x*x
     v[i+1]+=(nape-y)*blend
    }
   }
  }
 }
 // Sweep the short hairs down behind the ears. Sample the portrait's
 // corresponding meridian and graduate the cut outwards from the skin.
 for(let j=0;j<3;j++)for(let a=20;a<=52;a++){
  const rear=smooth(Math.min(a,72-a),19,33)
  const row=[24,29.5,37][j]+19*(1-rear)
  const theta=a*120/72,r=Math.floor(row),k=Math.floor(theta)
  const i=3*(72*j+a)
  for(let d=0;d<3;d++){
   const sample=b=>{
    const p=3*(120*b+k)+d
    return T.MathUtils.lerp(head.rest[p],head.rest[p+3],theta-k)
   }
   const skin=T.MathUtils.lerp(sample(r),sample(r+1),row-r)
   const lift=d===0?Math.sin(theta*Math.PI/60):d===1?-Math.cos(theta*Math.PI/60):0
   hair.rest[i+d]+=rear*(skin+lift*[.00145,.0025,.0042][j]-hair.rest[i+d])
  }
 }
 const ears=fitEars(model,moving)
 const points=[],anchors=[],faces=[],tints=[]
 // Fill the open ink contours with swept temple panels.
 for(const suffix of ['', '.001']){
  const burn=part('Sideburn'+suffix)
  const base=anchors.length
  for(let j=0;j<4;j++){
   const left=[3,2,1,0][j],right=[4,5,6,7][j]
   for(let i=0;i<=18;i++){
    const t=i/18,ids=[]
    for(let k=0;k<8;k++){
     ids.push([3*(left*8+k),(1-t)/8],[3*(right*8+k),t/8])
    }
    const ink=(.08+.16*Math.pow(1-j/3,2))*(i%3===1?.42:1)
    tints.push(ink,ink*.89,ink*.87)
    anchors.push({p:burn,ids,lift:0})
    points.push(0,0,0)
    const q=base+j*19+i
    if(i&&j)faces.push(q-20,q-19,q,q-20,q,q-1)
   }
  }
  model.getObjectByName('Nape hairline'+suffix).visible=false
 }

 function anchor(p,n,row,a,lift){
  const r=Math.floor(row),j=Math.floor(a)
  const ids=[]
  for(let k=0;k<2;k++)for(let m=0;m<2;m++){
   const v=3*((r+k)*n+((j+m)%n+n)%n)
   ids.push([v,(k?row-r:1-row+r)*(m?a-j:1-a+j)])
  }
  anchors.push({p,ids,lift})
  points.push(0,0,0)
  tints.push(.026,.019,.017)
 }
 function stroke(p,n,start,end,width,lift,curve=0){
  for(let i=0;i<=8;i++){
   const t=i/8,fade=Math.sin(Math.PI*t),row=start[0]+(end[0]-start[0])*t+curve*fade
   const angle=start[1]+(end[1]-start[1])*t
   const w=width*fade
   const j=anchors.length
   for(const sign of [-1,1])anchor(p,n,row+w*sign,angle,lift)
   if(i)faces.push(j-2,j-1,j,j,j-1,j+1)
  }
 }
 for(const sign of [-1,1]){
  const line=(r,a,r2,b,w,bend=0)=>stroke(head,120,[r,a*sign],[r2,b*sign],w,.00072,bend)
  // Eye socket, cheek and lower jaw. Vary the hatch angle with the chin.
  line(60,7,61,12,.29,-.73)
  line(61.4,13.4,62.2,15.4,.23)
  line(53,15,49,18,.25,.65)
  line(16,15,26,23,.41,-1.8)
  for(let i=0;i<18;i++){
   const j=i%9,b=Math.floor(i/9)
   const a=7+1.72*j+.5*b,r=6+j*1.5+4*b+.7*Math.sin(i*5)
   line(r,a,r+2+Math.cos(i)*.5,a+.53,.44)
  }
  // Directional marks break up the hairline around the nape.
  for(let i=0;i<24;i++){
   const a=sign*(18.7+i*.69)
   stroke(hair,72,[.12,a],[2.3+.66*Math.sin(4*i),a-sign*.6],.33,.0015)
   stroke(hair,72,[.14,a],[.14,a+sign*.72],.12,.0006)
  }
 }
 const geometry=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(points.length),3)
 geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(tints),3))
 geometry.setAttribute('position',pos);geometry.setIndex(faces)
 const strokes=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 strokes.name='Portrait ink';strokes.frustumCulled=false;model.add(strokes)
 return ()=>{
  ears()
  for(let i=0;i<anchors.length;i++){
   const {p,ids,lift}=anchors[i],src=p.position.array,normal=p.shift
   for(let d=0;d<3;d++){
    let v=0
    for(const [k,w] of ids)v+=w*(src[k+d]+(lift?normal[k+d]*lift/.0019:0))
    pos.array[i*3+d]=v
   }
  }
  pos.needsUpdate=true
 }
}

// The standing export packs components consecutively in triangle order.
// Locate the 7 x 72 undercut by its skin run and head joint, independent
// of the number of jacket vertices preceding it.
export function standingProfile(g){
 const {color,position:p,skinIndex:j}=g.attributes
 // The standing rig is upright and needs less fore/aft correction.
 for(let i=0;i<1058;i++){
  const z=p.getZ(i),y=p.getY(i)
  const taper=T.MathUtils.smoothstep(z,1.43,1.548)
  p.setX(i,p.getX(i)*(1-.18*taper))
  p.setY(i,y+taper*(.012-.031*T.MathUtils.smoothstep(y,-.08,.044)))
 }
 const scalp=i=>j.getX(i)===4&&color.getX(i)===1&&color.getY(i)<.9&&color.getY(i)>.84
 const bell=(x,w)=>Math.exp(-(x*x)/(w*w))
 for(let i=0;i<p.count;){
  if(!scalp(i)){i++;continue}
  const start=i
  while(i<p.count&&scalp(i))i++
  const hair=i-start===504
  if(hair){
   // The two nape strokes follow the undercut, each followed by a sideburn.
   // Seat their seven tube sections on the lower edge of the standing cut.
   const center=new T.Vector3(),point=new T.Vector3(),target=new T.Vector3()
   for(const sign of [-1,1])for(let r=0;r<7;r++){
    const base=i+(sign===1?120:0)
    // Only the first two rings are interleaved in the triangle export.
    const ids=r===0?[0,1,4,6,8,10,12,14]:r===1?[2,3,5,7,9,11,13,15]:
     Array.from({length:8},(_,k)=>8*r+k)
    center.set(0,0,0)
    for(const id of ids)center.add(point.fromBufferAttribute(p,base+id))
    center.multiplyScalar(1/8)
    target.fromBufferAttribute(p,start+72-sign*[32,28,24,20,16,10,0][r])
    for(const id of ids){
     point.fromBufferAttribute(p,base+id).sub(center).multiplyScalar(.41).add(target)
     p.setXYZ(base+id,point.x,point.y,point.z)
    }
   }
  }
  for(let k=start;k<i;k++){
   const x=p.getX(k),y=p.getY(k),z=p.getZ(k)
   if(hair){
    const line=1.572+.118*T.MathUtils.smoothstep(-y,-.04,.138)
    const v=.041+.19*(1-T.MathUtils.smoothstep(z-line,-.009,.04))+.014*Math.sin(x*720+z*250)
    color.setXYZ(k,v,v*.94,v*.98)
   }else{
    const shade=.23*bell(z-1.543,.034)*bell(y+.099,.058)+.18*bell(z-1.641,.014)*bell(y+.125,.035)
    const temple=.9*bell(y+.043,.019)*T.MathUtils.smoothstep(z,1.598,1.642)*T.MathUtils.smoothstep(Math.abs(x),.06,.078)
    const v=1-shade-temple
    color.setXYZ(k,v,color.getY(k)*v,color.getZ(k)*v)
   }
  }
 }
}
