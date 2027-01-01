import {paint,panel,flat,ink} from './kit.js'
import {tube,label} from './glass.js'

// Four avenues and the late train. These are one-off shop drawings, packed into
// one glass atlas so a whole block can share a single mesh and light circuit.
const ice='#15efff',mint='#6dffaf',lime='#c0ff42',pink='#ff3485',red='#ff3939',
 gold='#ffb135',plum='#ad65ff',milk='#fff2ad',blue='#367bff'
function drawing(c,id){
 const t=(d,h,w=10)=>tube(c,d,h,w)
 const ring=(x,y,r,h,w)=>{const p=new Path2D();p.arc(x,y,r,0,Math.PI*2);t(p,h,w)}
 const word=(s,y,h,size=90,w=424)=>label(c,s,256,y,size,w,h,'Arial, Hiragino Sans, sans-serif')
 const pair=fn=>{
  for(const side of [1,-1]){
   c.save();c.translate(256,0);c.scale(side,1);fn(side);c.restore()
  }
 }
 function sparks(h,...points){
  for(const [x,y,d] of points){
   c.save();c.translate(x,y);c.scale(d,d)
   t('M0 -1Q.12 -.1 .76 0Q.12 .1 0 1Q-.12 .1 -.76 0Q-.12 -.1 0 -1Z',h,.22)
   c.restore()
  }
 }
 switch(id){
  case 0: // Fugu fortune teller
   t('M115 201Q139 56 304 94Q370 101 405 154L456 109L433 200L462 274L391 244Q349 322 242 309Q120 324 115 201Z',gold)
   t('M132 147L90 105L148 115M192 95L188 50L235 86M295 89L335 48L330 103M183 300L145 333L159 280M305 302L329 349L267 307',pink)
   ring(192,161,27,ice);ring(188,155,8,milk)
   t('M120 232L62 208L86 244L71 270L133 252M278 206Q359 159 333 246Q310 271 278 206Z',pink)
   word('ふぐ占い',404,ice)
   break
  case 1: // Coffee brewed during a thunderstorm
   t('M111 144C25 141 33 38 154 66Q258 -5 322 69C440 10 488 141 375 131',plum)
   t('M250 65L171 174L243 154L206 236L337 118L261 135L299 65Z',gold,12)
   t('M101 204Q258 265 351 193Q351 333 249 338Q117 351 101 204Z M360 206C452 150 467 288 343 288M78 333Q228 385 404 319',ice)
   word('VOLT café',412,gold)
   break
  case 2: // A pair of extra long noodle whiskers
   pair(()=>{
    t('M0 87L47 95L132 32L125 141Q169 168 140 219L177 254L132 312L156 348',pink,11)
    t('M33 172Q79 128 105 175M0 195Q17 232 44 201',gold)
    t('M104 212C215 195 169 140 216 131M128 232Q191 217 206 287M42 232Q69 257 48 305M14 228Q29 250 13 305',ice,8)
   })
   t('M146 295Q245 327 368 292Q346 365 253 365Q166 364 146 295Z',gold)
   word('ねこ麺',423,pink,91,345)
   break
  case 3: // Demon dive bar
   pair(()=>{
    t('M0 116L65 109L166 42L129 158Q162 249 68 305L0 344',red,13)
    t('M33 183L99 149Q80 223 33 183Z M0 262L51 268L82 239L58 296L0 312',gold)
    t('M157 217L224 187L171 251L210 285L123 325',plum,8)
   })
   word('鬼 BAR',417,gold,102)
   break
  case 4: // Moon bath
   t('M276 51C83 48 75 305 289 296C350 292 394 248 396 187C259 320 135 127 276 51Z',gold,13)
   t('M57 299C125 237 204 420 307 324Q399 239 459 289 M80 341Q119 322 184 367M351 338Q396 296 451 337',ice,10)
   sparks(pink,[310,139,55],[391,79,25],[111,133,36])
   word('月の湯',419,ice)
   break
  case 5: // Eight ball eclipse
   ring(256,195,141,plum,13);ring(252,147,39,ice);ring(250,237,50,ice)
   t('M157 100C-132 175 233 404 438 298Q505 247 393 200M145 158Q55 190 131 233',pink,8)
   sparks(milk,[390,70,34],[109,317,30])
   word('POOL 8',417,pink)
   break
  case 6: // Terrestrial jellyfish
   t('M109 198C78 14 402 -1 399 198Q363 173 323 207Q285 176 243 210Q207 172 167 207Q142 188 109 198Z',ice,12)
   for(let i=0;i<6;i++){
    c.save();c.translate(136+45*i,218)
    t(i%2?'M0 0C56 41 -31 67 15 130':'M0 0C-45 63 25 60 -6 96',i%2?pink:plum,8)
    c.restore()
   }
   t('M179 145Q207 112 226 145M293 143Q316 119 331 142',gold)
   ring(81,128,15,mint);ring(436,83,24,mint)
   word('くらげ',420,ice,106)
   break
  case 7: // Happy hour, seven days late
   t('M84 131Q258 159 419 114L273 276L270 338L342 353L191 365L247 338L240 276Z',pink,13)
   t('M130 184Q190 152 251 185Q301 217 365 178M274 214L365 58',mint)
   ring(299,198,25,lime)
   t('M102 72L131 107M186 47L185 92M430 183L463 164M389 252L442 263',gold)
   word('25:00',425,lime,105)
   break
  case 8: // Kaiju karaoke
   t('M90 324L119 258L63 225L130 182L76 137L151 118L117 48L212 83Q323 5 378 125Q440 125 446 201L237 196L295 249L397 237L354 306L242 324L224 366',lime,12)
   t('M296 132L239 105Q248 171 296 132ZM269 198L279 218L302 199M335 198L355 226L379 201',pink)
   t('M421 300V247L461 226M144 324L161 261L202 288',ice)
   ring(403,306,15,ice)
   word('カラオケ',424,pink)
   break
  case 9: // Two radioactive cherries
   ring(182,244,83,red,13);ring(352,263,72,pink,13)
   t('M179 202Q166 48 260 50Q359 80 354 224M242 70Q137 11 90 102Q153 129 242 70Z',mint)
   t('M142 234L164 260M141 260L163 234M206 234L228 260M206 260L228 234M324 268Q342 303 379 251',gold)
   word('SOUR',413,red,121)
   break
  case 10: // Crane game, alien prize
   t('M253 43L254 90L150 160L171 228L188 173L255 134L328 172L355 226L372 154L287 85V43',ice,12)
   t('M186 327Q142 183 260 186Q373 193 315 337L287 302L254 336L215 304Z',mint)
   t('M221 232V254M279 232V254',blue,15)
   sparks(pink,[87,255,38],[417,267,44],[368,83,24])
   word('1 UP',419,pink,131)
   break
  case 11: // UFO umbrella
   t('M76 207Q87 90 246 70Q397 59 443 199Q397 168 359 209Q298 177 252 217Q188 174 148 212Q102 178 76 207ZM245 70V42',red)
   t('M147 181Q156 97 245 70Q326 91 354 182M250 219V307Q212 385 164 306',gold)
   t('M109 254L78 313M387 237L358 313M325 251L308 283M409 297L394 332',ice,8)
   word('雨宿り',418,ice)
   break
  case 12: // Conveyor sushi
   t('M94 220C51 124 394 18 435 201Q428 263 94 220ZM151 248C103 379 408 338 383 244',pink,13)
   t('M144 198L212 119M202 203L278 105M275 217L353 115M348 215L394 160M69 332L113 330M396 330H450',milk,9)
   word('すし',418,red,125)
   break
  case 13: // Kitsune tea garden
   pair(()=>{
    t('M0 113L61 116L150 48L128 166L181 222L112 234L147 263L0 352',milk,11)
    t('M28 206L120 172L66 226ZM91 137L123 92M63 263L96 251',red,9)
   })
   t('M238 271L256 300L277 271Z M257 40L280 109L255 161L232 107Z',pink)
   word('狐 茶房',421,red,94)
   break
  case 14: // Singing lantern with painted brows
   t('M171 82L184 50H324L342 82C464 108 433 328 320 332H196C77 324 75 111 171 82Z M169 85L346 85M161 318L356 318',red,13)
   t('M131 161L229 191M380 154L275 191M139 229L218 209M368 224L275 209Q293 268 364 244M223 259Q258 311 282 264',gold,9)
   t('M69 310V205L105 182M419 131V77L460 53',ice)
   ring(52,316,15,ice);ring(404,139,14,ice)
   word('赤ちょうちん',413,gold,80)
   break
  case 15: // Hot spring monkey
   ring(154,219,67,pink);ring(354,219,67,pink)
   t('M158 313C59 80 455 82 351 308M192 210L231 226M315 210L282 223M229 267Q261 283 289 264',gold)
   t('M76 300Q117 273 184 312T302 307T432 295M141 344Q173 323 233 347T389 332',ice)
   t('M172 116C125 81 192 78 155 51M247 102C199 68 271 67 245 36M322 109C282 88 354 89 322 49',pink,8)
   word('温泉',419,pink,97)
   break
  case 16: // Radio satellite
   t('M94 111Q181 43 264 112L429 216Q452 277 378 317L238 206Q131 234 94 111Z',plum)
   t('M122 101L218 198M178 125L251 74M234 192L308 115M359 186L293 255M384 230L331 289',ice)
   ring(257,71,18,gold);ring(375,248,31,pink)
   t('M315 56Q406 42 409 134M329 86Q373 81 380 125',gold)
   word('RADIO 9',414,ice)
   break
  case 17: // Fang club
   pair(()=>{
    t('M0 131Q95 54 212 149L144 154L111 221L90 180Q48 226 0 219',pink,13)
    t('M98 207L64 327L43 230',milk,10)
   })
   t('M154 256Q118 334 149 342Q184 343 154 256Z',red)
   word('BITE',411,red,125)
   break
  case 18: // Octopus DJ
   ring(256,198,127,pink,12);ring(256,198,70,plum,9);ring(256,198,28,gold)
   pair(()=>{
    t('M135 216C252 212 189 349 149 286S248 288 187 345M89 301C141 365 49 374 36 313M111 192C149 119 188 185 170 113',pink,9)
    t('M151 87Q186 41 202 95M147 257L162 266',ice)
   })
   word('たこ DISCO',424,ice,87)
   break
  case 19: // Lightning cassette
   t('M155 72L432 130L395 309L107 263Z M141 254L187 219L336 250L357 295',plum,13)
   ring(211,159,33,ice);ring(334,188,33,ice)
   t('M257 120L235 166L271 163L260 210L305 146L274 151L305 99M103 102L47 191L103 173L59 275M153 306L344 344',gold)
   word('B SIDE',419,pink,111)
   break
  case 20: // Croissant moon
   t('M146 168C94 112 127 38 214 76C253 0 359 70 342 145C426 119 474 222 404 309L316 225C275 278 203 272 171 217L64 300Q15 216 146 168ZM146 168L171 217M342 145L316 225M211 77L219 231',gold)
   sparks(ice,[74,105,32],[418,77,49],[237,310,38])
   word('夜パン',418,gold)
   break
  case 21: // Stolen heart
   t('M255 331L111 204C44 76 181 12 258 127C342 14 470 98 389 212Z',pink,15)
   t('M145 221L203 208L235 159L267 267L302 210L356 193M51 322L122 271M344 79L414 43',gold)
   word('心電図',417,ice)
   break
  case 22: // Star motel
   t('M246 44L302 149L426 146L345 239L365 339L252 287L133 331L161 211L76 149L203 143Z',gold,15)
   t('M215 206L241 177M297 203L322 175M218 240Q249 276 289 240',plum)
   word('MOTEL',416,pink)
   break
  case 23: // Storm shrine
   t('M81 106Q253 158 430 106M109 155H405M139 197H376M183 147L157 317M337 149L357 322',red,13)
   t('M295 48L229 119L265 112L230 246L282 236L226 329',gold)
   word('雷神',413,gold,117)
 }
}

const size=384,cols=4,rows=6
export function nightMarket(){
 const atlas=paint(size*cols,size*rows,c=>{
  for(let i=0;i<24;i++){
   c.save()
   c.translate(i%cols*size,Math.floor(i/cols)*size)
   c.beginPath();c.rect(0,0,size,size);c.clip()
   c.translate(9,9);c.scale((size-18)/512,(size-18)/512)
   drawing(c,i)
   c.restore()
  }
 },true)
 const circuits=[atlas,atlas.clone(),atlas.clone(),atlas.clone()]
 circuits.forEach((m,k)=>m.userData.tube=191+k)
 return (host,id,w,d,base)=>{
  const side=w*(.86+.05*(id%3))
  const z=d/2+.225,y=base-side*.48
  const sign=panel(host,0,y,z,side,side,circuits[id%4])
  sign.rotation.z=[-.08,.1,.035,-.11,.04][id%5]
  sign.userData.cell=[id%cols,rows-1-Math.floor(id/cols),cols,rows]
  for(const s of [-1,1]){
   flat(host,s*w*.28,y,d/2+.105,.035,side*.75,.075,ink)
   flat(host,0,y+s*side*.27,d/2+.1,side*.71,.035,.06,ink)
  }
 }
}
