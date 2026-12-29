// The original viewer supplies the apartment and seated mesh. Studio's city
// and fitted character inputs live here so upstream viewer edits stay separate.
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'

export const studio=fileURLToPath(new URL('.',import.meta.url))
export const city=resolve(studio,process.env.RAINROOM_CITY||'..')
export const inputs=resolve(studio,'inputs')
export const district=resolve(inputs,'district')
export const vault=resolve(studio,process.env.SUDOLOCO_VAULT||'../../../sudoloco')
export const gui=resolve(studio,process.env.UNKERNEL_SOURCE||'target/unkernel-source')

const asset=name=>JSON.parse(gunzipSync(readFileSync(resolve(inputs,name))))
export function arrivalClip(){
  return asset('rowan/animation.json.gz')
}
export function streetCast(){
  return Object.fromEntries(Array.from({length:14},(_,i)=>[i+1,asset(`district/cast/${i+1}.json.gz`)]))
}
