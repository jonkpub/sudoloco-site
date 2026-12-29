// Independent browsing routes on Rowan's phone. Interactions travel through
// the real mesh, including the on-screen keyboard. The OS state is read-only.
import {open,address,glass,mode,session,visit,studio} from './browser.mjs'
import {handset,desktop,command,showCode,phonePage,appPage,appTap,tap} from './setup.mjs'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const out=resolve(studio,'target',process.env.TAKE||'detours')
mkdirSync(out,{recursive:true})
const browser=await open()
try{
 const p=await browser.newPage({viewport:{width:1370,height:944},reducedMotion:'reduce'})
 p.setDefaultTimeout(35000)
 const errors=[],outside=[],devices=[]
 p.on('pageerror',err=>{console.error(err.message);errors.push(err.name)})
 p.on('request',r=>{
    const {origin,protocol}=new URL(r.url())
    if(['https:','http:'].includes(protocol)&&origin!==new URL(address).origin)outside.push(origin)
 })
 await p.exposeFunction('deviceAttempt',name=>devices.push(name))
 await p.addInitScript(()=>{
   for(const [o,n] of [[navigator.mediaDevices,'getUserMedia'],[navigator.clipboard,'readText'],[navigator.clipboard,'writeText'],[navigator.credentials,'create'],[navigator.credentials,'get'],[window.Notification,'requestPermission']]){
     if(o&&o[n])Object.defineProperty(o,n,{value:async()=>{await deviceAttempt(n);throw Error('Unexpected host request')}})
   }
 })
 const shot=async label=>{
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))))
    await p.screenshot({path:resolve(out,label+'.jpg'),quality:93})
 }
 const page=async id=>{
    try{await phonePage(p,id)}
    catch(e){console.error('Wanted',id,'saw',await p.locator('#viewport').evaluate(v=>[v.dataset.page,v.dataset.handset,v.dataset.mode,v.dataset.phone]));await shot('failed');throw e}
 }
 const hit=async(x,y,to)=>{await tap(p,x,y);if(to!=null)await page(to)}
 const key=k=>p.keyboard.press(k)
 const back=async n=>{await key('Escape');await page(n)}
 const swipe=async(x,y,a,b,n)=>{
   const start=await glass(p,'phone',x/390,y/827),end=await glass(p,'phone',a/390,b/827)
   await p.mouse.move(...start);await p.mouse.down()
   await p.mouse.move(...end,{steps:7});await p.mouse.up()
   if(n!=null)await page(n)
 }
 const has=async (name,wanted=true)=>assert.equal(await p.locator('#phone-actions').getByRole('button',{name,exact:true}).count(),wanted?1:0,name)
 const active=()=>p.locator('#phone-actions input').inputValue()
 const lamp=()=>p.evaluate(()=>walker.root.parent.getObjectByName('Phone • flashlight').intensity)
 const frameNames=()=>p.evaluate(()=>walker.root.parent.getObjectByName('Diptych • Ebb and Flow').children.filter(e=>e.name==='Screenprint').map(e=>e.material.map.image?.src?.split('/').at(-1)))
 const check=async()=>{
    assert(await p.isDisabled('#shell'))
    assert.equal(await p.locator('#viewport').getAttribute('data-session'),'9')
    const peers=await desktop(p).evaluate(async()=>{
      const r=await KW.vm.exec('/bin/sh',['-c','sudo loco status'])
      return r.exitCode===0&&/^paired peers *: 0$/m.test(r.stdout)&&r.stdout.includes('forward=false')
    })
    assert(peers)
 }
 await p.goto(address,{waitUntil:'domcontentloaded'})
 await mode(p,'laptop');await session(p,9);await showCode(p);await command(p,'copy')
 await command(p,'read');await mode(p,'phone');await page(0)
 await shot('off');assert.equal(await lamp(),0)
 await hit(76,742,0);await shot('light');assert(await lamp()>.8)
 await hit(317,745,22);await shot('viewfinder')
 await back(0)
 await hit(75,745,0);await hit(317,745,22)
 await hit(195,720,20);await shot('saved')
 await has('View laptop photo');await has('Hang this pair',false)
 await swipe(286,484,82,486,20);await has('Hang this pair',false)
 await hit(340,88,0);assert.equal(await lamp(),0)
 await swipe(261,664,255,429,1)
 await swipe(326,34,331,318,27);await hit(300,544,27)
 await shot('quiet')
 await hit(304,544,27)
 await hit(345,91,1)
 await hit(180,550,20);await has('Hang this pair')
 await shot('ferry')
 await hit(190,773,20)
 await p.waitForFunction(()=>walker.root.parent.getObjectByName('Diptych • Ebb and Flow').children.some(e=>e.name==='Screenprint'&&e.material.map.image?.src?.endsWith('ferry.webp')))
 assert.deepEqual(await frameNames(),['laundry.webp','ferry.webp'])
 await swipe(317,466,88,476,20)
 await has('Hang this pair',false)
 await hit(76,706,20);await has('Hang this pair')
 await hit(347,709,20);await has('Hang this pair',false)
 await shot('reopened')
 await back(1)
 await hit(330,108,22)
 await hit(51,714,20);await has('Hang this pair',false)
 await back(1)
 console.log('Lock camera, lamp, Control Center, saved photograph, six prints and physical wall pair')
 await hit(57,199,21);await hit(191,581,4)
 await appPage(p,'install')
 await hit(56,760,2);await hit(191,762,3)
 await p.keyboard.type('https://offline.invalid/');await key('Enter');await page(3)
 assert.equal(await active(),'https://offline.invalid/')
 await has('Paste and Go · sudolo.co',false)
 await shot('address-error')
 await hit(346,468);assert.equal(await active(),'')
 // Type the hostname on the keyboard inside the glass, including Delete.
 const rows=['qwertyuiop','asdfghjkl','zxcvbnm']
 for(const c of 'sudolox'){
   const y=rows.findIndex(row=>row.includes(c)),x=rows[y].indexOf(c)
   await hit([3,22.2,60.6][y]+(x+.5)*38.4,574+y*51.7)
 }
 await hit(367,675);await hit(263,732);await hit(155,677);await hit(330,575)
 assert.equal(await active(),'sudolo.co')
 await hit(330,735,4);await appPage(p,'install')
 await hit(339,765,18);await hit(190,741,2)
 await hit(76,102,26);await hit(116,212,4)
 await hit(116,762,5);await hit(199,357,4)
 await hit(115,759,5);await has('Show Bookmarks')
 await hit(186,361,26);await back(4)
 await hit(110,761,5);await hit(186,458,17)
 await hit(193,612,6);await hit(150,132,17);await back(6)
 await hit(64,324,4);await hit(199,762,3)
 await has('Paste and Go · sudolo.co');await hit(174,373,4)
 await hit(281,761,4);await appPage(p,'install')
 await hit(111,759,5);await hit(200,319,6)
 await swipe(230,688,226,518,6)
 await shot('share-scrolled')
 await hit(195,503,7)
 await hit(361,166);await p.keyboard.type('Forget me');await hit(40,90,6)
 await hit(184,674,7)
 assert.equal(await active(),'sudoloco')
 await hit(318,297,7);await has('Open as Web App, off')
 await shot('bookmark');await hit(340,94,1)
 await hit(327,761,4);await appPage(p,'install')
 assert.equal(await handset(p).evaluate(()=>innerHeight),670)
 await hit(113,763,5);await hit(186,594,23);await has('Replace bookmark with app')
 await hit(182,736,5);await hit(182,316,6);await hit(190,671,7)
 await has('Open as Web App, on')
 await hit(342,96,1)
 console.log('Bad URL, virtual typing, tabs, bookmarks, Share, local copy, cancelled rename and replacement')
 await hit(242,754,19)
 await hit(150,426,4)
 await swipe(210,807,224,562,1)
 await hit(190,676,25)
 await hit(64,313,8);await appPage(p,'unpaired')
 await appTap(p,'Pair a computer');await appPage(p,'pair')
 await appTap(p,'Paste');await page(24)
 await hit(190,500,8)
 assert.equal(await handset(p).getByRole('button',{name:'Connect',exact:true}).count(),0)
 await check()
 await appTap(p,'Paste');await page(24);await hit(184,446,8)
 await appTap(p,'Connect');await appPage(p,'enroll')
 await check()
 assert.deepEqual(errors,[]);assert.deepEqual(devices,[]);assert.deepEqual(outside,[])
 console.log('Messages and Search launch, denied Paste, then clipboard enrollment with no host APIs, zero peers and forwarding off')
}finally{await browser.close()}
