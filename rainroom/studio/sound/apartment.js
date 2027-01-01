// The audio thread owns its WASM instance and fixed output buffers. The
// animation thread sends numeric poses only; the guest is never connected.
class Apartment extends AudioWorkletProcessor{
 constructor({processorOptions:{module}}){
   super()
   const m=this.m=new WebAssembly.Instance(module).exports
   m.__wasm_call_ctors?.()
   const s=this.s=m.blood_alloc(m.room_size(),8)
   const left=this.left=m.blood_alloc(4096*4,8),right=this.right=m.blood_alloc(4096*4,8)
   const data=m.blood_alloc(16*8,8)
   if(!(s&&left&&right&&data&&m.room_init(s,sampleRate)))throw Error('Unsupported room audio format')
   const sample=new Float64Array(m.memory.buffer,data,16)
   this.l=new Float32Array(m.memory.buffer,left,128)
   this.r=new Float32Array(m.memory.buffer,right,128)
   this.port.onmessage=({data:v})=>{
     if(v.length===2)m.room_key(s,v[0],v[1])
     if(v.length===sample.length){sample.set(v);m.room_listen(s,data,sample.length)}
   }
   this.port.postMessage('ready')
 }
 process(_inputs,outputs){
   const audio=outputs[0]
   if(!audio?.length)return true
   const n=audio[0].length,m=this.m
   if(audio.length!==2||n>4096||!m.room_render(this.s,this.left,n,this.right,n))return false
   // Current worklets deliver 128 frames. Future variable render quanta
   // resize the typed views only when the block size changes.
   if(n!==this.l.length){
     this.l=new Float32Array(m.memory.buffer,this.left,n)
     this.r=new Float32Array(m.memory.buffer,this.right,n)
   }
   audio[0].set(this.l)
   audio[1].set(this.r)
   return true
 }
}
registerProcessor('apartment',Apartment)
