// No synthetic clicks, DOM focus calls or mesh shortcuts. Traverse the
// actual terminal, OS controls and Rune accessibility tree with keys.
import {address,open,mode,session,studio} from './browser.mjs'
import {phonePage,appPage,handset,panel} from './setup.mjs'
import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const b=await open()
const folder=resolve(studio,'target',process.env.TAKE||'keys')
mkdirSync(folder,{recursive:true})
try{
 const p=await b.newPage({viewport:{width:1350,height:930},reducedMotion:'reduce'})
 p.setDefaultTimeout(45000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 const key=k=>p.keyboard.press(k)
 const focus=()=>p.evaluate(()=>{
    const a=document.activeElement
    const el=a.contentDocument?.activeElement||a
    return el.id.startsWith('loco-')?el.id:el.getAttribute('aria-label')||(el.tagName==='BUTTON'?el.textContent:el.id||el.tagName)
 })
 const tabTo=async (name,reverse=false)=>{
    const names=[]
    for(let i=0;i<32;i++){
       const here=await focus()
       if(here===name)return
       names.push(here)
       await key(reverse?'Shift+Tab':'Tab')
    }
    throw Error(`${name} unreachable: ${names.join(' / ')}`)
 }
 const enter=async name=>{
    if(name)await tabTo(name)
    await key('Enter')
 }
 const shot=name=>p.screenshot({path:resolve(folder,name+'.jpg'),quality:93})
 const page=n=>phonePage(p,n)
 const appButton=async name=>{
    await handset(p).getByRole('button',{name,exact:true}).waitFor()
    await tabTo(name)
 }
 await p.goto(address,{waitUntil:'domcontentloaded'})
 await mode(p,'laptop');await session(p,9)
 const shortcut=()=>key('Control+Shift+KeyM')
 await shortcut();assert.equal(await focus(),'loco-menu')
 await key('Enter')
 assert.equal(await focus(),'loco-open')
 await key('ArrowDown')
 assert.equal(await focus(),'loco-status')
 await key('ArrowUp');await enter('loco-open');await panel(p,'qr')
 await shortcut();assert.equal(await focus(),'loco-close')
 await enter('loco-copy')
 await enter('loco-read')
 await mode(p,'phone');await page(0)
 console.log('Menu, QR, local copy and phone pickup')
 await key('ArrowUp');await page(1)
 await key('Enter');await page(2)
 await key('Enter');await page(3)
 await p.keyboard.type('sudolo.co');await key('Enter')
 await page(4);await appPage(p,'install')
 await enter('Page Menu');await page(5)
 await enter('Share');await page(6)
 await enter('Add to Home Screen');await page(7)
 await tabTo('App name')
 await key('ControlOrMeta+a');await p.keyboard.type('Night Shift')
 assert.equal(await p.locator('#phone-actions input').inputValue(),'Night Shift')
 await enter('Add');await page(1)
 await enter('Night Shift');await page(8);await appPage(p,'unpaired')
 console.log('Safari, Share, Add to Home Screen and renamed app')
 await appButton('Pair a computer')
 await shot('unpaired')
 await key('Enter');await appPage(p,'pair')
 await appButton('Pair via QR Code')
 const editor=()=>handset(p).waitForFunction(()=>document.activeElement.matches('input,textarea')&&
   document.activeElement.getAttribute('aria-label')==='Or paste the pairing link')
 await key('Tab');await editor()
 await key('Tab');assert.equal(await focus(),'Paste')
 await key('Shift+Tab');await editor()
 await key('Shift+Tab')
 assert.equal(await focus(),'Pair via QR Code')
 await shot('scan')
 await key('Enter');await page(9)
 assert.notEqual(await focus(),'Allow')
 await enter('Don’t Allow');await page(8)
 await appButton('Paste')
 await key('Enter');await page(24)
 await enter('Allow Paste');await page(8)
 await appButton('Connect');await key('Enter')
 await appPage(p,'enroll')
 await appButton('Create passkey');await key('Enter')
 await page(11);await enter('Continue with Face ID')
 await page(13);await panel(p,'verify')
 await session(p,9)
 await enter('Review on Laptop');await mode(p,'laptop')
 await shortcut();assert.equal(await focus(),'loco-close')
 await tabTo('loco-accept')
 await shot('compare')
 await key('Enter');await panel(p,'paired');await session(p,10)
 await shortcut();await enter('loco-read')
 await mode(p,'phone');await page(16)
 console.log('Rune control focus, camera denial, paste, passkey, comparison and separate host approval')
 await enter('Continue');await page(8);await appPage(p,'alerts')
 await appButton('Enable Notifications');await key('Enter')
 await page(14);await enter('Don’t Allow')
 await page(8);await session(p,3);await appPage(p,'pending')
 await appButton('Approve');await shot('decision')
 assert(await p.isDisabled('#shell'))
 await key('Enter')
 await session(p,5);await appPage(p,'approved')
 assert.match(await p.innerText('#system'),/forward=true/)
 assert.deepEqual(errors,[])
 console.log('Keyboard approval received and independently verified in Linux')
}finally{await b.close()}
