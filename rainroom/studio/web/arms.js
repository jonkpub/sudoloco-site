// Foreground adapter. The cut, watch fit and attachment coordinates all come
// from rig.main. Only Three.js objects, typed views and frame delivery live here.
import {T,group,scene} from '../kit.js'
import {arrival} from './arrival.js'
import {clothSurface} from 'studio:drape'
import data from '../art/arrival.json' with {type:'json'}
import {timepieces} from '../watch/model.js'
import {keystrokes} from './keystrokes.js'
import {bindSkin} from 'studio:skin'
import optics from 'studio:optics' with {type:'json'}

const get=n=>scene.getObjectByName(n)
const palette={coat:0xdfa06b,skin:0xffefd9,nail:0xfff6e8,ink:0x121114,seam:0x453e36}
const material=(color,vertexColors=false)=>new T.MeshBasicMaterial({color,vertexColors,side:T.DoubleSide})
function surface(parent,name,geometry,mat){
 const mesh=new T.Mesh(geometry,mat)
 mesh.frustumCulled=false
 mesh.name=name
 parent.add(mesh)
 return mesh
}
function trace(part,bin,etch=false){
 const {name,n,trace,mesh}=part
 const [start,count,indices,dx,dz]=etch?part.etch:trace
 const pins=new Uint32Array(bin,start,count*6)
 const idx=new Uint32Array(bin,start+pins.byteLength,indices)
 if(!indices||indices%3||idx.some(i=>i>=count)||!count||!n)throw Error('Invalid stroke '+name)
 const g=new T.BufferGeometry()
 const attr=new T.BufferAttribute(new Float32Array(count*3),3)
 g.setAttribute('position',attr)
 g.setIndex(new T.BufferAttribute(idx,1))
 const tone=etch?0x804c3d:dx?0x302725:0x372a22
 const label=etch?'Grip lines.':dx?'Canvas seams.':'Thumb fold.'
 const pen=material(tone)
 if(etch){
   pen.transparent=true
   pen.opacity=.76
   pen.forceSinglePass=true
   pen.depthWrite=false
 }
 const line=surface(mesh,label+name.slice(-1),g,pen)
 line.visible=!etch
 const brush={pins,attr,dx,dz,line}
 if(etch)part.hatch=brush
 else part.line=brush
}
// The shader uniforms are typed views into the persistent WASM bank. The
// exact same pixels feed the display material and its reflection on the hands.
function bindGlass(moving,phone,sample,shadeHand){
 const display=phone.getObjectByName('Screen_Phone').material
 const plane={value:sample.subarray(0,16)},screen={value:display.map}
 const thumb={value:sample.subarray(16,20)},index={value:sample.subarray(20,24)},press={value:sample.subarray(24,26)}
 const opaque='#include <opaque_fragment>'
 display.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{thumbPad:thumb,indexPad:index,padWeight:press})
   shader.fragmentShader='uniform vec4 thumbPad,indexPad;\nuniform vec2 padWeight;\n'+
     shader.fragmentShader.replace(opaque,optics.contact+'\n'+opaque)
 }
 for(const {key,mesh} of moving){
   if(key!=='skin'&&key!=='nail')continue
   mesh.material.onBeforeCompile=shader=>{
     Object.assign(shader.uniforms,{glassPlane:plane,screenLight:screen,shadeHand})
     const vertex='#include <begin_vertex>'
     shader.vertexShader='uniform mat4 glassPlane;\nvarying vec4 vReceiver;\n'+
       shader.vertexShader.replace(vertex,vertex+'\n'+optics.vertex)
     const light=key==='skin'?optics.pigment+optics.light+optics.fill:optics.light
     shader.fragmentShader='uniform sampler2D screenLight;\nuniform float shadeHand;\nvarying vec4 vReceiver;\n'+
       shader.fragmentShader.replace(opaque,light+'\n'+opaque)
   }
 }
}

