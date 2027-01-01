import assert from 'node:assert/strict'
import {webkit} from 'playwright'
import {build} from 'esbuild'
import fs from 'node:fs'
const source=fs.readFileSync('main.js','utf8').replace('const demo=typing()', 'const demo=await rowan();window.runSeated=demo.run')
const bundle=await build({stdin:{contents:"import {rowan} from './rowan/live.js'\n"+source,resolveDir:process.cwd()},plugins:[{name:'probe',setup(b){
 b.onLoad({filter:/rowan\/live\.js$/},({path})=>({contents:fs.readFileSync(path,'utf8').replace('let last=-1', 'window.probe={model,scene,T,typing,moving};let last=-1')}))
}}],bundle:true,minify:true,loader:{'.png':'dataurl','.webp':'dataurl'},write:false})
const dir='output/sidepane/rowan/'
const file='contact-'+process.pid+'.js'
const browser=await webkit.launch()
try{
const p=await browser.newPage()
p.on('pageerror',e=>console.error(e.message))
fs.writeFileSync(dir+file,bundle.outputFiles[0].contents)
await p.route('**/rowan/',r=>r.fulfill({body:fs.readFileSync(dir+'index.html','utf8').replace('scene.js',file),contentType:'text/html'}))
await p.goto('http://127.0.0.1:52928/rowan/#Typing')
await p.waitForFunction(()=>window.ready)
const stats=await p.evaluate(()=>{
 window.stopLive=true
 const {model,scene,T,typing}=window.probe
 const keyboard=scene.getObjectByName('Keyboard')
 const ctx=scene.getObjectByName('Screen_Mac').material.map.image.getContext('2d')
 let printed
 const fill=ctx.fillText.bind(ctx)
 ctx.fillText=(text,...args)=>{printed=text;fill(text,...args)}
 window.runSeated(6/24)
 const keys=keyboard.children.filter(o=>o.name.startsWith('Cap_'))
 const map=keyboard.matrixWorld.clone().invert().multiply(model.matrixWorld)
 const v=new T.Vector3()
 function check(all){
 if(all)window.rowanTyping.play(keys.map(k=>k.userData.code))
 const handData={}
 const digits=['thumb','index','middle','ring','pinky']
 for(const side of ['L','R']){
  const mesh=model.getObjectByName('Hand • skin.'+side)
  const part=window.probe.moving.find(part=>part.name===mesh.name)
  handData[side]={attr:mesh.geometry.attributes.position,rest:part.rest}
 }
 let hinge=1,hingeAt,other=10,otherAt
 let maxError=0,minClearance=10,minGap=10,sequence=[],fail=[]
 for(let f=0;f<=typing.period+6;f++){
  window.runSeated(f/24)
  const tick=f%typing.period
  const count=typing.events.filter(e=>e.frame<=tick).length
  if(!all&&printed!=='sudoloco status'.slice(0,count)+(count===16?'  ↵':'▍'))fail.push([f,printed])
  if(all&&count){
   const e=typing.events[count-1]
   if(printed!==e.code+'  '+e.side+' '+e.finger)fail.push([tick,printed])
  }
  const note=typing.events.find(e=>Math.abs(e.frame-tick)<=1)
  const active=keys.filter(k=>k.position.y<.00599)
  if(active.length!==Number(!!note)||note&&active[0].userData.code!==note.code)fail.push(f)
  const bounds=[]
  for(const side of ['L','R']){
   const {attr,rest}=handData[side]
   let x,y=100,z,edge=10,id
   for(let i=0;i<attr.count;i++){
    v.fromBufferAttribute(attr,i).applyMatrix4(map)
    // The hinge starts at -0.57 in laptop space, the keyboard at -0.185.
    if(v.z+.36<hinge){hinge=v.z+.36;hingeAt=[f,note?.code,side]}
    edge=Math.min(edge,v.x*(side==='L'?-1:1))
    if(v.z>.31||v.z<-.3||Math.abs(v.x)>.73)continue
    if(v.y<y){x=v.x;y=v.y;z=v.z;id=i}
    if(v.y<.014&&active.length){
     const cap=active[0],legend=cap.getObjectByName('Legend_'+cap.userData.code)
     const {x:width,y:height}=legend.scale
     if(Math.abs(v.x-cap.position.x)>width/2+.009||Math.abs(v.z-cap.position.z)>height/2+.009){
      if(v.y-.014<other){other=v.y-.014;otherAt=[f,note?.code,x,z]}
     }
    }
   }
   bounds.push(edge)
   if(note?.side===side){
    // Identify the physical finger from its undeformed mesh, independently
    // of the pose selected by the sequencer.
    const digit=digits[[.030,.052,.074,.099,Infinity].findIndex(x=>Math.abs(rest[id*3])<x)]
    if(digit!==note.finger)fail.push(['wrong finger',note.code,digit,note.finger])
    const cap=active[0].position
    const error=Math.max(note.code==='Space'?Math.max(0,Math.abs(x-cap.x)-.23):Math.abs(x-cap.x),Math.abs(y-cap.y-(note.code==='Power'?.0094:.008)),Math.abs(z-cap.z))
    if(error>.001)fail.push([note.code,f,x,y,z,cap.x,cap.y,cap.z])
    maxError=Math.max(maxError,error)
    if(note.frame===tick)sequence.push(note.code)
   }else minClearance=Math.min(minClearance,y-.014)
  }
  minGap=Math.min(minGap,bounds[0]+bounds[1])
  if(bounds[0]+bounds[1]<=0)fail.push(['gap',f,note?.code,bounds])
 }
 return {hinge,hingeAt,other,otherAt,sequence,maxError,minClearance,minGap,fail:fail.slice(0,6)}
 }
 return [check(false),check(true)]
})
console.dir(stats,{depth:5})
for(const result of stats){
assert.equal(result.fail.length,0)
assert.ok(result.minClearance>0)
assert.ok(result.minGap>0)
assert.ok(result.hinge>0)
assert.ok(result.other>=0)
}
assert.equal(new Set(stats[1].sequence).size,78)
assert.deepEqual(stats[0].sequence,[...'sudoloco status'].map(c=>c===' '?'Space':'Key'+c.toUpperCase()).concat('Enter','KeyS'))
}finally{await browser.close();fs.rmSync(dir+file,{force:true})}
