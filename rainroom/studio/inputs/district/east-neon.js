import {tube,label,mark} from './glass.js'

// Round a tube over the cap line in a single pull. The P and C deliberately
// leave small breaks for the electrode returns, like the windows in OpenCode.
const letters={
 S:'M59 13Q55 0 32 0H23Q1 0 1 21V28Q1 40 15 45L45 55Q60 60 60 73V78Q60 100 37 100H24Q4 100 0 85',
 P:'M1 100V0H35Q60 0 60 26V29Q60 55 35 55H15',
 A:'M0 100L23 6Q25 0 30 0Q35 0 37 6L60 100M15 65H45',
 C:'M60 22Q60 0 31 0Q1 0 1 29V71Q1 100 31 100Q60 100 60 78',
 E:'M59 0H1V100H59M6 48H46',
 M:'M0 100V0L30 57L60 0V100',
 N:'M0 100V0L60 100V0',
 O:'M30 0Q0 0 0 30V70Q0 100 30 100Q60 100 60 70V30Q60 0 30 0Z',
 D:'M0 0H25Q60 0 60 35V65Q60 100 25 100H0Z'
}
function script(c,word,x,y,width,height,col){
 c.save()
 c.translate(x,y)
 c.scale(width/(word.length*85-25),height/100)
 for(const ch of word){
  tube(c,letters[ch],col,10.5)
  c.translate(85,0)
 }
 c.restore()
}
function hex(c,x,y,s,col){
 c.save()
 c.translate(x,y)
 c.transform(s,0,-.11*s,s,0,0)
 tube(c,'M0 2V180H35V108H94V180H129V2H94V73H35V2Z M279 2H162V180H279V148H197V105H261V73H197V34H279Z M307 2L357 89L305 180H346L378 121L410 180H451L399 89L449 2H409L378 57L346 2Z',col,9)
 c.restore()
}
function spark(c,x,y,r,col){
 c.save()
 c.translate(x,y);c.scale(r,r)
 tube(c,'M0 -1Q.08 -.08 .8 0Q.08 .08 0 1Q-.08 .08 -.8 0Q-.08 -.08 0 -1Z',col,.16)
 c.restore()
}

// A shell in a crystal ball. Even the fortune teller gets a command prompt.
function oracle(c,art){
 const blue='#5e96ff',violet='#c16aff',ice='#63efff'
 tube(c,'M162 450A190 190 0 1 1 343 450M105 238Q118 170 180 140M210 130L221 127',blue,13)
 tube(c,'M123 452Q249 470 380 452L394 494Q254 520 110 494Z M114 516L77 552H428L391 516',violet,12)
 mark(c,art,253,270,237,263,'#91c6ff')
 tube(c,'M223 249L245 268L222 288M254 288H286',violet,9)
 spark(c,414,103,55,ice);spark(c,86,412,32,ice)
 hex(c,509,157,.985,ice)
 tube(c,'M578 402Q587 383 623 383Q662 383 662 414Q662 447 620 447Q666 447 666 481Q666 518 622 518Q588 518 575 498 M712 504L712 507 M810 383Q764 383 764 432V469Q764 518 810 518Q856 518 856 469V432Q856 383 810 383Z M778 497L842 403',violet,16)
 tube(c,'M474 453H535M901 453H951M493 107L656 78L599 112L817 62',blue,10)
}

// A flying saucer stealing a mouse pointer.
function spaceman(c,art){
 const pink='#ff6498',blue='#8681ff',cyan='#6ce8ff'
 tube(c,'M70 176Q70 55 173 55Q277 55 277 176 M45 190Q173 146 300 190L323 217Q171 275 24 217Z',blue,11)
 mark(c,art,174,117,92,69,'#e2d8ff')
 tube(c,'M86 206H105M159 215H186M240 206H259',pink,11)
 tube(c,'M121 254L59 381M228 254L287 381M137 264L115 323M208 264L221 295',cyan,6)
 tube(c,'M144 279L151 377L175 354L198 395L217 383L193 344L228 341Z',pink,9)
 c.save()
 c.transform(1,-.09,.14,1,-28,50)
 script(c,'SPACEMAN',354,165,568,120,'#aa89ff')
 tube(c,'M349 320Q579 338 924 310M369 132Q512 104 755 108',cyan,7)
 c.restore()
 tube(c,'M586 114Q712 82 811 84Q750 99 704 128M779 347Q879 353 955 308',pink,7)
 spark(c,878,80,36,cyan);spark(c,328,120,26,pink)
}