// Bind the final lit materials on first use: apartmentLights replaces the
// original unlit nail and line materials after the actor is constructed.
function handLight(parts,shade,watch){
 const skin=new T.Color(optics.skin),stroke=new T.Color(optics.stroke)
 const pen=stroke.clone().multiplyScalar(optics.index_ink)
 const nail=skin.clone().multiplyScalar(optics.index_nail)
 const swatches=[]
 let last=-1
 return (fill,ink)=>{
   shade.value=fill
   if(ink===last)return
   if(last<0){
     for(const {name,key,mesh,side} of parts){
       if(key!=='skin'&&key!=='nail'&&!name.startsWith('Nail outline')&&!name.startsWith('Creases'))continue
       const line=side==='L'?pen:stroke
       const nailTone=side==='L'?nail:skin
       mesh.traverse(node=>{
         const color=node.material?.color
         if(!color)return
         let tone=line
         if(node===mesh&&key==='skin')tone=skin
         if(node===mesh&&key==='nail')tone=nailTone
         swatches.push([color,color.clone(),tone])
       })
     }
     // The dial and the live canvas share the wrist light. Keep the
     // original colours to restore both fits on the way back to the desk.
     watch.traverse(node=>{
       if(!node.isMesh)return
       const color=node.material.color
       swatches.push([color,color.clone(),color.clone().multiplyScalar(optics.watch)])
     })
   }
   last=ink
   for(const [color,base,tone] of swatches)color.copy(base).lerp(tone,ink)
 }
}

function garment(part,bin,model){
 const {name,key,position,rest,faces,n}=part
 const g=new T.BufferGeometry()
 g.setIndex(new T.BufferAttribute(faces,1))
 const smooth=part.smooth===undefined?position:new T.BufferAttribute(new Float32Array(bin,part.smooth,n*3),3)
 g.setAttribute('position',smooth)
 g.computeVertexNormals()
 g.setAttribute('position',position)
 const tint=part.tint!==undefined
 if(tint)g.setAttribute('color',new T.BufferAttribute(new Uint8Array(bin,part.tint,n*3),3,true))
 const tone=name.startsWith('Nail outline')?0x815247:name.startsWith('Creases')?0x985f48:palette[key]
 const m=material(tone,tint)
 // A thin wash of reflected warmth under the desk light. Keep the cool
 // window highlights and let the dimmer affect the whole hand.
 if(key==='skin'){
   const skin=new T.MeshLambertMaterial({color:0xffedda,vertexColors:true,side:T.DoubleSide,shadowSide:T.BackSide})
   part.mesh=surface(model,name,g,skin)
 }else if(key==='coat'){
   // The same Blood swatch is sampled on the smooth, resting pattern. A
   // moving wrist can drag a fold without the weave sliding through it.
   const [at,n]=data.weave
   g.setAttribute('unpressed',smooth)
   const fabric=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,shadowSide:T.BackSide})
   fabric.color.copy(m.color)
   clothSurface(T,fabric,new Uint8Array(window.roomGeometry,at,n),true)
   part.mesh=surface(model,name,g,fabric)
 }else part.mesh=surface(model,name,g,m)
 if(part.trace)trace(part,bin)
 if(part.etch)trace(part,bin,true)
 if(name.startsWith('Hand'))part.normals=g.attributes.normal
 if(key==='ink'||key==='seam'||key==='nail')return
 const line=new T.BufferGeometry()
 const amount=key==='skin'?.00095:.0019
 const normals=g.attributes.normal.array
 const shift=part.shift=new Float32Array(rest.length)
 for(let i=0;i<shift.length;i++)shift[i]=normals[i]*amount
 part.outer=new T.BufferAttribute(rest.slice(),3)
 line.setIndex(g.index)
 line.setAttribute('position',part.outer)
 surface(part.mesh,'Contour.'+name,line,new T.MeshBasicMaterial({color:0x151313,side:T.BackSide}))
}

