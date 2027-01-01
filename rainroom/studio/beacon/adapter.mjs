// Keep the painted plates, cut lights, fixtures and depth materials from the
// source viewer. Only the Blood module supplies animated vertices and timing.
function cut(source,begin,end,body){
 const a=source.indexOf(begin),b=source.indexOf(end,a+begin.length)
 if(a<0||b<0)throw Error('Projection adapter needs updating: '+begin)
 return source.slice(0,a)+body+source.slice(b)
}
function replace(source,begin,body){
 if(!source.includes(begin))throw Error('Projection adapter needs updating: '+begin)
 return source.replace(begin,()=>body)
}

// The visible outline is drawn after the private depth comparison.
// Apply the print curve there, including the specular rim on the fingers.
export function occlusionSource(source){
 let s=replace(source,'const proxies=[]','const proxies=[];let figure')
 s=replace(s,'export function registerFigure(root){','export function registerFigure(root){figure=root;')
 s=replace(s,'export function renderFigureDepth(renderer,camera){','export function renderFigureDepth(renderer,camera){if(!figure?.visible)return;')
 const rim='diffuseColor.a=mix(diffuseColor.a,.98,contour);'
 return "import optics from 'studio:optics' with {type:'json'}\n"+replace(s,rim,rim+'\n     ${optics.contour}')
}

export function beardSource(source){
 let s=replace(source,'function beard(head,live)','function beard(head,live,beam)')
 s=cut(s,' const geo=new T.PlaneGeometry',' for(const side of [-1,1])',` const [outer,inner]=beam.sheets
 add(root,new T.Mesh(inner,mat),0,0,0,'Beacon • beard underside').renderOrder=7
 add(root,new T.Mesh(outer,mat),0,0,0,'Beacon • beard').renderOrder=7
 const whiskers=[]
`)
 s=replace(s,'pose(jaw,mix,time=0,recoil=0)','pose(jaw,mix,recoil)')
 return cut(s,'  const t=time*Math.PI','  for(const tuft of whiskers)', '')
}

export function giantSource(source){
 let s=replace(source,"import {expression} from './expression.js'","import {createBeam,bindFigure} from 'studio:beacon'")
 s=cut(s,'  const im=c.getImageData(0,0,w,h),p=im.data','  c.putImageData(im,0,0)',`  const im=c.getImageData(0,0,w,h)
  window.cityMotion.plate(im,mask,x,y,w,face?(blue?2:1):0)
`)
 s=cut(s,'function skin(root,','const tear={','')
 s=cut(s,'function scramble(','export function sampleSkin','')
 s=cut(s,'function shoulders(','function puppet(', '')
 s=replace(s,'function puppet(base,live,pulse)','function puppet(base,live,pulse,beam)')
 s=cut(s,' const animateFace=expression',' const mat=plasma()',` pulse(face,t=>beam.light(t)[23])
`)
 s=cut(s,' const hair=beard',' for(const m of [mat,hair.mat',` const hair=beard(head,live,beam)
 bindFigure(T,beam,add,root,head,mat,flesh)
`)
 s=cut(s,' live(root,t=>{',' for(const o of [body,head])',` live(root,t=>{
   const m=beam.sample(t)
   body.position.fromArray(m,0)
   body.rotation.set(m[3],m[4],m[5])
   head.position.fromArray(m,6)
   head.rotation.set(m[9],m[10],m[11])
   head.scale.y=m[12]
   blue.material.opacity=m[13]
   tear.value.fromArray(m,14)
   tint.value.setHex(m[18])
   hair.pose(m[19],m[13],m[22])
 })
`)
 s=cut(s,' puppet(base,live,pulse)',' const veil=paint',` const beam=createBeam(T,window.beaconMotion)
 puppet(base,live,pulse,beam)
`)
 s=replace(s,'pulse(flare,t=>1.7*power(t))','pulse(flare,t=>beam.light(t)[24])')
 s=cut(s,'  live(shaft,t=>','\n }',`  live(shaft,t=>shaft.rotation.z=beam.light(t)[25+i])`)
 s=cut(s,'  live(line,t=>{','\n }',`  live(line,t=>{
   const m=beam.light(t),k=34+3*i
   line.position.set(m[k],m[k+1],1.43)
   line.scale.x=m[k+2]
  })`)
 return s
}