// A malfunctioning magic act. The rabbit pulled out of the hat is a bug.
function hokum(c,art){
 const gold='#ffa950',pink='#ff5266',ivory='#fff0ad'
 tube(c,'M206 595Q121 188 500 188Q880 188 794 595 M346 226Q296 123 191 130M654 226Q704 123 809 130M361 388L433 458M433 388L361 458 M570 426Q616 364 670 420M410 510Q502 566 590 503',gold,26)
 tube(c,'M213 385L120 343L78 275M186 460L93 452L54 511M790 385L884 343L932 275M815 460L907 452L946 511',pink,21)
 spark(c,143,130,57,pink);spark(c,857,130,57,pink)
 tube(c,'M174 694L219 978Q502 1067 782 978L827 694 M76 612Q504 535 924 612Q1004 644 815 687Q507 745 184 687Q-2 644 76 612Z',pink,29)
 tube(c,'M259 761L288 939M741 761L712 939',gold,20)
 mark(c,art,500,856,161,186,ivory)
 // Stacked bends on the long projecting blade.
 const glyphs=[
  'M0 0V239M355 0V239M0 119H355',
  'M177 0C-61 0 -61 239 177 239C416 239 416 0 177 0Z',
  'M0 0V239M333 0L27 138M142 92L350 239',
  'M0 0V104C0 285 355 285 355 104V0',
  'M0 239V0L177 170L355 0V239'
 ]
 c.save()
 c.translate(322,1120)
 glyphs.forEach((d,i)=>{tube(c,d,i%2?gold:ivory,38);c.translate(0,303)})
 c.restore()
 tube(c,'M156 1081V2271L221 2334V2496L393 2625 M844 1081V1677M844 1790V2271L779 2334V2496L607 2625',pink,20)
 spark(c,844,1734,45,gold);spark(c,500,2603,65,gold)
}

// The robot's caught an infinite loop. Its spinning eyeballs are escaping.
function mechanic(c,art){
 const poison='#95ff1d',lava='#ff5121',pink='#ff21a6',ice='#31ffdc'
 for(const side of [1,-1]){
  c.save()
  c.translate(500,0);c.scale(side,1)
  tube(c,'M-1 49Q115 42 146 153L134 216Q109 240 62 245L41 216L14 262 M76 65L118 24 M143 121L168 87L160 38L234 78L283 47L375 80',poison,10)
  tube(c,'M160 160Q213 91 263 113C336 147 354 64 444 106 M154 248Q238 298 330 272L413 303L455 270',pink,8)
  tube(c,'M4 127L22 148C31 85 106 68 123 137C134 199 51 220 38 166C27 126 84 103 96 143C106 173 64 184 62 153L73 144',side>0?pink:lava,9)
  tube(c,'M152 202L194 265L272 283L204 292L188 322L153 282L96 279',ice,7)
  c.restore()
 }
 mark(c,art,500,194,41,57,'#d0ff00')
 c.save();c.transform(1,-.095,0,1,0,18)
 script(c,'OPEN',40,147,282,102,poison)
 c.restore()
 c.save();c.transform(1,.095,0,1,0,-78)
 script(c,'CODE',678,147,282,102,poison)
 c.restore()
 tube(c,'M54 309L112 354L159 314L239 377L197 377M946 309L888 354L841 314L761 377L803 377',lava,10)
 label(c,'ANDROID',500,333,110,465,'#ffd936','monospace')
}

// Neon roller rink script. A comet has swallowed the unlock key and its dot.
function jailbreak(c,art){
 const rose='#ff276d',ice='#16b7ff',star='#ffca32'
 tube(c,'M83 197C51 57 278 49 324 239Q348 325 259 364Q150 412 91 305 M112 184Q118 116 193 125',rose,13)
 tube(c,'M36 261C22 331 310 221 356 72C396 9 303 30 255 78M48 242Q64 215 117 198',star,9)
 mark(c,art,195,175,66,86,'#fff7af')
 label(c,'iOS',182,296,107,189,'#20eeff','Georgia')
 // Two overlapping loops in the O, then a continuous curling p, e and n.
 c.save();c.translate(351,30);c.transform(1.06,-.12,-.1,.94,0,59)
 tube(c,'M73 101C37 53 159 -9 141 84C120 214 -30 220 30 72C48 31 90 19 120 47Q134 77 162 86 M182 63L147 219C133 282 95 223 162 160C182 80 252 18 236 99C228 144 181 178 172 144Q202 182 263 120C355 37 235 48 262 136Q276 181 343 77L321 156C403 11 396 65 380 125Q370 160 413 140',rose,14)
 c.restore()
 // The C swings back through the o and on into the ascender of the d.
 c.save();c.translate(539,215);c.transform(1.12,-.10,-.1,1.05,0,15)
 tube(c,'M85 77C201 -25 37 -25 10 99C-16 211 110 177 131 118C111 38 200 39 183 112Q164 171 140 139C114 103 148 81 181 95L206 90 M266 82C200 18 165 192 222 142Q259 107 288 -28Q235 203 310 123C440 -21 271 35 296 131Q303 160 369 95',ice,13)
 c.restore()
 tube(c,'M321 346Q415 350 509 316 M271 418Q450 428 936 352',rose,9)
 spark(c,884,100,56,star);spark(c,347,389,18,star)
}

