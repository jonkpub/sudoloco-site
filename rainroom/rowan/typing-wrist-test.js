import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {build} from 'esbuild'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

// Regression for the actual animated Rowan arms: the forearm must stay rigid
// up to the elbow, the watch must stay seated on the wrist, and fingertips
// must still hit their caps. When the Blood-built rig table exists, the same
// scene is also checked through the window.studioWeights hook.
const dir='rowan/runtime/'
const weightsFile=fileURLToPath(new URL('../studio/rig/target/weights.json',import.meta.url))
const hasWeights=fs.existsSync(weightsFile)
const source=fs.readFileSync('main.js','utf8').replace('const demo=typing()', 'const demo=await rowan();window.runSeated=demo.run')
const bundle=await build({stdin:{contents:"import {rowan} from './rowan/live.js'\n"+source,resolveDir:process.cwd()},plugins:[{name:'probe',setup(b){
 b.onLoad({filter:/live[.]js$/},({path})=>({contents:fs.readFileSync(path,'utf8').replace('let last=-1', 'window.probe={model,scene,T,typing,moving};let last=-1')}))
}}],bundle:true,minify:true,loader:{'.png':'dataurl','.webp':'dataurl'},write:false})
const file='typing-wrist-'+process.pid+'.js'
const html=`<!doctype html><script type="module" src="/${file}"></script>`
let weightReads=0
const server=http.createServer((req,res)=>{
 const url=decodeURIComponent(req.url.split('?')[0])
 if(url==='/'||url==='/rowan'||url==='/rowan/'){res.setHeader('content-type','text/html');res.end(html);return}
 if(url==='/'+file){res.setHeader('content-type','text/javascript');res.end(bundle.outputFiles[0].contents);return}
 if(path.basename(url)==='weights.json'){
  if(!hasWeights){res.statusCode=404;res.end('missing');return}
  weightReads++
  res.end(fs.readFileSync(weightsFile));return
 }
 const p=path.join(dir,path.basename(url))
 if(fs.existsSync(p)&&fs.statSync(p).isFile()){res.end(fs.readFileSync(p));return}
 res.statusCode=404;res.end('missing')
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const browser=await chromium.launch({executablePath:process.env.CHROME})
function check(mode,stats){
 for(const key of ['phrase','all']){
  const r=stats[key]
  for(const side of ['L','R']){
   assert.ok(r.arm[side].maxPair<.002,mode+' '+key+' '+side+' forearm ring drift '+r.arm[side].maxPair)
   assert.ok(r.arm[side].maxRel<.03,mode+' '+key+' '+side+' forearm segment stretch '+r.arm[side].maxRel)
   assert.ok(r.arm[side].mid<.001,mode+' '+key+' '+side+' midshaft bend '+r.arm[side].mid)
  }
  assert.ok(r.minGap>=0&&r.maxGap<1,mode+' '+key+' watch gap '+r.minGap+'..'+r.maxGap)
  assert.ok(r.maxContact<.001,mode+' '+key+' finger contact error '+r.maxContact)
  assert.equal(r.bad,0,mode+' '+key+' key or finger mismatch')
  assert.ok(r.otherClear>=0,mode+' '+key+' other hand clearance '+r.otherClear)
 }
}
try{
 const results={}
 for(const mode of (hasWeights?['standalone','studio']:['standalone'])){
  weightReads=0
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e.message))
  if(mode==='studio')await page.addInitScript(()=>{window.studioWeights='weights.json'})
  await page.goto('http://127.0.0.1:'+server.address().port+'/rowan/#Typing')
  await page.waitForFunction(()=>window.ready,null,{timeout:120000})
  const stats=await page.evaluate(()=>{
   window.stopLive=true
   const {model,scene,T,typing,moving}=window.probe
   const keyboard=scene.getObjectByName('Keyboard')
   const keys=keyboard.children.filter(o=>o.name.startsWith('Cap_'))
   const map=keyboard.matrixWorld.clone().invert().multiply(model.matrixWorld)
   const sleeves={L:moving.find(p=>p.name==='Sleeve.L'),R:moving.find(p=>p.name==='Sleeve.R')}
   const handL=moving.find(p=>p.name==='Hand • skin.L')
   const casio=model.getObjectByName('WristMount')
   const digits=['thumb','index','middle','ring','pinky']
   function rings(arr){
    const out=[]
    for(let i=0;i<21;i++){let x=0,y=0,z=0;for(let j=0;j<32;j++){const k=(i*32+j)*3;x+=arr[k];y+=arr[k+1];z+=arr[k+2]}out.push([x/32,y/32,z/32])}
    return out
   }
   const rest={L:rings(sleeves.L.rest),R:rings(sleeves.R.rest)}
   const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
   const dev=rs=>{const a=rs[0],c=rs[10],ac=c.map((x,k)=>x-a[k]),l2=ac.reduce((s,x)=>s+x*x,0),ap=rs[6].map((x,k)=>x-a[k]),t=ap.reduce((s,x,k)=>s+x*ac[k],0)/l2;return Math.hypot(ap[0]-t*ac[0],ap[1]-t*ac[1],ap[2]-t*ac[2])}
   function armMetric(side){
    const r=rings(sleeves[side].position.array),b=rest[side]
    let maxPair=0,maxRel=0
    for(let i=0;i<=10;i++)for(let j=i+2;j<=10;j++)maxPair=Math.max(maxPair,Math.abs(dist(r[i],r[j])-dist(b[i],b[j])))
    for(let i=0;i<10;i++)maxRel=Math.max(maxRel,Math.abs(dist(r[i],r[i+1])/dist(b[i],b[i+1])-1))
    return {maxPair,maxRel,mid:Math.abs(dev(r)-dev(b))}
   }
   const v=new T.Vector3(),invWatch=new T.Matrix4()
   function watchGap(){
    const inv=invWatch.copy(casio.matrix).invert(),arr=handL.position.array
    let high=-Infinity
    for(let i=0;i<arr.length;i+=3){
     v.set(arr[i],arr[i+1],arr[i+2]).applyMatrix4(inv).multiplyScalar(1000)
     if(Math.abs(v.x)<15&&Math.abs(v.z)<21)high=Math.max(high,v.y)
    }
    return 20.57-high
   }
   const handData={}
   for(const side of ['L','R']){
    const mesh=model.getObjectByName('Hand • skin.'+side),part=moving.find(p=>p.name===mesh.name)
    handData[side]={attr:mesh.geometry.attributes.position,rest:part.rest}
   }
   function run(sequence){
    if(sequence)window.rowanTyping.play(sequence)
    else window.rowanTyping.play()
    const arm={L:{maxPair:0,maxRel:0,mid:0},R:{maxPair:0,maxRel:0,mid:0}}
    let minGap=Infinity,maxGap=-Infinity,maxContact=0,otherClear=Infinity,bad=0
    for(let f=0;f<=typing.period;f++){
     window.runSeated(f/24)
     const tick=f%typing.period
     for(const side of ['L','R']){
      const m=armMetric(side),a=arm[side]
      for(const k of Object.keys(a))a[k]=Math.max(a[k],m[k])
     }
     if(f%6===0){const gap=watchGap();minGap=Math.min(minGap,gap);maxGap=Math.max(maxGap,gap)}
     const note=typing.events.find(e=>Math.abs(e.frame-tick)<=1)
     const active=keys.filter(k=>k.position.y<.00599)
     if(active.length!==Number(!!note))bad++
     if(note&&active[0]&&active[0].userData.code!==note.code)bad++
     if(note&&active.length){
      const cap=active[0],side=note.side,{attr,rest:restHand}=handData[side]
      let x=0,y=100,z=0,id=0
      for(let i=0;i<attr.count;i++){
       v.fromBufferAttribute(attr,i).applyMatrix4(map)
       if(v.z>.31||v.z<-.3||Math.abs(v.x)>.73)continue
       if(v.y<y){x=v.x;y=v.y;z=v.z;id=i}
      }
      const pos=cap.position
      const err=Math.max(note.code==='Space'?Math.max(0,Math.abs(x-pos.x)-.23):Math.abs(x-pos.x),Math.abs(y-pos.y-(note.code==='Power'?.0094:.008)),Math.abs(z-pos.z))
      maxContact=Math.max(maxContact,err)
      const digit=digits[[.030,.052,.074,.099,Infinity].findIndex(d=>Math.abs(restHand[id*3])<d)]
      if(digit!==note.finger)bad++
      const other=handData[side==='L'?'R':'L'].attr
      for(let i=0;i<other.count;i++){
       v.fromBufferAttribute(other,i).applyMatrix4(map)
       if(v.z>.31||v.z<-.3||Math.abs(v.x)>.73)continue
       if(v.y<.014)otherClear=Math.min(otherClear,v.y-.014)
      }
     }
    }
    return {arm,minGap,maxGap,maxContact,otherClear,bad}
   }
   window.runSeated(0)
   const phrase=run(null)
   const all=run(typing.codes)
   return {phrase,all}
  })
  console.dir({[mode]:stats},{depth:6})
  check(mode,stats)
  if(mode==='studio')assert.ok(weightReads>=1,'studioWeights was not loaded')
  else assert.equal(weightReads,0,'standalone viewer read studio weights')
  results[mode]=stats
  await page.close()
 }
 if(hasWeights){
  assert.deepEqual(results.studio,results.standalone)
  console.log('studioWeights matches standalone animated arms exactly')
 }
}finally{await browser.close();server.close()}
