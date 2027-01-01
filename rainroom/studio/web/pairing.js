// Only the public, single-use label and comparison strings cross the VM
// boundary. Site credentials, the invitation and PairAck stay inside Linux.
// Input to the daemon's decision socket must be the fingerprint it issued.
const CARD=1,CONNECTING=2,MATCH=3,CONSENT=4,PAIRED=5,REFUSED=6,STALE=7
const digits=/^[0-9a-f]{64}$/
const labelPattern=/^ROOM:[0-9A-F]{12}:[0-9A-F]{16}$/
const lines=value=>value.toUpperCase().match(/.{16}/g)?.map(x=>x.match(/.{4}/g).join(' '))||[]
const root={user:'root'}
const host='/usr/local/bin/host'
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))

export function companion({computer,machine,blood,device,monitor,choose,active,mark,session,verified}){
 const doc=computer.contentDocument
 const template=document.getElementById('companion')
 const content=doc.importNode(template.content,true)
 const bar=doc.querySelector('#topbar .tb-left')
 if(!bar)throw Error('Missing guest menu bar')
 bar.append(content.querySelector('#loco-menu'))
 doc.body.append(content)
 const $=id=>doc.getElementById('loco-'+id)
 const panel=$('panel'),options=$('options'),menu=$('menu'),qr=$('qr')
 const buttons=['copy','new','read','decline','accept']
 const scanner=document.createElement('canvas')
 scanner.width=scanner.height=320
 const lens=scanner.getContext('2d',{willReadFrequently:true})
 const current=()=>!closed&&computer.contentDocument===doc
 const call=(op,input)=>machine.exec(host,[op],{...root,input})
 const now=()=>performance.now()
 let discovered=false,closed=false,stage=0,since=0,timer,server,busy=false
 let label='',copy='',candidate,hostPrint='',phonePrint='',failure=''
 let scanId=0,hover,view='',expiresAt=0
 const remaining=()=>blood.pair_seconds(stage,now()-since)
 const countdown=()=>`${remaining()}s to confirm on the laptop`
 function move(event,proof=false){
   const prev=stage
   stage=blood.pair_step(stage,event,now()-since,proof)
   if(stage!==prev){
     if(stage===CARD||stage===CONNECTING)since=now()
     menu.toggleAttribute('data-attention',stage===MATCH)
     menu.dataset.stage=String(stage)
     $('open').textContent=stage===PAIRED?'Paired Phone…':stage===MATCH?'Review Pairing…':'Pair Phone…'
     mark()
   }
   return stage===event&&stage!==prev
 }
 function contentFor(kind,title,note,info,show){
   view=kind
   $('title').textContent=title
   $('note').textContent=note
   $('state').textContent=info
   $('code').hidden=kind!=='verify'
   $('code').textContent=kind==='verify'?lines(hostPrint).join('\n'):''
   qr.hidden=kind!=='qr'
   for(const id of buttons)$(id).hidden=!show.includes(id)
   panel.hidden=false
   panel.dataset.view=kind
   closeMenu()
   if(active('laptop')&&doc.activeElement?.closest('#loco-options,#loco-panel')){
     // A new request must never put keyboard focus on the affirmative choice.
     $('close').focus({preventScroll:true})
   }
 }
 function closeMenu(){
   options.hidden=true
   menu.setAttribute('aria-expanded','false')
 }
 function clearCode(){
   device.event(202)
   label=copy=''
   ++scanId
   qr.querySelector('path').removeAttribute('d')
 }
 function lose(msg){
   if(!current()||stage===PAIRED)return
   clearTimeout(timer)
   const started=!!candidate
   failure=msg
   move(REFUSED)
   clearCode()
   if(started)device.event(211)
   candidate=null
   phonePrint=hostPrint=''
   contentFor('retry',msg,'Pairing is still off. Make a new code to start again.','Unkernel · Private session',['new','read'])
 }
 function tick(){
   clearTimeout(timer)
   if(!current()||stage<CARD||stage>MATCH)return
   const n=remaining()
   if(!n){
     if(candidate)abort('Pairing expired')
     else lose('Code expired')
     return
   }
   if(stage===MATCH)$('state').textContent=countdown()
   if(stage===CARD&&view==='qr'&&now()>=expiresAt){
     $('state').textContent=`Unkernel · ${label.slice(5,17)} · ${Math.ceil(n/60)} min left`
   }
   timer=setTimeout(tick,stage===CARD?Math.min(n,30)*1000:1000)
 }
 function showCard(){
   contentFor('qr','Pair a phone','In SudoLoco on the phone, choose Pair a computer, then scan this code.','',['copy','read'])
   tick()
 }
 function showVerification(){
   contentFor('verify','Pair Rowan’s phone?','Compare all four lines with the phone. If anything differs, decline this request.',countdown(),['decline','accept'])
   tick()
 }
 function pairedStatus(){
   const rules=session()
   const text=rules===5?'Forwarding on':rules===4?'Checking forwarding…':
     rules===7?'Guest unavailable':rules===3?'Forwarding off · Review in Activity':'Forwarding off'
   return `${text} · 1 paired peer`
 }
 function showPaired(){
   contentFor('paired','Rowan’s phone','This phone is paired with Unkernel over iroh.',pairedStatus(),['read'])
 }
 async function makeCard(){
   if(busy||!current())return
   if(stage===PAIRED){showPaired();return}
   if(stage===MATCH){showVerification();return}
   if(stage===CARD&&remaining()){showCard();return}
   if(stage===CONNECTING||stage===CONSENT){panel.hidden=false;closeMenu();return}
   if(stage===CARD)lose('Code expired')
   busy=true
   contentFor('starting','Pair a phone','Creating a single-use code inside Linux…','Unkernel',[])
   try{
     server??=await machine.spawn(host,['listen'],root)
     if(!current())return
     const r=await call('card')
     if(!current())return
     const [publicLabel,bits]=r.stdout.trim().split(' ')
     const size=Math.sqrt(bits?.length||0)
     if(r.exitCode||!labelPattern.test(publicLabel)||!/^[01]+$/.test(bits)||size!==25)throw Error()
     label=publicLabel
     // Inline paths survive both the drawable shadow tree and the SVG
     // foreignObject fallback. A canvas inside either can lose its pixels
     // while a native menu is hidden.
     let path=''
     for(let i=0;i<bits.length;i++)if(bits[i]==='1')path+=`M${4+i%size} ${4+Math.floor(i/size)}h1v1h-1Z`
     qr.querySelector('path').setAttribute('d',path)
     if(!move(CARD))throw Error()
     expiresAt=0
     device.event(201)
     showCard()
     if(active('phone'))scheduleScan()
   }catch{if(current())lose('Code unavailable')}
   finally{busy=false}
 }
 function image(){
   if(!current()||panel.hidden||qr.hidden||view!=='qr'||stage!==CARD)return monitor
   const {x,y,width,height}=qr.getBoundingClientRect()
   if(width<200||height<200)return monitor
   lens.imageSmoothingEnabled=false
   lens.drawImage(monitor,Math.round(x+width/2)-160,Math.round(y+height/2)-160,320,320,0,0,320,320)
   return scanner
 }
 async function read(){
   if(!current()||stage!==CARD||!active('phone')||device.page()!==10)return
   const scan=++scanId,code=label
   const alive=()=>scan===scanId&&current()&&active('phone')&&device.page()===10&&code===label&&stage===CARD
   try{
     await Promise.all([import('./jsQR.js'),delay(matchMedia('(prefers-reduced-motion: reduce)').matches?90:735)])
     if(!alive())return
     if(!remaining()){tick();return}
     if(image()!==scanner){device.say('Show the code on the laptop first');return}
     const pixels=lens.getImageData(0,0,320,320)
     const data=globalThis.jsQR(pixels.data,320,320,{inversionAttempts:'dontInvert'})?.data
     if(!data||data!==code){device.say('Code out of view. Try scanning again.');return}
     if(alive())device.event(206)
   }catch{if(alive())device.say('Can’t read this code. Try the pairing link.')}
 }
 function scheduleScan(){if(active('phone')&&device.page()===10&&stage===CARD)read()}
 function cancelScan(){++scanId}
 async function answer(c,yes){
   if(c!==candidate||!current()||c.sent||!digits.test(hostPrint))return
   c.sent=true
   clearTimeout(timer)
   try{
     const r=await call(yes?'accept':'reject',hostPrint+'\n')
     if(r.exitCode)throw Error()
   }catch{if(current()&&c===candidate)lose('Pairing stopped')}
 }
 function abort(reason){
   const c=candidate
   if(!current()||!c||stage===CONSENT||stage===PAIRED||c.cancelled)return
   c.cancelled=reason
   move(REFUSED)
   clearTimeout(timer)
   contentFor('stopping',reason,'Closing this request in Linux…','Unkernel',[])
   if(hostPrint)answer(c,false)
 }
 async function connect(){
   if(!current()||candidate||!label||!active('phone')||device.page()!==12||!move(CONNECTING,true)){
      failure='Code expired'
      device.event(211)
      return
   }
   const c=candidate={sent:false,cancelled:''}
   failure=''
   contentFor('connecting','Checking the phone','Waiting for both fingerprints…','Unkernel',[])
   tick()
   try{
     const result=call('request').catch(()=>null)
     const comparison=await Promise.race([call('compare'),result.then(()=>null)])
     if(!current()||candidate!==c)return
     if(!comparison||comparison.exitCode)throw Error()
     const [a,b,...rest]=comparison.stdout.trim().split('\n')
     if(!digits.test(a)||!digits.test(b)||rest.length)throw Error()
     hostPrint=b;phonePrint=a
     if(!c.cancelled&&move(MATCH,a===b)){
        device.event(209)
        showVerification()
     }else{
        c.cancelled||=a===b?'Pairing expired':'Codes differ'
        await answer(c,false)
     }
     const done=await result
     if(!current()||candidate!==c)return
     if(c.cancelled||stage!==CONSENT||done?.exitCode!==0||done.stdout.trim()!=='paired')throw Error()
     const check=await call('linked')
     if(!current()||candidate!==c)return
     const receipt=/^paired (armed|local)$/.exec(check.stdout.trim())
     if(check.exitCode||!receipt||!move(PAIRED,true))throw Error()
     clearTimeout(timer)
     candidate=null
     phonePrint=hostPrint=''
     verified(receipt[1])
     device.event(210)
     clearCode()
     showPaired()
   }catch{
     if(current()&&candidate===c)lose(c.cancelled||'Pairing stopped')
   }
 }
 function accept(e){
   const c=candidate
   if(!current()||!active('laptop')||stage!==MATCH||!c||c.cancelled||panel.hidden||view!=='verify'||document.hidden)return
   if(!remaining()){abort('Pairing expired');return}
   if(!move(CONSENT,e&&digits.test(hostPrint)&&hostPrint===phonePrint))return
   contentFor('saving','Pairing phone','Waiting for Linux to confirm the new peer…','Unkernel',[])
   answer(c,true)
 }
 function hint(wanted){
   const tip=$('tip')
   if(!tip)return
   const show=!!wanted&&stage===0&&current()&&active('laptop')&&panel.hidden&&options.hidden&&!discovered
   if(tip.hidden===!show)return
   if(show){
     const box=menu.getBoundingClientRect()
     tip.style.left=`${Math.round(box.x+box.width/2)}px`
   }
   tip.hidden=!show
   menu.toggleAttribute('data-suggested',show)
 }
 function showMenu(){
   discovered=true;hint(false)
   if(!options.hidden){closeMenu();return}
   options.style.left=`${Math.round(menu.getBoundingClientRect().left)}px`
   options.hidden=false
   menu.setAttribute('aria-expanded','true')
   $('open').focus({preventScroll:true})
 }
 function action(node,trusted){
   if(!current()||!trusted||!active('laptop')||!node||node.disabled||node.closest('[hidden]'))return
   switch(node.id){
     case 'loco-menu':showMenu();break
     case 'loco-open':makeCard();break
     case 'loco-status':
       if(stage===PAIRED)showPaired()
       else if(stage>=CARD&&stage<=CONSENT)makeCard()
       else contentFor('status','Unkernel','No phone paired. You can check this in Terminal with sudo loco status.','Forwarding off',['new'])
       break
     case 'loco-close':panel.hidden=true;menu.focus({preventScroll:true});break
     case 'loco-copy':
       if(!remaining()){tick();break}
       copy=label
       $('state').textContent='Link copied to the Rain Room clipboard'
       expiresAt=now()+4200
       break
     case 'loco-read':choose('phone');break
     case 'loco-accept':accept(trusted);break
     case 'loco-decline':abort('Pairing declined');break
     case 'loco-new':makeCard();break
   }
 }
 const find=node=>node?.closest?.('#loco-companion button,#loco-menu')
 // A synthetic click sent into the Linux iframe is insufficient to approve
 // anything. The outer mesh dispatches a separate, matched press and release.
 doc.addEventListener('click',e=>{if(e.isTrusted)action(find(e.target),true)},true)
 doc.addEventListener('pointerdown',e=>{if(!e.target.closest?.('#loco-menu,#loco-options'))closeMenu()},true)
 doc.addEventListener('keydown',e=>{
   if(!active('laptop')||e.ctrlKey||e.shiftKey||e.altKey||e.metaKey)return
   if(e.key==='Escape'&&(!options.hidden||!panel.hidden)){
     e.preventDefault();e.stopImmediatePropagation()
     if(!options.hidden)closeMenu()
     else panel.hidden=true
     menu.focus({preventScroll:true})
   }
   if(!options.hidden&&['ArrowDown','ArrowUp'].includes(e.key)){
     e.preventDefault();e.stopImmediatePropagation()
     $(doc.activeElement===$('open')?'status':'open').focus({preventScroll:true})
   }
 },true)
 return {
   hint,
   focusMenu(){
     if(!active('laptop')||!current())return
     hint(false)
     if(!panel.hidden)$('close').focus({preventScroll:true})
     else menu.focus({preventScroll:true})
   },
   press(node){hint(false);const target=find(node);return target?{target,view,stage,since}:null},
   release(p,node,trusted){
     if(!p||p.target!==find(node)||p.view!==view||p.stage!==stage||p.since!==since)return
     action(p.target,trusted)
   },
   hover(node){
     const next=find(node)
     if(hover===next)return
     hover?.removeAttribute('data-hover')
     next?.setAttribute('data-hover','')
     hover=next
   },
   scan:read,visible:scheduleScan,leave:cancelScan,image,connect,
   sync(){if(current()&&view==='paired'&&stage===PAIRED)$('state').textContent=pairedStatus()},
   abort(){abort('Pairing cancelled')},
   paste(){return copy&&copy===label&&remaining()?copy:''},
   host(){return label.slice(5,17)},
   valid(){return stage===CARD&&remaining()>0},
   fields(){
     const rows=lines(phonePrint)
     return {'@code0':rows[0],'@code1':rows[1],'@code2':rows[2],'@code3':rows[3],
       '@remaining':countdown(),'@reason':failure||'Pairing stopped'}
   },
   stop(){closed=true;clearTimeout(timer);++scanId;candidate=null;label=copy=hostPrint=phonePrint=''}
 }
}