// The cuff ribs, cuff edges and drape marks keep their individual motion
// tracks. Neighbouring pieces on the same channel share one draw and one
// contiguous position attribute in the solver's heap. No per-frame copies.
function trim(model,parts){
 const first=parts[0],channel=first.channel
 const n=parts.reduce((v,p)=>v+p.n,0)
 const index=new Uint32Array(parts.reduce((v,p)=>v+p.faces.length,0))
 const v=first.position.array
 const position=new T.BufferAttribute(new Float32Array(v.buffer,v.byteOffset,n*3),3)
 const colors=new Float32Array(n*3)
 let k=0,j=0
 for(const p of parts){
   if(p.channel!==channel||p.k!==first.k+k*3)throw Error('Discontinuous sleeve trim')
   const tone=new T.Color(p.name.startsWith('Cuff rib')?0x442e24:palette[p.key])
   for(let i=0;i<p.n;i++)tone.toArray(colors,(k+i)*3)
   for(const f of p.faces)index[j++]=f+k
   k+=p.n
 }
 first.batch=position
 const g=new T.BufferGeometry()
 g.setAttribute('position',position)
 g.setAttribute('color',new T.BufferAttribute(colors,3))
 g.setIndex(new T.BufferAttribute(index,1))
 g.computeVertexNormals()
 surface(model,first.name.split(' ')[0]+' trim.'+first.side,g,material(0xffffff,true))
}
export function rowan(){
 const [cut,bin,clip]=window.rigAssets
 window.rigAssets=null
 if(cut.bytes!==bin.byteLength||cut.parts.length!==100)throw Error('Stale foreground geometry')
 const root=group(get('SeatAnchor'),'Rowan seated',0,-.8495,0)
 get('Desk chair').position.z=2.54
 get('SeatAnchor').position.z=-.03
 get('Writing desk').scale.set(.66,1,.55);get('Writing desk').position.z=1.094
 get('SeatLift').position.y=.5045
 root.scale.setScalar(1.57)
 const model=group(root,'Rowan')
 model.applyMatrix4(new T.Matrix4().set(-1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1))
 const moving=[],weights={},batches=[]
 let stride=0
 for(const record of cut.parts){
   const {offset,n,nt,name,key,cloth}=record
   if(!(key in palette)||!n||!nt)throw Error('Invalid arm part '+name)
   const rest=new Float32Array(bin,offset,3*n)
   const faces=new Uint32Array(bin,offset+rest.byteLength,3*nt)
   const position=new T.BufferAttribute(rest,3)
   const part={...record,k:stride,rest,faces,position}
   if(record.web)part.grid=new Uint32Array(bin,record.web[0],record.web[1])
   moving.push(part)
   stride+=rest.length
   if(cloth!==undefined){
     weights[name]={weights:new Float32Array(bin,cloth,n),lag:new Float32Array(bin,cloth+4*n,n)}
     part.gather=new Float32Array(bin,cloth+8*n,3*n)
   }
   if(name.startsWith('Cuff')||name.startsWith('Drape')){
     const last=batches.at(-1)
     if(!last||last[0].name[0]!==name[0])batches.push([part])
     else last.push(part)
   }else garment(part,bin,model)
 }
 const [casio,standingWatch]=timepieces(window.skinMotion,cut.wrist,data.bracelet)
 model.add(casio)
 casio.matrixAutoUpdate=false
 const props=[['Notebook',.355,.008,.0014,1.766],['Phone',.365,.496,.001,1.793],
   ['Desk tequila',.42,-.635,.002,1.33],['Desk caballito',.41,-.478,.002,1.675],
   ['Reflected MacBook',.355,.008,.036,-6.16]]
 for(const [n,s,x,y,z] of props){const a=get(n);a.scale.setScalar(s);a.position.set(x,y,z)}
 for(const n of ['Seated reader','Seated reader • secondary']){const o=get(n);o.scale.multiplyScalar(.57);o.position.y=.78}
 scene.updateMatrixWorld(true)
 const mounts=cut.mounts.map(x=>new T.Matrix4().fromArray(x))
 const typing=keystrokes(model,get('Notebook'),moving,clip,stride,weights,mounts)
 for(const part of moving)if(part.anatomicalLag)part.elbow=part.anatomicalLag
 const phone=get('Phone'),contact=phone.getObjectByName('Contact shadow')
 // The contact print stays on the table while the handset moves.
 scene.attach(contact)
 phone.matrixAutoUpdate=false
 const shade={value:0}
 const step=bindSkin(window.skinMotion,moving,typing.motion,stride,phone,contact,casio,mounts[0],sample=>bindGlass(moving,phone,sample,shade))
 for(const pieces of batches)trim(model,pieces)
 let last=-1,now=0,awake=true,grip=0
 window.rowanTyping={codes:typing.codes,press:typing.press,active:()=>typing.active()||grip!==window.holding,
   rest(){typing.rest();awake=true}}
 return {arrival:arrival(standingWatch),light:handLight(moving,shade,casio),run(t){
   const tick=Math.floor(t*24+.00001)
   const dt=t-now
   now=t
   const holding=window.holding||0
   if(!root.visible&&!grip){awake=true;return}
   // Breathe at 24 Hz while idle. A key strike follows every displayed
   // frame, including its final release back to the neutral pose.
   if(!holding&&grip===holding&&tick===last&&!awake&&!typing.active())return
   grip=holding
   last=tick
   const hands=typing.run(dt,t,casio)
   awake=typing.active()
   step(0,hands,false,holding,dt)
 }}
}
