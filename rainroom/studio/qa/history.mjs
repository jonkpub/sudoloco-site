// A skipped outgoing view transition can report an unhandled rejection
// only after Chromium restores that page from its back/forward cache.
import assert from 'node:assert/strict'
import {chromium,directory,origin} from './browser.mjs'

const browser=await chromium.launch({
  channel:'chromium',executablePath:process.env.CHROME,
  ignoreDefaultArgs:['--disable-back-forward-cache'],
  args:['--enable-features=BackForwardCache']
})
try{
  for(const reducedMotion of ['no-preference','reduce']){
    const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion})
    const faults=[]
    p.on('pageerror',error=>faults.push(error.name))
    await p.addInitScript(()=>{
      addEventListener('pageshow',e=>{window.fromCache=e.persisted})
      addEventListener('pageswap',e=>{window.hadTransition=!!e.viewTransition})
    })
    const first=await p.goto(origin)
    assert(!first.headers()['cache-control']?.includes('no-store'),'Start serve.mjs with STUDIO_CACHE=1')
    await directory(p)
    await p.locator('.read-links a[href="/docs/"]').click()
    await p.waitForURL(origin+'docs/')
    for(const [direction,path] of [['back',''],['forward','docs/']]){
      await p.evaluate(key=>history[key](),direction)
      await p.waitForURL(origin+path,{waitUntil:'commit'})
      await p.locator('main h1').waitFor()
      const state=await p.evaluate(async()=>{
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
        return [window.fromCache,window.hadTransition]
      })
      assert.deepEqual(state,[true,reducedMotion==='no-preference'],direction)
    }
    assert.deepEqual(faults,[])
    await p.close()
    console.log(reducedMotion,'cached guide and docs restored without page errors')
  }
}finally{await browser.close()}
