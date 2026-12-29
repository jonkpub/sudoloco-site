// Stream directly into the WASM heap to avoid making temporary Blobs for
// every part and a second full-size concatenation buffer.
async function stream(m,files,bytes){
 let end=0
 for(const [,start,size] of files){
   if(start!==end||!Number.isSafeInteger(size)||size<=0)throw Error('Invalid motion layout')
   end+=size
 }
 if(!end||bytes!==end||bytes%2)throw Error('Invalid motion layout')
 const ptr=m.blood_alloc(bytes,8)>>>0
 if(!ptr||ptr+bytes>m.memory.buffer.byteLength)throw Error('Motion allocation failed')
 const dst=new Uint8Array(m.memory.buffer,ptr,bytes)
 await Promise.all(files.map(async([name,start,size])=>{
   const r=await fetch(name)
   if(!r.ok)throw Error('Missing '+name)
   const reader=r.body.pipeThrough(new DecompressionStream('gzip')).getReader()
   let at=start
   for(;;){
     const {done,value}=await reader.read()
     if(done)break
     if(at+value.length>start+size)throw Error('Overlong motion track')
     dst.set(value,at);at+=value.length
   }
   if(at!==start+size)throw Error('Incomplete motion track')
 }))
 return new Int16Array(m.memory.buffer,ptr,bytes/2)
}
export async function readTracks(m,layout){
 const {parts,tracks,count}=layout
 const channels=tracks.body?[tracks.body,tracks.L,tracks.R]:[tracks.L,tracks.R]
 let n=0,scratchSize=0
 const files=channels.map(({name,pitch,start,frames})=>{
   if(start!==n||!Number.isSafeInteger(pitch)||pitch<=0||pitch%3||!frames.length||frames.length>72||frames[0]!==0)
     throw Error('Invalid motion layout')
   n+=pitch*frames.length
   scratchSize=Math.max(scratchSize,pitch*2)
   return [name,2*start,pitch*frames.length*2]
 })
 if(count!==n||n>72*440400)throw Error('Invalid motion size')
 const scratch=m.blood_alloc(scratchSize,8)>>>0
 if(!scratch)throw Error('Cannot allocate track decoder')
 const samples=await stream(m,files,2*n)
 for(const {pitch,start,frames} of channels){
   if(!m.unpack_track(samples.byteOffset+2*start,2*pitch*frames.length,pitch,scratch,scratchSize))
     throw Error('Invalid motion channel')
 }
 // Creating either watch can grow the heap before the keyboard is bound.
 // Resolve the live view at its point of use; its offset survives growth.
 const {byteOffset,length}=samples
 return {get samples(){return new Int16Array(m.memory.buffer,byteOffset,length)},parts,tracks}
}
