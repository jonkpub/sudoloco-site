import {tube,label,mark} from './glass.js'

const ice='#4edfff',blue='#358cff',hot='#fc3461',gold='#ffaf34',milk='#ffe4b1',mint='#51ffc7'
function cut(c,path,fill='#100e1b'){
 c.fillStyle=fill
 c.fill(new Path2D(path))
}

// The floating pixel R is summoned straight onto the GPU.
function rune(c,art){
 // Floating summoning ring.
 tube(c,'M63 213 L152 63 L293 65 L345 153 M92 195 L166 85 L278 86 L326 173 M40 287 Q133 229 363 269 Q414 280 333 316 Q153 364 40 297',blue,6)
 tube(c,'M42 269 L213 326 L376 272 L61 298 L205 252 L348 303',ice,4)
 mark(c,art,213,141,157,213,'#52caff')
 tube(c,'M66 130 V81 M46 105 H86 M304 191 V233 M287 213 H321 M112 236 V211 M102 223 H123 M291 43 L298 31 L304 43 L298 54 Z',milk,6)
 // Angular inline lettering, with the rune mirrored in the cut of the R.
 c.save();c.transform(1,0,-.17,1,44,0)
 tube(c,'M377 243 V69 H470 L493 91 V143 L472 165 H399 L497 244 M534 68 V214 L560 241 H619 L646 213 V68 M690 243 V69 L815 241 V68 M962 68 H855 V242 H963 M864 154 H932',blue,21)
 tube(c,'M400 127 V94 H461 M561 88 V199 L576 214 H609 M716 225 V150 M789 90 V160 M886 94 H931 M886 215 H931',ice,5)
 c.restore()
 tube(c,'M389 298 H512 L537 278 M783 279 L802 299 H927',ice,7)
 label(c,'NO DOM',660,299,62,224,ice,'Menlo')
}

// IsoCast transmits a suspiciously local signal. The saucer is taking a cow.
function iso(c,art){
 tube(c,'M108 220 L43 455 M238 222 L304 460 M138 234 L119 326 M203 234 L221 317','#39b9ad',7)
 cut(c,'M105 221 H238 L302 458 H46Z','#20ffe513')
 tube(c,'M80 138 Q85 33 179 32 Q273 29 286 136',gold,10)
 mark(c,art,186,95,94,86)
 tube(c,'M21 164 Q46 127 182 126 Q316 125 345 164 Q339 210 186 210 Q40 210 21 164 Z M60 199 Q174 281 301 195',mint,10)
 tube(c,'M71 166 h11 M133 169 h11 M205 169 h11 M268 166 h11',gold,12)
 c.save();c.translate(160,372);c.rotate(-.35)
 tube(c,'M-61 -16 Q-38 -29 21 -16 L34 -40 H69 L82 -9 Q80 6 53 1 L45 14 L56 46 M40 14 H-44 L-52 46 M-61 -15 L-72 35 M-58 -16 Q-95 -14 -83 -47 M61 -42 L79 -57 M36 -41 L25 -55',milk,7)
 tube(c,'M-25 26 V35 M-8 26 V35',hot,7)
 c.restore()
 tube(c,'M257 304 V293 M259 270 Q252 260 271 246 Q287 227 260 227 Q247 228 245 240',gold,5)
 // Slanted broadcast lettering and the ON AIR station lamp.
 c.save();c.translate(653,200);c.rotate(-.048)
 label(c,'ISOCAST',0,0,173,600,mint)
 c.restore()
 tube(c,'M395 341 Q346 306 388 266 M421 324 Q401 306 416 288 M887 263 Q928 298 887 334 M858 277 Q881 299 859 319',gold,9)
 label(c,'ON AIR',646,307,78,349,'#ff6c38','Menlo')
 tube(c,'M474 403 H554 L566 381 L584 439 L606 365 L624 416 L639 396 L667 397 L686 360 L711 440 L732 389 L743 405 H841',mint,6)
}

// The saw teeth carry the actual command names from the Blood toolchain.
function tools(c,art){
 cut(c,'M13 51 L67 18 L878 22 L973 7 L995 68 L942 151 L47 154 Z','#200a13')
 tube(c,'M112 33 H890 L978 16 L960 41 M111 124 H893 L979 58 L955 120 L887 145',hot,5)
 tube(c,'M40 20 C-13 59 41 158 97 104 L64 90 L65 56 L101 43 Q93 24 79 20',milk,6)
 mark(c,art,42,77,44,62,'#ff2145')
 label(c,'BLOOD',246,82,95,258,'#ff1944','Impact')
 label(c,'TOOLS',504,82,95,215,milk,'Impact')
 tube(c,'M627 53 V108 M865 53 V108',hot,4)
 const teeth=new Path2D()
 for(let i=0;i<19;i++){const x=125+i*39;teeth.moveTo(x,127);teeth.lineTo(x+6,144);teeth.lineTo(x+25,127)}
 tube(c,teeth,hot,3.8)
 label(c,'bgrep  bdu',747,63,33,203,'#ff5a5f','Menlo')
 label(c,'bfd bawk bjq',747,99,31,205,'#ff5a5f','Menlo')
}

