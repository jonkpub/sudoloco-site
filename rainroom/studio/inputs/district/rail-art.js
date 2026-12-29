import {paint} from './kit.js'
import {tube,label} from './glass.js'

const ink='#10131d',cream='#ffdd96',pink='#ff4778',mint='#58eee2'
function fill(q,d,color=ink){
 q.fillStyle=color
 q.fill(new Path2D(d))
}
function dot(q,x,y,r,c){
 q.beginPath();q.arc(x,y,r,0,Math.PI*2);q.fillStyle=c;q.fill()
}

// The cap, ears and curled tail give the steel sign its silhouette.
// A crescent moon on the conductor’s cap marks the midnight service.
export function nightcat(){
 return paint(1480,560,q=>{
  fill(q,'M83 355Q-17 186 133 118L217 70 288 25 422 38 496 105 672 77 1108 83Q1381 92 1414 249L1374 327 1417 372 1325 461 484 458Q340 589 182 480Z')
  tube(q,'M167 394A176 176 0 1 1 489 237 M133 391Q77 370 80 310 M468 139Q604 97 730 112L1091 105Q1245 101 1294 144',mint,9)
  tube(q,'M71 291Q25 231 110 168M51 188L86 148 M53 150L99 113',pink,9)
  const head='M203 382C130 357 126 261 181 223L164 99 284 163Q341 140 406 162L503 77 498 226C558 298 502 398 384 414L287 414Z'
  fill(q,head);tube(q,head,cream,13)
  tube(q,'M198 189L192 148 233 179M441 172L483 131 476 187',pink,9)
  tube(q,'M207 274Q246 235 288 271M374 258Q407 227 443 262',mint,10)
  tube(q,'M395 256Q383 305 411 302Q437 287 419 250Z',mint,10)
  tube(q,'M314 301L346 299 331 318Z M331 319Q313 353 286 327M331 319Q349 353 378 325',pink,9)
  tube(q,'M228 309L122 295M230 323L141 344M442 304L539 278M437 321L545 330',cream,8)
  const cap='M236 174L181 109Q260 30 388 31L472 79 434 139 467 157Q372 237 236 174Z'
  fill(q,cap);tube(q,cap,mint,11)
  tube(q,'M240 174Q317 131 433 139 M354 64A28 28 0 1 0 383 108Q347 105 354 64',cream,9)
  tube(q,'M203 380Q335 451 477 383L452 423Q358 476 223 421Z M447 424Q562 445 623 387L602 431 643 464Q513 482 447 424',pink,12)
  tube(q,'M302 448A32 32 0 1 0 364 448 M316 469H350M333 469V484',cream,9)
  // End of the line curls back over itself like the tail of a sleeping cat.
  tube(q,'M681 445Q924 479 1280 445C1450 427 1496 210 1343 183C1216 164 1238 344 1335 316Q1387 305 1354 248Q1306 226 1315 278',mint,15)
  tube(q,'M1370 389L1398 410M1404 350L1435 364M1411 306L1444 305',cream,10)
  label(q,'夜猫線',891,225,198,605,cream,'"Hiragino Sans",sans-serif')
  label(q,'NIGHTCAT',911,383,93,521,pink)
  tube(q,'M554 165V232 M525 197H582 M1193 296V353M1166 324H1220',pink,9)
 },true)
}

// Shared family of silver carriages, with different riders, blinds and lit bays.
export function carriage(k){
 return paint(1536,256,(q,w,h)=>{
  function rect(c,x,y,a,b,r=0){
   q.fillStyle=c;q.beginPath();q.roundRect(x,y,a,b,r);q.fill()
  }
  rect(ink,0,0,w,h)
  rect('#999ca3',5,6,w-10,235,7)
  for(const [y,dy,color] of [[10,5,'#e7e3d6'],[19,3,ink],[148,14,'#b33859'],[153,2,'#ffac89'],[170,4,ink],[212,3,'#dfddd8'],[218,17,'#343944']])rect(color,6,y,w-12,dy)
  for(let i=0;i<6;i++)rect('#474956',7,182+4*i,w-14,1)
  for(let i=0;i<13;i++){
   q.save();q.translate(19+i*116,0)
   const door=i%4===0
   if(door){
    rect(ink,0,26,107,209,5);rect('#636673',4,30,99,197,4)
    for(const x of [6,56]){
     rect('#a5a6aa',x,31,45,192,3);rect(ink,x+3,49,39,100,9)
     rect('#e8ceb3',x+7,54,31,89,7)
     rect('#ad3559',x,163,45,9)
    }
    rect('#fff1cc',32,13,46,9)
   }else{
    rect(ink,0,34,108,103,8)
    q.save();q.beginPath();q.roundRect(5,40,98,91,5);q.clip()
    const amber=(i+k*5)%3
    rect(amber?'#dfc7a6':'#a5bcc6',4,39,100,95)
    rect(amber?'#ffecba':'#d7fcff',4,40,100,8)
    for(let a=20;a<102;a+=42){
     rect('#4b4845',a-1,47,2,16)
     q.strokeStyle='#4b4845';q.lineWidth=2;q.beginPath();q.arc(a,69,6,0,7);q.stroke()
    }
    // Seated commuters, and a cat sneaking the late train home.
    for(const [x,hash] of [[27,5*i+k],[74,i+4*k]]){
     if(hash%5===2)continue
     const y=hash%4===1?77:96
     const coat=hash%3===1?'#2d3344':ink
     dot(q,x,y,13,coat)
     if(hash%8===3)fill(q,'M'+(x-13)+' '+y+'l-2 -22 15 13 15 -13 -2 22Z',coat)
     if(hash%7===2)rect(ink,x-11,y-2,26,32,6)
     rect(coat,x-18,y+11,36,46,10)
    }
    fill(q,'M26 40H51L7 124H-17ZM60 40H69L23 127H14Z','#ffffff33')
    q.restore()
   }
   q.restore()
  }
  rect(ink,744,18,146,29,3)
  q.font='bold 21px "Hiragino Sans",sans-serif';q.fillStyle=cream;q.textAlign='center'
  q.fillText('環状  夜猫線',817,40)
  rect(ink,960,177,115,33,6);q.fillStyle='#f8e1cf';q.fillText('NC • 0'+(k+1),1017,202)
  tube(q,'M295 189H354C356 166 329 172 345 182M323 190Q314 214 381 207Q438 229 438 190L434 165L416 180L398 176L381 164L379 186L360 192',pink,4)
 })
}
export function cabFace(tail){
 return paint(384,384,(q,w,h)=>{
  q.fillStyle=ink;q.fillRect(0,0,w,h)
  fill(q,'M14 214H370V353H14Z','#777887')
  fill(q,'M20 69Q190 31 364 69L351 222Q163 259 33 222Z','#373f4f')
  fill(q,'M52 194L41 76 194 62 106 199Z M218 66L264 69 173 208 132 205Z','#555c67')
  fill(q,'M190 53H204V237H190Z M50 169L135 213H48Z M313 171L326 217H245Z')
  q.fillStyle=cream;q.textAlign='center';q.font='900 36px "Hiragino Sans",sans-serif'
  q.fillText('夜猫線  00:01',192,47)
  tube(q,'M26 239L193 294 356 239 M25 269L193 315 356 269',pink,7)
  for(const x of [70,313]){
   dot(q,x,302,32,ink);dot(q,x,302,23,tail?'#ff3a5a':'#fffbe2')
  }
  fill(q,'M135 344H249V379H135Z')
 })
}
