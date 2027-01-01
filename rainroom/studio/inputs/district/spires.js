import {paint,panel} from './kit.js'
import {tube,label} from './glass.js'

// Floating secondary tubes on the seven headquarters, mounted clear of the glass.
export function insignia(lot,d,width,roof,tint){
 const image=paint(1024,512,c=>{
  const hot='#ff4682',gold='#ffbf47',blue='#39cfff'
  const line=(p,col=tint,r=8)=>tube(c,p,col,r)
  const ring=(x,y,r,col)=>{const p=new Path2D();p.arc(x,y,r,0,Math.PI*2);line(p,col)}
  switch(d){
   case 0: // The GPU vending machine has sold out again.
    line('M123 34H827L913 111V328H123Z M838 40V123H907 M176 341V398 M211 341V398 M246 341V398 M281 341V398 M460 341V398 M495 341V398 M530 341V398 M565 341V398')
    for(const x of [319,687]){
     ring(x,184,118,tint);ring(x,184,25,gold)
     for(let k=0;k<7;k++){c.save();c.translate(x,184);c.rotate(k*.898);line('M22 4 Q82 -4 90 47 Q54 15 13 24');c.restore()}
    }
    c.translate(665,334);c.rotate(-.23);label(c,'SOLD OUT',0,0,91,570,hot)
    break
   case 1: // A winged courier.
    for(const s of [-1,1]){
     c.save();c.translate(512,24);c.scale(s,1)
     line('M0 228 Q165 121 400 58 Q371 123 262 164 L367 139 Q330 209 206 226 L293 224 Q241 278 157 272 L65 269',tint,12)
     c.restore()
    }
    line('M416 158L522 132L597 197L580 296L508 367L423 279Z M427 178L508 239L590 193',gold)
    label(c,'HERMES',512,418,95,590,tint)
    break
   case 2: // Infinite scroll dissolving into a hypnotic spiral.
    for(const x of [312,711]){
     const p=new Path2D()
     for(let j=0;j<180;j++)p.lineTo(x+Math.cos(j*.135)*j,193+Math.sin(j*.135)*j)
     line(p,tint,11)
    }
    line('M39 139L128 167 M484 187Q510 148 536 187 M894 167L986 139',hot)
    label(c,'KEEP SCROLLING',512,431,90,902,blue)
    break
   case 3:
    line('M108 220C35 353 216 411 267 323L377 112C423 15 261 -17 227 76L122 271C98 337 187 361 218 299L306 123',tint,16)
    for(const x of [167,279]){ring(x,163,53,gold);ring(x+15,156,15,hot)}
    label(c,'NEED HELP?',653,216,108,578,gold)
    line('M490 316H689L630 379L844 316H934',hot)
    break
   case 4:
    line('M87 273Q101 184 263 195Q311 59 498 112Q614 155 636 241Q745 340 766 184Q772 100 873 126L817 207Q898 173 952 234Q831 202 805 327Q608 456 294 351Q122 321 87 273Z',blue,12)
    ring(311,223,17,gold);line('M133 286Q211 314 298 272 M424 94Q401 2 332 38 M433 87Q509 -22 589 45')
    label(c,'DIVE DEEP',492,430,86,482,tint)
    break
   case 5:
    line('M32 361H993 M108 319H906 M206 305V154 M802 305V154 M130 177Q337 171 513 53Q698 168 897 177L747 219 M513 52V11',tint,11)
    label(c,'智谱',508,244,153,351,gold,'sans-serif')
    line('M213 415H388 M620 415H819 M465 415Q517 368 564 415Q512 466 465 415Z',hot)
    break
   case 6:
    for(const x of [157,865]){
     ring(x,179,82,tint);ring(x,179,36,gold)
     line('M'+x+' 267v76',blue,12)
    }
    line('M237 179C317 -98 436 440 509 181S681 375 781 179',hot,12)
    label(c,'NO MIDDLEMAN',512,402,94,719,tint)
  }
 },true)
 const badge=panel(lot,0,roof-width*.256,1.58,width,width/2,image,'After dark '+d)
 badge.rotation.z=[.04,0,-.042,.11,-.09,0,.064][d]
 badge.userData.tube=101+d
}
