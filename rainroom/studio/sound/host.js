// An explicit press opens the audio device. Nothing is preloaded, persisted
// or connected to the guest. Hiding, pausing and muting fade out and suspend.
export function roomSound(){
 const buttons=[document.querySelector('#sound'),document.querySelector('#listen')]
 if(!window.isSecureContext||!globalThis.AudioContext||!globalThis.AudioWorkletNode)return
 let ctx,node,level,opening,off,enabled=false,paused=false,primed=false,last=-Infinity
 const packet=new Float64Array(16)
 const hit=new Float64Array(2)
 function paint(){
   const label=enabled?'Mute room sounds':'Enable room sounds'
   for(const b of buttons){
     b.setAttribute('aria-pressed',String(enabled))
     b.setAttribute('aria-label',label)
     b.title=label
   }
   buttons[1].textContent=enabled?'Mute room':'Room sounds'
 }
 const active=()=>enabled&&!paused&&!document.hidden
 function mix(){
   clearTimeout(off)
   if(!ctx)return
   const on=active()
   if(level){
     level.gain.cancelScheduledValues(ctx.currentTime)
     level.gain.setTargetAtTime(on?.85:0,ctx.currentTime,on?.055:.018)
   }
   if(on){
     last=-Infinity
     if(ctx.state!=='running')ctx.resume().catch(stop)
   }else off=setTimeout(()=>{if(ctx&&!active())ctx.suspend().catch(stop)},165)
 }
 function stop(){
   clearTimeout(off)
   enabled=primed=false
   node?.disconnect()
   node?.port.close()
   ctx?.close().catch(()=>{})
   ctx=node=level=opening=undefined
   paint()
 }
 function fail(){
   stop()
   buttons[1].textContent='Room sounds unavailable'
   for(const b of buttons)b.disabled=true
 }
 async function start(){
   const device=ctx=new AudioContext({latencyHint:'interactive'})
   mix()
   const [module]=await Promise.all([
     fetch('./sound.wasm').then(async r=>{
       if(!r.ok)throw Error('Missing room sound')
       return WebAssembly.compile(await r.arrayBuffer())
     }),
     device.audioWorklet.addModule('./apartment.js')
   ])
   if(ctx!==device)return
   node=new AudioWorkletNode(device,'apartment',{
     numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{module}
   })
   node.onprocessorerror=fail
   node.port.onmessage=({data})=>{if(data==='ready'){primed=true;mix()}}
   level=device.createGain()
   level.gain.value=0
   node.connect(level).connect(device.destination)
 }
 for(const b of buttons){
   b.hidden=false
   b.onclick=()=>{
     enabled=!enabled
     paint()
     if(!opening)opening=start().catch(fail)
     else mix()
   }
 }
 document.addEventListener('visibilitychange',mix)
 addEventListener('pagehide',e=>{if(!e.persisted)stop()})
 addEventListener('pageshow',e=>{if(e.persisted)mix()})
 // Only a physical key contact reaches the worklet. The key code and
 // everything typed into Linux stay on the original input path.
 window.capSound=(pan,weight)=>{
   if(!primed||!active())return
   hit[0]=pan;hit[1]=weight
   node.port.postMessage(hit)
 }
 return {
   pause(on){paused=on;mix()},
   frame(now,body,pose,props,session,light){
     if(!primed||!active()||now-last<31)return
     last=now
     packet[0]=body[0];packet[1]=body[4];packet[2]=body[5];packet[3]=body[14];packet[4]=body[6]
     packet[5]=pose[0];packet[6]=pose[2];packet[7]=pose[4]
     packet[8]=props[1];packet[9]=props[4];packet[10]=props[13];packet[11]=props[41]
     packet[12]=props[40];packet[13]=props[11];packet[14]=session;packet[15]=light
     node.port.postMessage(packet)
   }
 }
}
