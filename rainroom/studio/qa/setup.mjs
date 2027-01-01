// Shared browser route through both actual display meshes. No test can set
// the handset page, inject a guest invitation or impersonate an approval.
import assert from 'node:assert/strict'
import {glass,mode,session} from './browser.mjs'

export const handset=p=>p.frames().find(f=>f.url().includes('/phone/'))
export const desktop=p=>p.frames().find(f=>f.url().includes('/computer/'))
export const phonePage=(p,n)=>p.waitForFunction(id=>document.getElementById('viewport').dataset.page===String(id),n)
export const appPage=(p,id)=>p.waitForFunction(s=>document.getElementById('viewport').dataset.phone===s,id)
export const panel=(p,name)=>desktop(p).waitForFunction(s=>{
 const node=document.getElementById('loco-panel')
 return node&&!node.hidden&&node.dataset.view===s
},name)
export async function tap(p,x,y,touch=false){
 const point=await glass(p,'phone',x/390,y/827)
 if(touch)await p.touchscreen.tap(...point)
 else await p.mouse.click(...point)
}
export async function commandPoint(p,id){
 const el=desktop(p).locator('#loco-'+id)
 await el.waitFor({state:'visible'})
 const uv=await el.evaluate(b=>{
   const a=b.getBoundingClientRect()
   return [(a.left+a.width*.5)/innerWidth,(a.top+a.height*.5)/innerHeight]
 })
 return glass(p,'laptop',...uv)
}
export async function command(p,id){
 await p.mouse.click(...await commandPoint(p,id))
}
// Rune's accessibility tree shares logical coordinates with its framebuffer.
// Include the 50-pixel status inset outside the standalone application.
export async function appPoint(p,name){
 const app=handset(p)
 const button=app.getByRole('button',{name,exact:true})
 await button.waitFor({state:'visible'})
 // The passkey sheet can hold its first layout for a quarter second
 // before Rune measures the card and moves both controls. Sample the
 // live mirror across that transition before projecting onto the phone.
 const [x,y]=await app.evaluate(async name=>{
   const settle=name==='Scan a different QR'||name==='Create passkey'?340:110
   let last='',since=0,frames=0
   for(let i=0;i<180;i++){
     const now=await new Promise(requestAnimationFrame)
     const el=[...document.querySelectorAll('[data-rune-a11y] button')].find(b=>
       !b.closest('[hidden],[inert],[aria-hidden="true"],:disabled,[aria-disabled="true"]')&&
       (b.getAttribute('aria-label')||b.innerText).trim()===name)
     const r=el?.getBoundingClientRect()
     if(!r||r.height<=0||r.top<0||r.bottom>innerHeight+1){last='';continue}
     const current=[r.x,r.y,r.width,r.height].join(':')
     if(current!==last){since=now;last=current;frames=0;continue}
     if(++frames>=3&&now-since>=settle)
       return [(r.left+r.width/2)/innerWidth,(50+(r.top+r.height/2)*752/innerHeight)/827]
   }
   throw Error('Moving or clipped Rune control: '+name)
 },name)
 return glass(p,'phone',x,y)
}
export async function appTap(p,name){
 await p.mouse.click(...await appPoint(p,name))
}
// The Terminal tile owns Quick Shell. Verify the same control a visitor
// sees on the handset, and never substitute a command in the parent page.
export async function shellLocked(p){
 const viewport=p.locator('#viewport')
 assert.notEqual(await viewport.getAttribute('data-session'),'5')
 assert.notEqual(await viewport.getAttribute('data-phone'),'shell')
 assert.equal(await p.locator('#phone-actions [data-action="39"],#shell').count(),0)
}
export async function phoneHome(p){
 await tap(p,193,811)
 await phonePage(p,1)
}
export async function terminal(p,allowed){
 await phoneHome(p)
 await tap(p,150,205)
 await phonePage(p,21)
 const run=p.locator('#phone-actions [data-action="39"]')
 if(!allowed){
   await shellLocked(p)
   await tap(p,190,646)
   await phonePage(p,21)
   await shellLocked(p)
   return
 }
 await run.waitFor({state:'attached'})
 await tap(p,190,646)
 await phonePage(p,8)
 await appPage(p,'shell')
}
export async function showCode(p){
 await mode(p,'laptop')
 await session(p,9)
 await command(p,'menu')
 await command(p,'open')
 await panel(p,'qr')
 assert.equal(await p.locator('#viewport').getAttribute('data-session'),'9')
 await shellLocked(p)
}
export async function install(p,{typed=true,touch=false,edit=false}={}){
 const at=n=>phonePage(p,n)
 const hit=(x,y)=>tap(p,x,y,touch)
 await mode(p,'phone')
 await at(0)
 const start=await glass(p,'phone',.55,.902)
 const end=await glass(p,'phone',.55,.57)
 if(touch){
   const client=await p.context().newCDPSession(p)
   const move=(type,point)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:point?[{x:point[0],y:point[1],id:1}]:[]})
   try{await move('touchStart',start);await move('touchMove',end);await move('touchEnd')}
   finally{await client.detach()}
 }else{
   await p.mouse.move(...start);await p.mouse.down()
   await p.mouse.move(...end,{steps:6});await p.mouse.up()
 }
 await at(1)
 await hit(195,760);await at(2)
 if(typed){
   await hit(190,764);await at(3)
   await p.keyboard.type('sudolo.co');await p.keyboard.press('Enter')
 }else await hit(60,184)
 await at(4);await appPage(p,'install')
 assert.equal(await handset(p).evaluate(()=>innerHeight),670)
 await hit(111,762);await at(5)
 await hit(194,321);await at(6)
 await hit(180,671);await at(7)
 if(edit){
   await p.keyboard.press('Backspace')
   await p.keyboard.type('o')
   await hit(321,297)
   await p.locator('#phone-actions button[data-action="17"]').filter({hasText:'off'}).waitFor({state:'attached'})
   await hit(321,297)
   await p.locator('#phone-actions button[data-action="17"]').filter({hasText:'on'}).waitFor({state:'attached'})
 }
 await hit(342,94);await at(1)
 await hit(324,761);await at(8);await appPage(p,'unpaired')
 assert.equal(await handset(p).evaluate(()=>innerHeight),752)
 await appTap(p,'Pair a computer');await appPage(p,'pair')
}
export async function scan(p,{camera=true}={}){
 await appTap(p,'Pair via QR Code')
 if(camera){
   await phonePage(p,9)
   await tap(p,190,447)
 }
 await appPage(p,'enroll');await phonePage(p,8)
}
export async function request(p){
 await appTap(p,'Create passkey')
 await phonePage(p,11)
 await tap(p,190,724)
 await phonePage(p,13)
 await panel(p,'verify')
 assert.equal(await p.locator('#viewport').getAttribute('data-session'),'9')
 await shellLocked(p)
 await tap(p,190,683);await mode(p,'laptop')
}
export async function approveHost(p,{alerts=true}={}){
 await command(p,'accept')
 await panel(p,'paired')
 await session(p,10)
 await shellLocked(p)
 assert.match(await p.innerText('#system'),/forward=false/)
 await command(p,'read');await mode(p,'phone')
 await phonePage(p,16);await tap(p,191,555)
 await phonePage(p,8);await appPage(p,'alerts')
 await appTap(p,'Enable Notifications')
 await phonePage(p,14)
 await tap(p,190,alerts?447:500)
 await phonePage(p,8);await session(p,3);await appPage(p,'pending')
 await handset(p).waitForFunction(()=>document.querySelector('[data-rune-a11y]')?.innerText.includes('loco toggle --forward true'))
 assert(!(await handset(p).locator('[data-rune-a11y]').innerText()).includes('Remote sudo disarmed'))
 await shellLocked(p)
}
export async function setup(p,options={}){
 await showCode(p)
 await command(p,'read')
 await install(p,options)
 await scan(p)
 await request(p)
 await approveHost(p,options)
 console.log('Swipe, Safari, Share, Add, Rune, QR, guest pairing, separate approval and alerts verified')
}
