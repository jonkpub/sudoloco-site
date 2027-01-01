import {T,ink} from '../kit.js'
const smooth=T.MathUtils.smoothstep

// Work in the bind pose so the silhouette, piping and printed lines move
// together before skeletal deformation. Share the offset with the ink pass.
export function walkFabric(g,mesh,outline){
 const p=g.attributes.position,j=g.attributes.skinIndex
 const folds=new Float32Array(p.count*4)
 for(let i=0;i<p.count;i++){
  const b=j.getX(i),x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const side=x<0?-1:1
  let amp=0,phase=0,axis=0
  if(b<3&&z>.87&&z<1.46){
   amp=.008*(1-smooth(z,1.08,1.39))*smooth(z,.87,.91)
   phase=56*z+14*x+2*Math.sin(x*17);axis=1
  }else if([6,7,25,26].includes(b)){
   amp=.006*smooth(z,.94,1.05)*(1-smooth(z,1.22,1.35))
   phase=79*z+20*y+12*side*x;axis=2
  }else if([43,44,47,48].includes(b)){
   amp=.004*smooth(z,.16,.24)*(1-smooth(z,.47,.67))
   phase=76*z-22*side*x;axis=3
  }
  folds.set([amp,phase,side,axis],i*4)
 }
 g.setAttribute('drape',new T.BufferAttribute(folds,4))
 const state={value:new T.Vector4()}
 for(const mat of [mesh.material,outline]){
  const old=mat.onBeforeCompile
  mat.onBeforeCompile=function(shader,renderer){
   old.call(this,shader,renderer)
   shader.uniforms.walkTime=state
   shader.vertexShader='attribute vec4 drape;uniform vec4 walkTime;\n'+shader.vertexShader.replace('#include <skinning_vertex>',`
    if(drape.x>0.){
     float t=walkTime.x;
     float swing=walkTime.y*drape.z;
     float bend=drape.z<0.?walkTime.z:walkTime.w;
     float phase=drape.y+swing*.68+bend*.9+sin(3.*t)*.13;
     float fold=(sin(phase)+.25*sin(2.*phase))*(.56+.27*abs(swing)+.24*bend);
     vec2 dir=vec2(position.x,position.y);
     if(drape.w==1.){
       transformed.x+=drape.x*swing*.65;
       transformed.z+=drape.x*(.65*swing+.36*sin(t*3.));
     }else if(drape.w==2.){
       dir-=vec2(drape.z*.264,-.033);
       transformed.z+=drape.x*(bend-.4*swing);
     }else dir.x-=drape.z*.11;
     transformed.xy+=drape.x*fold*dir/max(.001,length(dir));
    }
    #include <skinning_vertex>`)
  }
 }
 return t=>{
  const ranges=[[0,2.3,.43],[4.15,7.35,.42],[8.24,10.3,.52],[11.3,13.8,.425]]
  let step=0
  for(const [a,b,d] of ranges)step+=smooth(t,a,a+.3)*(1-smooth(t,b,b+.42))*Math.sin((t-a-.09)*Math.PI/d)
  const bend=(a,b)=>smooth(t,a,a+.4)*(1-smooth(t,b,b+.4))
  state.value.set(t,step,bend(2.3,3.35)+bend(13.7,14.95)+bend(15.6,19),bend(3.9,4.65)+bend(7.55,10.5))
 }
}

// Sew the pocket to the hips. Keep the corners anchored when the mouth
// opens, and give the denim a short damped return after the phone clears.
export function patchPocket(hip){
 const g=new T.PlaneGeometry(1,1,24,12)
 const p=g.attributes.position,shades=new Float32Array(p.count*3)
 const edge=[]
 const thread=new T.Line(new T.BufferGeometry().setAttribute("position",new T.BufferAttribute(new Float32Array(47*3),3)),new T.LineBasicMaterial({color:0x342f2d}))
 for(let i=0;i<p.count;i++){
  const u=i%25/12-1,v=Math.floor(i/25)/12
  const tone=(v===0?.54:v<.16?.78:.94)-.17*Math.abs(u)-.3*Math.abs(u)**10
  shades.fill(tone,i*3,i*3+3)
  if(i<25)edge.push(new T.Vector3())
 }
 g.setAttribute('color',new T.BufferAttribute(shades,3))
 const patch=new T.Mesh(g,new T.MeshLambertMaterial({color:0xbabbb8,side:T.DoubleSide,vertexColors:true}))
 thread.frustumCulled=false;patch.add(thread)
 patch.name='Rear pocket'
 hip.add(patch)
 const lip=new T.Mesh(new T.TubeGeometry(new T.LineCurve3(new T.Vector3(),new T.Vector3(1,0,0)),24,.0016,6),new T.MeshBasicMaterial({color:ink}))
 patch.add(lip)
 patch.frustumCulled=lip.frustumCulled=false
 let previous
 return t=>{
  const grab=smooth(t,15.84,16.24)
  const pull=smooth(t,16.31,16.55)
  const release=smooth(t,16.48,16.74)
  const load=grab*(1-release)
  if(previous===t||(previous<15.84&&t<15.84)||(previous>17.3&&t>17.3))return
  previous=t
  const spring=Math.max(0,t-16.59)
  const movement=.008*Math.sin(spring*33)*Math.exp(-spring*8)
  for(let i=0;i<p.count;i++){
   const u=i%25/12-1,v=Math.floor(i/25)/12
   const taper=1-u*u
   const x=u*.074
   const bulge=(1-u**6)**2*load*(1-smooth(v,.45,.92))
   const z=.852-.116*v+.011*v*Math.abs(u)-.010*taper+(.009*grab+.008*pull)*load*taper*(1-v)
   const body=.111+.46*x-3.6*x*x-.036*v*v
   const y=body+.005*taper+(.060-.14*x+.004*grab+.004*pull)*bulge+movement*taper*(1-v)
   p.setXYZ(i,-.111+x,y,z)
   if(i<25)edge[i].set(-.111+x,y,z)
  }
  const stitches=thread.geometry.attributes.position
  for(let i=0;i<47;i++){
   const k=i<12?i*25+1:i<35?11*25+1+(i-12):23+(46-i)*25
   stitches.setXYZ(i,p.getX(k),p.getY(k)+.0015,p.getZ(k))
  }
  stitches.needsUpdate=true
  p.needsUpdate=true;g.computeVertexNormals()
  const a=lip.geometry.attributes.position
  for(let i=0;i<25;i++)for(let j=0;j<=6;j++){
   const theta=j*Math.PI/3,q=edge[i]
   a.setXYZ(i*7+j,q.x,q.y+.0016*Math.cos(theta),q.z+.0016*Math.sin(theta))
  }
  a.needsUpdate=true
 }
}
