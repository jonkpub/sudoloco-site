const cache=new Map()
export function moduleAt(name){
 if(!cache.has(name))cache.set(name,load(name))
 return cache.get(name)
}
async function load(name){
 const response=await fetch('./'+name+'.wasm')
 if(!response.ok)throw Error('Missing Blood module: '+name)
 const {instance}=await (response.headers.get('content-type')?.startsWith('application/wasm')&&WebAssembly.instantiateStreaming
   ? WebAssembly.instantiateStreaming(response)
   : WebAssembly.instantiate(await response.arrayBuffer()))
 instance.exports.__wasm_call_ctors?.()
 return instance.exports
}
