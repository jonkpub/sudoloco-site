// Check the independent website with page scripts off. Follow the same URLs
// on the local preview and on a published static-asset version.
import assert from 'node:assert/strict'
import {open,origin,address,directory} from './browser.mjs'

const routes=['/','/about/','/docs/','/docs/macos/','/docs/linux/',
  '/docs/troubleshooting/','/developers/','/developers/cli/','/security/']
const widths=[280,320,355,360,375,390,414,480,481,568,640,730,731,768,820,850,851,900,1024,1280,1440,1920]
const browser=await open()
try{
 const reader=await browser.newPage({javaScriptEnabled:false,reducedMotion:'reduce'})
 const requests=new Set(),links=new Set(),titles=new Set(),ids=new Map()
 const broken=[]
 reader.on('request',r=>requests.add(r.url()))
 reader.on('response',r=>{if(r.status()>=400)broken.push([r.status(),r.url()])})
 for(const path of routes){
   const response=await reader.goto(new URL(path,origin).href)
   assert.equal(response.status(),200,path)
   assert.equal(new URL(reader.url()).pathname,path)
   const info=await reader.evaluate(async()=>{
     for(const img of document.images){img.loading='eager';await img.decode()}
     return {
       title:document.title,
       summary:document.querySelector('meta[name=description]')?.content,
       ids:[...document.querySelectorAll('[id]')].map(el=>el.id),
       headings:document.querySelectorAll('main > * h1,main > h1').length,
       active:document.querySelector('.masthead [aria-current=page]')?.getAttribute('href'),
       outline:[...document.querySelectorAll('.outline a')].map(a=>a.hash.slice(1)),
       sections:[...document.querySelectorAll('.manual article section')].map(s=>s.id),
       links:[...document.links].map(a=>a.href),
       engines:document.querySelectorAll('iframe,canvas,video,script[src],link[rel=preload]').length,
     }
   })
   assert(info.title.includes('SudoLoco')&&info.summary,path)
   assert(!titles.has(info.title),path)
   titles.add(info.title)
   assert.equal(info.headings,1,path)
   assert.equal(info.engines,0,path)
   assert.equal(info.active,path==='/'?'/':`/${path.split('/')[1]}/`,path)
   assert.deepEqual(info.outline,info.sections,path)
   assert.equal(new Set(info.ids).size,info.ids.length,`duplicate ID on ${path}`)
   ids.set(path,new Set(info.ids))
   for(const url of info.links)links.add(url)
   await reader.emulateMedia({media:'print'})
   assert.equal(await reader.locator('.masthead:visible,aside:visible,footer:visible,.sample button:visible').count(),0,path)
   if(path==='/'){
     assert.equal(await reader.locator('.answers p:visible').count(),3)
     assert.equal(await reader.locator('.questions details p:visible').count(),4)
   }
   await reader.emulateMedia({media:'screen'})
   for(const width of widths){
     await reader.setViewportSize({width,height:width<731?812:900})
     const small=width<=800
     const menu=reader.locator('.masthead .contents')
     assert.equal(await menu.isVisible(),small)
     if(small){
       await menu.click()
       await reader.waitForSelector('#directory:popover-open')
     }
     const errors=await reader.evaluate(()=>{
       const bad=[]
       const header=document.querySelector('.masthead')
       if(document.documentElement.scrollWidth>innerWidth)bad.push('horizontal overflow')
       for(const link of header.querySelectorAll('a')){
         const r=link.getBoundingClientRect()
         const point=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
         if(r.left<0||r.right>innerWidth||r.height<40||!link.contains(point))bad.push(link.href)
       }
       for(const pre of document.querySelectorAll('pre')){
         if(pre.scrollWidth>pre.clientWidth)bad.push('clipped command')
       }
       return bad
     })
     if(small)await reader.keyboard.press('Escape')
     assert.deepEqual(errors,[],`${path} at ${width}px: ${errors}`)
   }
 }
 assert.deepEqual(broken,[])
 for(const url of links){
   const u=new URL(url)
   if(u.origin!==new URL(origin).origin){
     assert.equal(u.protocol,'https:')
     continue
   }
   if(u.href===address)continue
   assert(ids.has(u.pathname),`No route for ${url}`)
   if(u.hash)assert(ids.get(u.pathname).has(u.hash.slice(1)),`No target for ${url}`)
 }
 // The decode pass above deliberately loads every still, even in hidden chapters.
 const readingAsset=/^\/(?:(?:reading|operator)\.css|icon\.png|art\/(?:left|right)\.webp|guide\/[\w-]+\.webp|guide\/field\/(?:openmono-[4567]00\.woff2|(?:desk|phone|terminal|pending|draft|approved|declined|replied)-(?:on|off)\.webp|(?:neon|dialring|sky|tequila|taco|sombrero|pour)\.svg|(?:sudopapi|streaks|operator|railway)\.webp))$/
 for(const url of requests){
   const u=new URL(url)
   assert.equal(u.origin,new URL(origin).origin)
   assert(routes.includes(u.pathname)||readingAsset.test(u.pathname),url)
 }
 console.log(`${routes.length} static pages, ${routes.length*widths.length} layouts and ${links.size} destinations. No demo payloads or third-party requests.`)

 for(const width of [390,1280]){
   await reader.setViewportSize({width,height:844})
   await reader.goto(origin)
   await reader.keyboard.press('Tab')
   assert(await reader.locator('.skip').evaluate(a=>a.matches(':focus-visible')))
   await reader.keyboard.press('Enter')
   assert(await reader.locator('main').evaluate(m=>document.activeElement===m))
   const neon=reader.getByRole('link',{name:'Answer the neon phone in the window'})
   const handset=reader.getByRole('img',{name:/chimpanzee holds an orange receiver/})
   assert.equal(await neon.getAttribute('href'),'#train')
   assert.equal(await handset.count(),0)
   await reader.getByRole('checkbox',{name:'Hold the phone'}).focus()
   await reader.keyboard.press('Space')
   assert.equal(await neon.count(),0)
   assert.equal(await handset.count(),1)
   await reader.keyboard.press('Space')
   assert.equal(await handset.count(),0)
   assert.equal(await neon.count(),1)
   await reader.locator('.phone').click()
   await reader.locator('#zoom-activity:popover-open').waitFor()
   await reader.keyboard.press('Escape')
   assert.equal(await reader.locator(':popover-open').count(),0)
   await reader.locator('#questions details').first().locator('summary').click()
   assert.equal(await reader.locator('#questions details[open]').count(),1)
   const radio=reader.locator('[name=decision]')
   await radio.nth(1).focus()
   for(const [key,choice] of [['ArrowLeft','approve'],['ArrowRight','reply'],['ArrowRight','decline']]){
     await reader.keyboard.press(key)
     assert.equal(await reader.locator('[name=decision]:checked').getAttribute('value'),choice)
     assert.deepEqual(await reader.locator('.answers p:visible').evaluateAll(ps=>ps.map(p=>p.className)),[choice])
   }
   await reader.getByRole('link',{name:/Set up your own devices/}).click()
   await reader.waitForURL('**/#devices')
   await reader.locator('#devices a[href="/docs/"]').click()
   await reader.waitForURL('**/docs/')
   await reader.locator('.outline a[href="#pair"]').click()
   assert(await reader.locator('#pair h2').evaluate(h=>{
     const r=h.getBoundingClientRect(),head=document.querySelector('.masthead').getBoundingClientRect()
     return r.top>head.bottom&&r.bottom<innerHeight
   }),'the sticky navigation must clear the target')
   await reader.getByRole('button',{name:'Enlarge Pairing screen'}).click()
   await reader.getByRole('button',{name:'Close enlarged screen'}).click()
   assert.equal(await reader.locator(':popover-open').count(),0)
   await directory(reader)
   await reader.locator('.masthead [href="/developers/"]').click()
   await reader.waitForURL('**/developers/')
   await reader.locator('.shortcuts a[href="/developers/cli/"]').click()
   await reader.waitForURL('**/developers/cli/')
   await reader.locator('.outline [href="#revoke"]').click()
   assert.equal(new URL(reader.url()).hash,'#revoke')
   await reader.locator('.colophon [href="#top"]').click()
   assert.equal(await reader.evaluate(()=>scrollY),0)
 }
 console.log('Keyboard sample decisions, skip link, screen zoom, FAQ, pairing jump, CLI and back to top passed with page scripts off.')
 await reader.close()

 // Only the known legacy camera bookmarks can trigger a room load.
 const page=await browser.newPage({reducedMotion:'reduce'})
 // Inspect redirects without booting eleven separate Linux guests.
 await page.route('**/*',r=>r.request().isNavigationRequest()||r.request().resourceType()==='stylesheet'
   ?r.continue():r.abort())
 for(const hash of ['#example','#questions','#phone-extra','#other']){
   await page.goto(origin+hash)
   assert.equal(page.url(),origin+hash)
 }
 for(const view of ['window','floor','laptop','phone','Rowan','couch','sink','mobile','art','book','kitchen']){
   // Test both a hash change on the homepage and a fresh visit to a saved URL.
   if(view!=='window')await page.goto('about:blank')
   await page.goto(origin+'#'+view,{waitUntil:'commit'})
   await page.waitForURL(address+'#'+view)
   assert.equal(await page.locator('.site-nav a').getAttribute('href'),'/')
 }
 console.log('Print layout and all eleven legacy Rain Room camera URLs passed.')
}finally{await browser.close()}
