// Validate the Blood pattern against the motion packer before exposing
// either to the browser. The clip and the meshes share a single stride.
export function armRig(manifest,bin,info,bind){
 if(manifest.parts.length!==info.length||manifest.bytes!==bin.length)throw Error('Incomplete arm cut')
 let byte=0
 for(const [i,[name,key,n,nt,moves,groups]] of info.entries()){
   const p=manifest.parts[i]
   if(!moves||groups?.length||name!==p.name||n!==p.n||nt!==p.nt)throw Error('Unexpected surface '+name)
   const start=p.offset+12*n,src=byte+12*n
   if(!bin.subarray(start,start+12*nt).equals(bind.subarray(src,src+12*nt)))throw Error('Changed topology '+name)
   byte=src+nt*12
   p.key=key
 }
 if(byte!==bind.length)throw Error('Unexpected rig byte count')
 return manifest
}

export function keyboardRig(source){
 const i=source.indexOf('const fingers='),j=source.indexOf('const phrase=',i)
 if(i<0||j<=i)throw Error('Check the finger mapping in rowan/keystrokes.js')
 return `import {T} from '../kit.js'
import {controls} from '../deliverables/controls.mjs'
import {bindKeyboard} from 'studio:keyboard'
${source.slice(i,j)}
export function keystrokes(model,laptop,moving,delta,stride,weights,mounts){
 return bindKeyboard(T,controls,fingers,window.skinMotion,model,laptop,moving,delta,stride,weights,mounts)
}`
}