// The mascot has torn its ticket. Draw both edges of the tear and a hanging tab.
function tear(c,art){
 const ticket='M86 803 L877 735 L906 1344 Q779 1396 906 1460 L909 1864 L721 1806 L602 1921 L440 1810 L267 1904 L80 1851 L95 1456 Q238 1384 95 1345 Z'
 const stub='M84 1920 L275 1986 L437 1892 L615 2014 L727 1908 L920 1982 L845 2260 L64 2181 Z'
 cut(c,ticket,'#13162b');cut(c,stub)
 tube(c,ticket,gold,24);tube(c,stub,'#f97144',20)
 mark(c,art,487,425,779,698)
 // Blue, teardrop-shaped flood under the smiling die.
 tube(c,'M133 408 Q69 511 55 587 Q43 655 110 655 Q171 647 157 571 Z M848 392 Q841 562 914 605 Q993 604 936 517 Z M186 634 l-5 71 M804 617 L822 681',ice,20)
 tube(c,'M205 1405 H277 M355 1403 H422 M504 1401 H570 M649 1398 H747',ice,15)
 c.save();c.translate(502,1110);c.rotate(-.059)
 label(c,'TE',0,0,504,654,gold,'Impact')
 c.restore()
 label(c,'AR',499,1640,471,626,gold,'Impact')
 c.save();c.translate(475,2090);c.rotate(.105)
 tube(c,'M-306 -44 L-290 -44 M-306 47 L-290 47 M303 -44 L287 -44 M303 47 L287 47',milk,14)
 label(c,'404',0,0,164,480,ice,'Menlo')
 c.restore()
}

function grim(c,art){
 const hood='M22 231 Q41 29 138 27 Q226 30 239 235 L180 212 L143 254 L109 221 L84 233 L68 209 Z'
 cut(c,hood);tube(c,hood,'#ff513c',9)
 tube(c,'M61 158 Q65 97 125 79 Q191 108 196 157 L171 184 L151 182 L145 209 H110 L107 183 L84 182 Z M100 128 L124 150 M124 128 L100 150 M147 128 L170 150 M170 128 L147 150',milk,6)
 mark(c,art,270,138,115,117,'#fff4ca')
 tube(c,'M343 217 L369 80 L408 52 H490 L479 99 M342 214 L367 237 H454 L474 149 H416 M500 239 L534 52 H630 L646 77 L633 130 L551 150 L624 232 M674 234 L710 53 M748 221 L783 53 L825 163 L915 56 L882 224',hot,16)
 tube(c,'M273 60 Q547 -16 856 30 L899 41 L934 35 L965 34 L900 248 M889 43 Q517 15 273 60',milk,5)
 tube(c,'M274 251 L312 214 M897 218 L957 169 M934 92 L973 71','#ff5336',6)
 label(c,'-9',813,214,53,76,milk,'Menlo')
}

function mono(c,art){
 const phosphor='#59ffab'
 const crt='M27 87 Q27 44 72 40 Q508 13 904 42 L963 87 L967 283 L910 332 L729 332 L676 366 H313 L264 332 H86 L27 280Z'
 cut(c,crt,'#071813')
 tube(c,crt,phosphor,7)
 tube(c,'M76 62 L106 82 L76 103 M146 82 H193 M874 80 H918',milk,7)
 mark(c,art,489,176,711,157,phosphor)
 tube(c,'M878 126 V237 H918 V126 Z',phosphor,7)
 // A pair of equal-width keycaps. Even the smallest character gets its own seat.
 tube(c,'M79 275 H311 M675 275 H928 M342 260 V329 H451 V260 Z M544 260 V329 H653 V260 Z M475 286 H518 M475 304 H518',phosphor,5)
 label(c,'i',396,294,67,75,milk,'Menlo')
 label(c,'W',598,294,67,75,milk,'Menlo')
}

const drawings={1:[iso,504],2:[rune,371],6:[grim,280],17:[mono,382],18:[tear,2351],19:[tools,164]}
export function west(id,c,w,h,art){
 const [draw,height]=drawings[id]
 c.save()
 c.scale(w/1000,h/height)
 draw(c,art)
 c.restore()
}
