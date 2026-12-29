import {gui as source} from './sources.mjs'
import {execFileSync as exec} from 'node:child_process'
import {readFileSync as read,writeFileSync as write,cpSync as copy,mkdirSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {gzipSync} from 'node:zlib'
export async function computer(kit){
 const dir=resolve('target/unkernel')
 const revision='294f21348e98458a950cb2638f836e27114c7e22'
 if(exec('git',['rev-parse','HEAD'],{cwd:source,encoding:'utf8'}).trim()!==revision)throw Error('Check Unkernel GUI source revision')
 mkdirSync(dir,{recursive:true})
 for(const n of ['assets','web/src','web/index.html','web/public','web/package.json','web/tsconfig.json','js','LICENSE-MIT','THIRD-PARTY.md'])exec('rsync',['-aR',n,dir+'/'],{cwd:source})
 copy('computer.config.mjs',dir+'/web/studio.config.mjs')
 if(!existsSync(dir+'/node_modules/.bin/vite'))throw Error('Run npm ci --ignore-scripts in target/unkernel with computer/package*.json first')
 const {withoutSmpPatch}=await import(dir+'/js/core/kpatch.ts')
 write('dist/guest/unkernel.wasm.gz',gzipSync(withoutSmpPatch(read(kit+'/dist/unkernel.wasm'))))
 exec(dir+'/node_modules/.bin/vite',['build','--config','studio.config.mjs'],{cwd:dir+'/web',stdio:'pipe'})
 exec('rsync',['-a','--exclude=vm-sw.js','--exclude=vm-ws.js','--exclude=reset.html',dir+'/web/dist/','dist/computer/'])
 copy(dir+'/LICENSE-MIT','dist/computer/LICENSE-MIT')
 copy(dir+'/THIRD-PARTY.md','dist/computer/THIRD-PARTY.md')
 copy(dir+'/web/src/themes/ios/NOTICE.md','dist/computer/NOTICE.md')
 for(const host of ['workspace','desktop','pairing','glass','handset','focus'])copy('web/'+host+'.js','dist/'+host+'.js')
}