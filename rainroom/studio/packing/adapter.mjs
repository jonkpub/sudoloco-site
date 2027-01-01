import {gzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'

export const STRIDE=440400
export const FRAMES=72

// Use the same Blood module for encoding and decoding. The build owns this
// instance and consumes its memory directly while producing the gzip chunks.
export function packMotion(input,wasm=new URL('../dist/skin.wasm',import.meta.url)){
 const src=input instanceof Uint8Array?input:new Uint8Array(input)
 if(src.byteLength%2)throw Error('Invalid motion byte length')
 const m=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(wasm))).exports
 m.__wasm_call_ctors?.()
 const ptr=m.blood_alloc(src.byteLength,8)>>>0
 if(!ptr)throw Error('Cannot allocate motion stream')
 const raw=Buffer.from(m.memory.buffer,ptr,src.byteLength)
 raw.set(src)
 m.pack_motion(ptr,src.byteLength/2,STRIDE)
 return raw
}

// A forensic round trip can use all 72 frames above. The live keyboard binds
// three source frames per finger and a neutral hand. Only the unhanded parts
// play the entire loop. Keep their output offsets identical to the source rig.
export function packTracks(runtime,fingers,wasm=new URL('../dist/skin.wasm',import.meta.url),foreground=false){
 const rig=JSON.parse(readFileSync(runtime+'/rig.json','utf8'))
 const bind=readFileSync(runtime+'/rig.bin')
 const input=readFileSync(runtime+'/motion.bin')
 const rows={body:Array.from({length:FRAMES},(_,i)=>i),L:[0],R:[0]}
 for(const [,side,one] of fingers.matchAll(/\['([LR])','\w+',(\d+),'/g)){
   for(let d=1;d<=3;d++)rows[side].push(+one-d)
 }
 for(const side of ['L','R']){
   const f=rows[side].sort((a,b)=>a-b)
   if(new Set(f).size!==16||f.length!==16||f[0]!==0||f.at(-1)>=FRAMES)throw Error('Unexpected poses for '+side)
 }
 // The interacting first-person view only draws the two arms. The continuous
 // full-body mesh already has its own shoes, coat, face and hand geometry.
 // Preserve the source stride for reads, compact the destination offsets.
 const groups=foreground?{L:[],R:[]}:{body:[],L:[],R:[]},parts={}
 const info=[],pieces=[]
 let k=0,out=0,byte=0
 for(const row of rig){
   const [name,,n,t,moves]=row
   const size=12*(n+t)
   if(moves){
     const arm=/^(Hand • skin|Nail|Creases|Sleeve|Cuff|Drape)/.test(name)
     const key=arm?(bind.readFloatLE(byte)>0?'L':'R'):'body'
     if(groups[key]){
       groups[key].push([k,n*3,out])
       info.push(row)
       pieces.push(bind.subarray(byte,byte+size))
       out+=n*3
     }
     k+=n*3
   }
   byte+=size
 }
 if(k!==STRIDE||byte!==bind.length||input.length!==STRIDE*FRAMES*2)throw Error('Unrecognized Rowan rig')
 const m=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(wasm))).exports
 m.__wasm_call_ctors?.()
 const tracks={},blobs=[]
 let start=0
 for(const [id,group] of Object.entries(groups)){
   const frames=rows[id],pitch=group.reduce((n,[,size])=>n+size,0)
   const size=2*pitch*frames.length,src=m.blood_alloc(size,8)>>>0,dst=m.blood_alloc(size,8)>>>0
   const raw=Buffer.from(m.memory.buffer,src,size)
   let at=0
   for(const frame of frames)for(const [key,n,offset] of group){
     if(frame===0)parts[offset]=[id,start+at/2]
     const base=2*(STRIDE*frame+key)
     input.copy(raw,at,base,base+n*2)
     at+=n*2
   }
   if(!m.pack_track(src,size/2,pitch,dst,size))throw Error('Failed to pack '+id)
   const name='motion-'+id+'.bin.gz'
   const bytes=gzipSync(Buffer.from(m.memory.buffer,dst,size),{level:6})
   tracks[id]={name,pitch,start,frames}
   blobs.push({name,bytes})
   start+=size/2
 }
 return {layout:{parts,tracks,count:start},blobs,info,bind:foreground?Buffer.concat(pieces):bind}
}
