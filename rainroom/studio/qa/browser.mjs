// All release probes use the same browser, live assets and scheduler. Override
// RAINROOM_CITY, STUDIO_URL, and CHROME to use a different checkout or host.
import {createRequire} from 'node:module'
import {studio,city} from '../sources.mjs'
import {resolve} from 'node:path'
export {studio,city}
export const labs=createRequire(resolve(city,'package.json'))
export const {chromium}=labs('playwright')
export const address=process.env.STUDIO_URL||'http://127.0.0.1:52930/'
export const open=()=>chromium.launch({executablePath:process.env.CHROME,args:[
  '--enable-unsafe-swiftshader','--enable-experimental-web-platform-features'
]})
export async function controlClock(p){
 await p.route('**/site.js',async route=>{
   const response=await route.fetch()
   const src=await response.text()
   if(!src.includes('requestAnimationFrame(frame)')||!src.includes('ready=true'))throw Error('Studio scheduler changed')
   const body=src.replaceAll('requestAnimationFrame(frame)','window.nextFrame=frame')
    .replace('ready=true','window.take={c,s,j,choose,read,state,pose,reset};ready=true')
   await route.fulfill({response,body})
 })
}

// The primary experience contains no navigation bar. These exercise the
// real focus/resize path used when the visitor asks for the cream guide.
export async function notes(page){
 if(!await page.locator('body').evaluate(b=>b.hasAttribute('data-guide')))await page.click('#notes')
 await page.waitForSelector('#return',{state:'visible'})
}
export async function leaveNotes(page){
 await page.click('#resume')
 await page.waitForSelector('#notes',{state:'visible'})
}
export async function visit(page,destination){
 await notes(page)
 const menu=page.locator(`#activities [data-view="${destination}"]`)
 if(await menu.count()){
   if(!await menu.isVisible())await page.click('#explore')
   await menu.click()
 }else await page.click(`.bar [data-view="${destination}"]`)
 await page.waitForSelector('#notes',{state:'visible'})
}

// Locate an actual UV on a moving 3D display. Input checks also ensure
// invisible HUD elements never steal a press meant for a device.
export async function glass(page,id,u,v){
 return page.evaluate(([id,u,v])=>{
   const r=document.querySelector('#viewport>canvas').getBoundingClientRect()
   let best=Infinity,point
   const check=(x,y)=>{
     const h=window.displayHit(x,y)
     if(h?.id!==id)return
     const err=(h.u-u)**2+(h.v-v)**2
     if(err<best){point=[x,y];best=err}
   }
   // Use local UV derivatives when the centre ray is on the display.
   // Real mesh raycasts verify the answer after every refinement. Off-axis
   // shots and the phone on the desk can still use the wider search below.
   let X=r.left+r.width*.5,Y=r.top+r.height*.5
   for(let n=0;n<6;n++){
     const a=window.displayHit(X,Y),b=window.displayHit(X+1,Y),c=window.displayHit(X,Y+1)
     if(a?.id!==id||b?.id!==id||c?.id!==id)break
     const A=b.u-a.u,B=c.u-a.u,C=b.v-a.v,D=c.v-a.v,det=A*D-B*C
     if(Math.abs(det)<1e-10)break
     X+=(D*(u-a.u)-B*(v-a.v))/det
     Y+=(A*(v-a.v)-C*(u-a.u))/det
     check(Math.round(X),Math.round(Y))
     if(best<.002**2)break
   }
   if(best>.005**2){
     for(let y=r.top;y<r.bottom;y+=17)for(let x=r.left;x<r.right;x+=17)check(x,y)
     for(const jump of [4,1]){
       if(!point)break
       const [cx,cy]=point
       for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++)check(cx+i*jump,cy+j*jump)
     }
   }
   if(best>.008**2)throw Error(`Mesh UV inaccessible ${id} ${u},${v}, error ${Math.sqrt(best)}`)
   const node=document.elementFromPoint(...point)
   if(!node?.matches('#viewport>canvas'))throw Error(`${id} ${u},${v} blocked by ${node?.id||node?.tagName}`)
   return point
 },[id,u,v])
}

export const mode=(p,name)=>p.waitForFunction(key=>document.querySelector('#viewport').dataset.mode===key,name)
export const session=(p,n)=>p.waitForFunction(id=>document.querySelector('#viewport').dataset.session===String(id),n)
