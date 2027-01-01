// WebKit can cancel a response body before pagehide. Give only static GETs
// one more attempt after a short backoff or when this document returns.
// Finish consuming the stream inside read; never retry application actions.
export async function readAsset(name,read,signal){
 async function attempt(){
   const response=await fetch(name,{signal})
   if(!response.ok)throw Error('Missing '+name)
   return read(response)
 }
 try{return await attempt()}
 catch(error){
   if(signal?.aborted||!['AbortError','TypeError'].includes(error.name))throw error
   await new Promise(done=>{
     function resume(){
       removeEventListener('pageshow',resume)
       clearTimeout(retry)
       done()
     }
     const retry=setTimeout(resume,350)
     addEventListener('pageshow',resume)
   })
   signal?.throwIfAborted()
   return attempt()
 }
}

const cache=new Map()
export function moduleAt(name){
 if(!cache.has(name))cache.set(name,load(name))
 return cache.get(name)
}
async function load(name){
 const {instance}=await readAsset('./'+name+'.wasm',response=>
   response.headers.get('content-type')?.startsWith('application/wasm')&&WebAssembly.instantiateStreaming
   ? WebAssembly.instantiateStreaming(response)
   : response.arrayBuffer().then(bytes=>WebAssembly.instantiate(bytes)))
 instance.exports.__wasm_call_ctors?.()
 return instance.exports
}
