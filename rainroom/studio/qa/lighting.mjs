// Drive the actual room controls. The observer only records the renderer inputs;
// no camera state, level, session or guest response is substituted.
import {open,origin,mode,session,showNav,hideNav,directory,studio} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'

const dir=resolve(studio,'target',process.env.TAKE||'lighting')
mkdirSync(dir,{recursive:true})
const b=await open(),errors=[]
try{
 for(const [width,height] of [[1440,960],[390,844]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:width<600,reducedMotion:'reduce'})
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>errors.push(e.name))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status())})
  const shot=name=>p.screenshot({path:resolve(dir,`${width}-${name}.jpg`),quality:93})
  const checkGuide=async(dark,url=origin)=>{
    // The parser creates the checkbox before the stylesheet unblocks the
    // inline script that restores the per-tab choice. Check the destination
    // as soon as that script has run, before waiting for images or fonts.
    await p.waitForURL(url,{waitUntil:'domcontentloaded'})
    assert.equal(await p.locator('#night').isChecked(),dark)
    // WebKit can reset controls after returning a document from cache.
    assert.equal(await p.locator('#night').evaluate(input=>input.defaultChecked),dark)
    const preference=await p.evaluate(()=>sessionStorage.getItem('guide-ink'))
    assert.equal(preference,dark?'dark':'light')
    assert.equal(await p.locator('meta[name="theme-color"]').getAttribute('content'),dark?'#1b1b19':'#fbf7ed')
  }
  await p.goto(origin)
  await p.locator('.switch').click()
  await checkGuide(true)
  await directory(p)
  await p.locator('.read-links a[href="/docs/"]').click()
  await checkGuide(true,origin+'docs/')
  // A fresh history load can restore the checkbox after inline scripts.
  // Change each page before leaving it so a stale form value is visible.
  await p.locator('.switch').click()
  await p.goBack()
  await checkGuide(false)
  await p.locator('.switch').click()
  await p.goForward()
  await checkGuide(true,origin+'docs/')
  await p.locator('.masthead .wordmark').click()
  await checkGuide(true)
  await p.locator('.launch').click()
  await mode(p,'laptop')
  await session(p,9)
  await p.evaluate(()=>{
    const render=window.shoot
    window.observations=[]
    window.shoot=function(...args){
      const value=render.apply(this,args)
      const frames=window.observations
      frames.push({camera:args.slice(0,7),time:performance.now()})
      if(frames.length>6)frames.shift()
      return value
    }
  })
  const verify=async(dark,name)=>{
    const light=dark?0:1
    await p.waitForFunction(start=>window.observations.at(-1)?.time>start+750,
      await p.evaluate(()=>performance.now()))
    const info=await p.evaluate(()=>{
      const el=document.querySelector('#viewport')
      const {mode,session,phone,page}=el.dataset
      return {mode,session,phone,page,camera:window.observations.at(-1).camera,
        levels:window.roomLights.state,tone:document.querySelector('#dial').dataset.tone,
        preference:sessionStorage.getItem('guide-ink'),face:document.querySelector('#dial-knob').getAttribute('aria-valuenow')}
    })
    assert.equal(info.mode,'laptop')
    assert.equal(info.session,'9')
    assert.equal(info.face,String(Number(dark)))
    assert.equal(info.preference,dark?'dark':'light')
    assert.equal(info.tone,info.preference)
    assert.deepEqual(info.levels,{Desk:light,Kitchen:light,Lounge:light,Gallery:light})
    assert(info.camera.length===7&&info.camera.every(Number.isFinite))
    await shot(name)
    return {camera:info.camera,phone:info.phone,page:info.page}
  }
  const arrival=await verify(true,'night')
  await showNav(p)
  const off=await verify(true,'night-controls')
  await p.locator('#dial-knob').click({position:{x:4,y:4}})
  const day=await verify(false,'day-controls')
  assert.deepEqual(day,off)
  const dial=p.locator('#dial-knob')
  await dial.press('End')
  assert.deepEqual(await verify(true,'end'),off)
  // Playwright disables the back/forward cache. Exercise the persisted
  // pageshow path separately, without reinitializing the guest or camera.
  await dial.press('ArrowLeft')
  const dusk=await dial.getAttribute('aria-valuenow')
  assert(+dusk>0&&+dusk<1)
  await p.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})))
  assert.equal(await dial.getAttribute('aria-valuenow'),dusk)
  await p.evaluate(()=>{
    sessionStorage.setItem('guide-ink','light')
    dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
  })
  assert.deepEqual(await verify(false,'cached'),off)
  await dial.press('Home')
  await dial.click({position:{x:4,y:4}})
  assert.deepEqual(await verify(true,'moon'),off)
  await dial.press('Enter')
  assert.deepEqual(await verify(false,'on'),off)
  await hideNav(p)
  assert.deepEqual(await verify(false,'day'),arrival)
  await showNav(p)
  await p.locator('.site-nav a').click()
  await checkGuide(false)
  await p.locator('.masthead .wordmark').click()
  await checkGuide(false)
  assert.equal(await p.locator('.at-desk .unlit').evaluate(e=>getComputedStyle(e).opacity),'0')
  console.log(width,'px: guide history, docs, room, cached return, sun, moon and keyboard. All four circuits, guest and camera verified.')
  await p.close()
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