// A bitten fruit with a third eye, leaking the word HEX in three flavours.
function orchard(c,art){
 const cyan='#00ffd0',pink='#ff165d',violet='#cf45ff',sun='#ff9421'
 tube(c,'M55 89C107 38 149 69 137 155L135 180Q170 169 197 176C183 120 204 22 239 48Q276 55 246 178Q230 225 240 298C247 343 219 344 212 319C205 290 199 264 197 226L133 237L116 351Q123 434 87 409C63 391 96 344 76 300L51 217C27 149 39 126 55 89Z',pink,13)
 tube(c,'M307 64Q343 41 408 54C483 67 403 125 361 117L346 169C448 117 444 209 359 216L355 262C391 261 442 226 432 288Q428 307 399 311C383 314 384 400 362 384C342 367 380 322 319 329Q273 338 286 273Q307 203 290 160Q267 87 307 64Z',sun,12)
 tube(c,'M481 95C443 6 541 48 552 121C577 40 687 25 637 113L576 184Q600 223 635 264C680 305 642 340 615 313Q581 279 552 238Q531 270 525 305C517 463 482 465 490 365L483 313Q452 333 457 277Q462 239 517 178Z',violet,12)
 tube(c,'M941 120C873 64 853 128 806 101C709 48 657 172 696 237Q722 294 788 282C867 274 892 327 957 222Q889 172 941 120Z M822 90Q804 33 891 34Q886 78 822 90Z',cyan,9)
 tube(c,'M705 195Q782 81 900 192Q801 292 705 195Z M751 142L730 117M807 128L803 108M857 139L871 116',pink,8)
 mark(c,art,802,190,83,93,'#7effe1')
 tube(c,'M718 246Q688 289 713 292Q734 289 718 246M895 273Q871 318 896 317Q915 308 895 273',cyan,6)
 label(c,'iOS',804,385,138,261,cyan)
 tube(c,'M91 136L92 146 M321 101L320 109 M509 87L517 97',cyan,7)
}

// The electric moth. Two paired wings form a pair of antennae around a hex cell.
function honey(c,art){
 const laser='#12f7ff',ultra='#8d47ff',mint='#afff23',gold='#ffc635'
 for(const side of [1,-1]){
  c.save();c.translate(500,0);c.scale(side,1)
  tube(c,'M83 304C124 255 181 298 235 201C296 128 355 93 457 57L452 127L399 178L428 172Q391 290 236 308L352 330Q258 388 170 349L106 333L72 370',ultra,12)
  tube(c,'M90 311Q267 272 293 185L412 105Q372 245 226 279L298 269L177 319 M255 350Q263 399 336 359Q296 434 246 384',laser,7)
  tube(c,'M252 450L302 450L269 475L349 478',gold,6)
  c.restore()
 }
 // Angular hand-cut lightning bolts, around the eye in the middle of the E.
 tube(c,'M233 37L200 111L211 111L151 271L208 244L248 166L300 154L267 241L320 223L361 123L347 126L390 27L344 42L311 109L259 118L297 21Z',mint,12)
 tube(c,'M606 28L643 108L626 108L666 153L572 247L644 221L689 184L834 284L774 195L791 200L722 146L822 26L743 67L690 118L659 46Z',gold,12)
 tube(c,'M564 73L461 39L390 129L431 245L561 221L537 181L462 193L446 159L536 144L524 112L449 124L477 83L544 113Z',laser,10)
 tube(c,'M399 350A101 82 0 0 1 601 350Z M435 282L410 257M565 282L590 257 M445 311V318M555 311V318',mint,10)
 mark(c,art,500,311,53,63,'#ffb300')
 label(c,'ANDROID',500,425,116,516,mint)
}
const signs={3:[hokum,2705],5:[oracle,608],10:[mechanic,415],11:[orchard,463],12:[honey,516],13:[spaceman,443],16:[jailbreak,462]}
export function east(id,c,w,h,art){
 const [paint,height]=signs[id]
 c.save()
 c.scale(w/1000,h/height)
 paint(c,art)
 c.restore()
}
