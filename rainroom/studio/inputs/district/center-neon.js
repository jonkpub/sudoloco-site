import {tube,label,mark} from './glass.js'

const ice='#69eeff', pink='#ff478e', lemon='#ffe275', orange='#ff7928', mint='#3effcd'
function enamel(c,d) {
 c.fillStyle='#0a0a19'
 c.fill(new Path2D(d))
}
function star(c,x,y,r,tint){
 c.save();c.translate(x,y);c.scale(r/20,r/20)
 tube(c,'M0 -22 Q1 -1 17 0 Q1 1 0 22 Q-1 1 -17 0 Q-1 -1 0 -22Z',tint,5)
 c.restore()
}

// Three tiny OpenCode copilots, one seat. The speed lines turn into the grille.
function go(c,art){
 enamel(c,'M22 168 L116 149 147 94 240 87 269 26 363 29 385 130 497 170 495 245 415 266 365 323 310 315 283 278 194 278 151 323 94 315 61 264Z')
 tube(c,'M55 100H149 M101 59H220 M176 28H258 M23 142H108 M27 221H88 M32 268H60',orange,7)
 for(const [x,y,r] of [[174,134,-.19],[244,109,-.13],[317,84,-.03]]){
  c.save();c.translate(x,y);c.rotate(r)
  mark(c,art,0,0,54,67,lemon)
  tube(c,'M-43 4Q-45 -35 -14 -42Q31 -54 41 -16L39 -2 M-38 -14L-69 -20 M-41 -1L-61 -5',pink,6)
  c.restore()
 }
 const chassis='M47 182L181 175 246 153H344L366 98 392 111 385 157Q465 160 486 212L482 245H411 Q398 202 355 202Q312 202 300 250H184Q173 209 128 209Q91 209 73 243Z'
 enamel(c,chassis)
 tube(c,chassis,orange,10)
 tube(c,'M190 192H281L253 211H286L236 236 M413 184L453 202M412 218H471',lemon,7)
 for(const [x,y] of [[128,268],[355,261]]){
  c.save();c.translate(x,y)
  tube(c,'M-45 0A45 45 0 1 1 45 0A45 45 0 1 1 -45 0Z',pink,10)
  tube(c,'M-17 0A17 17 0 1 1 17 0A17 17 0 1 1 -17 0ZM-44 0H-25M25 0H44M0 25V44M0 -24V-44',lemon,6)
  c.restore()
 }
 tube(c,'M185 307H274M203 284H296',orange,7)
 label(c,'OpenCode',742,58,94,418,lemon)
 c.save()
 c.transform(1,0,-.19,1,38,0)
 tube(c,'M688 151C684 96 544 90 544 186C544 267 680 265 686 192H627 M729 184C729 96 865 92 865 177C865 269 729 268 729 184Z M922 119L922 200 M922 233V239',orange,19)
 c.restore()
 tube(c,'M512 260L949 260',pink,6)
 label(c,'FOR TEAMS',728,302,52,357,pink)
}

// A little browser pilot steering Saturn with an absurdly large mouse pointer.
function browse(c,art){
 const globe='M76 190A139 139 0 1 1 354 190A139 139 0 1 1 76 190Z'
 tube(c,'M122 186Q-15 282 37 293M302 187Q444 82 374 104L311 124','#9c79ff',9)
 enamel(c,globe)
 tube(c,globe,ice,9)
 tube(c,'M103 164Q110 92 186 73M102 186V201M300 271Q265 305 207 305',ice,5)
 mark(c,art,202,168,93,117,mint)
 tube(c,'M106 155Q148 99 232 101M141 197Q157 210 172 206M234 153Q250 144 264 128',mint,5)
 tube(c,'M37 293Q88 314 284 202L377 134M55 271Q145 261 306 156',pink,10)
 const cursor='M259 165L295 296 322 258 366 322 394 302 349 241 397 228Z'
 enamel(c,cursor);tube(c,cursor,lemon,8)
 star(c,59,89,21,pink);star(c,364,49,17,lemon);star(c,125,358,13,ice)
 label(c,'OpenCode',692,113,97,448,'#ba92ff')
 label(c,'BROWSE',689,230,155,554,ice)
 tube(c,'M450 323Q641 278 934 315 M890 286L941 315 897 345',pink,8)
 star(c,451,56,16,ice)
}

// The desktop keeps melting out of its case and into the counter.
function desktop(c,art){
 const crt='M40 49Q42 23 70 24L224 21Q249 22 249 44V137Q249 155 229 155H211V177Q211 196 199 196Q186 196 186 175V158H92Q84 158 83 179Q78 196 68 185Q63 182 63 153Q38 153 38 131Z'
 enamel(c,crt);tube(c,crt,orange,8)
 tube(c,'M95 194L112 157M107 189H166L149 156 M204 56H226M205 76H226 M217 119V123',lemon,6)
 tube(c,'M65 53Q116 42 176 51L174 130Q120 138 65 127Z',pink,5)
 mark(c,art,121,90,49,59,lemon)
 label(c,'OpenCode',609,52,76,465,lemon)
 label(c,'DESKTOP',621,137,123,658,orange)
 tube(c,'M278 194H366Q372 194 375 184 M460 184Q461 194 493 194H711Q726 193 728 183 M843 184Q844 194 858 194H937',pink,5)
}

// The triangular Text.js mark is the bowl of the cocktail. Braces are the garnish.
function textBar(c,art){
 mark(c,art,143,96,138,112,lemon)
 tube(c,'M25 34H258L143 153Z M143 153V187M91 191H195',mint,8)
 tube(c,'M145 92L216 13M168 76Q143 59 161 47Q184 34 194 53Q196 71 168 76Z',pink,7)
 tube(c,'M370 25Q335 23 336 67Q336 106 301 108Q336 110 336 150Q336 190 370 190 M885 25Q920 23 920 67Q920 106 956 108Q920 110 920 150Q920 190 885 190',lemon,10)
 label(c,'Text.js',630,102,170,460,mint)
 star(c,815,39,14,pink);star(c,444,162,15,pink)
}

const drawings={4:[350,go],8:[408,browse],15:[221,desktop],7:[219,textBar]}
export function center(id,c,w,h,art){
 const [height,draw]=drawings[id]
 c.save()
 c.scale(w/1000,h/height)
 draw(c,art)
 c.restore()
}
