import {nightMarket} from './night-market.js'
import {infill} from './wards.js'
import {T,add,group,flat,ink,cyl,rod} from './kit.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Batch static architecture by finish, leaving the train and traffic independent.
function combine(root){
 const batches=new Map()
 root.updateMatrixWorld(true)
 root.traverse(o=>{
  if(!o.isMesh)return
  const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
  if(o.userData.cell){
   const [x,y,cols,rows]=o.userData.cell,uv=g.attributes.uv
   for(let k=0;k<uv.count;k++)uv.setXY(k,(x+uv.getX(k))/cols,(y+uv.getY(k))/rows)
  }
  if(!batches.has(o.material))batches.set(o.material,[])
  batches.get(o.material).push(g)
 })
 root.clear()
 for(const [m,parts] of batches){
  const o=add(root,new T.Mesh(mergeGeometries(parts),m),0,0,0,'Ward details')
  if(m.userData.tube){
   o.name='Market circuit '+m.userData.tube
   o.userData.tube=m.userData.tube
  }
  parts.forEach(g=>g.dispose())
 }
}
export function outskirts(city,maps,haze,reserved){
 const belt=group(city,'Outer wards')
 let seed=902
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 flat(belt,0,-12.24,0,164,.2,164,0x24252a,'City floor')
 haze.side=T.DoubleSide
 for(const [r,y,h] of [[30,.5,9],[18,-.56,7],[11.9,-1.56,4.5],[8,-3.25,5]]){
  add(belt,new T.Mesh(new T.CylinderGeometry(r,r,h,128,1,true),haze),0,y,-2,'Rain banks')
 }
 const venue=nightMarket()
 // Distant sodium, ice and rose lights pick up the nearest venue.
 const lights=[0xe9a181,0x8bbac6,0xba93a9,0xabbcaa]
 function block(p,x,z,w,d,y,i){
  const a=group(p,'Block',x,y,z),h=y+12.2
  const m=maps[i%9]
  flat(a,0,-h/2,0,w,h,d,m)
  flat(a,0,0,0,w+.1,.12,d+.1,ink)
  flat(a,0,.07,0,w,.04,d,0x67676b)
  flat(a,-w*.18,.22,0,w*.42,.3,d*.56,0x25252a)
  const light=lights[(i+Math.round(Math.abs(z)))%lights.length]
  switch(i%10){
   case 0: // residential galleries
    for(let j=1;j<h/.58;j++){
     flat(a,0,-j*.58,0,w+.26,.09,d+.26,ink)
     flat(a,0,.055-j*.58,0,w+.25,.025,d+.25,0x838185)
    }break
   case 1:
    for(let k=-2;k<=2;k++)flat(a,k*w*.225,-h/2,d/2,.069,h,.13,0x121216)
    flat(a,w*.45,-h*.5,d/2,.026,h,.151,0xbfc5ca);break
   case 2:
    for(let k=0;k<3;k++){
     flat(a,0,.55+k,0,w*(.8-k*.18),1,d*(.8-k*.18),maps[(i+1)%9])
     flat(a,0,1+k,0,w*(.82-k*.18),.065,d*(.82-k*.18),ink)
    }break
   case 3:
    cyl(a,0,.66,0,w*.235,1.22,0x39393b)
    for(const y of [.22,.98,1.28])cyl(a,0,y,0,w*.25,.065,ink)
    break
   case 4:
    flat(a,0,.87,0,.035,1.65,.035,ink)
    flat(a,0,1.7,0,.08,.08,.08,0xffa09a)
    break
   case 5: // Wind chimes on the offset capsule stack
    for(let k=0;k<6;k++){
     const y=-.35-k*.63,x=(k%2?1:-1)*w*.12
     flat(a,x,y,d*.49,w*.74,.55,.21,ink)
     flat(a,x,y,d*.49+.11,w*.68,.44,.065,maps[(k+3)%9])
     flat(a,x+w*.31,y,d*.49+.15,.036,.4,.02,light)
    }
    for(let k=-1;k<=1;k++)flat(a,k*w*.28,.3,0,.09,.93+k*.22,d*.74,ink)
    break
   case 6: // Three folded roof lanterns, deep eaves
    for(let k=0;k<3;k++){
     const y=.25+.54*k
     flat(a,0,y,0,w*(.81-k*.17),.46,d*(.69-k*.12),maps[1])
     flat(a,0,y+.21,0,w*(.94-k*.16),.08,d*(.89-k*.12),ink)
     flat(a,0,y+.14,d*(.35-k*.06),w*(.69-k*.17),.03,.04,light)
     for(const side of [-1,1])flat(a,side*w*(.44-k*.08),y+.3,0,w*.16,.067,d*(.9-k*.12),ink).rotation.z=side*.39
    }
    break
   case 7: // Helical observation windows
    for(let k=0;k<6;k++){
     const y=.15+.23*k
     flat(a,0,y,0,w*.63,.186,d*.51,k%2===0?ink:maps[5]).rotation.y=k*.22
    }
    flat(a,0,1.47,0,w*.63,.057,d*.51,light).rotation.y=1.1
    for(let k=0;k<5;k++)flat(a,-w*.3,-k-.5,d*.5,w*.35,.07,.14,ink)
    break
   case 8: // Raised water tower with barrel hoops
    for(const s of [-1,1])for(const j of [-1,1]){
     flat(a,s*w*.2,.5,j*d*.21,.09,1,.09,ink)
     rod(a,[s*w*.2,.2,j*d*.21],[-s*w*.2,.85,j*d*.21],.018,ink)
    }
    cyl(a,0,1.27,0,w*.31,.94,0x373644)
    for(const y of [.81,1,1.53,1.76])cyl(a,0,y,0,w*.325,.049,y===1?light:ink)
    break
   case 9: // Asymmetric light organ
    for(let k=-2;k<=2;k++){
     const high=1.28+.41*k
     flat(a,w*k*.18,high/2,0,w*.13,high,d*.76,maps[6])
     flat(a,w*k*.18,high,0,w*.151,.069,d*.81,ink)
     flat(a,w*k*.18,high-.1,d*.39,w*.11,.026,.028,light)
    }
  }
  // A separate bank of the original seeded detail draws keeps the ring layout fixed.
  if(i%3===1&&i%5!==0){
   const y=-4.1-rand()*2
   for(let k=0;k<3;k++)flat(a,w*.33,y+k*.14,d/2+.087,w*(.22-.045*k),.04,.045,light)
  }
  return a
 }
 // Stagger the rings past the last original towers, keeping the central view clear.
 for(const [r,n,start] of [[66,96,1.01],[46,72,1.07],[29,48,1.11],[16,32,1.44]]){
  const row=group(belt,'Ward '+r)
  for(let i=0;i<n;i++){
   const a=2*Math.PI*i/n
   if(Math.min(a,2*Math.PI-a)<start)continue
   const l=r+rand()*2,w=2*Math.PI*r/n*(.57+rand()*.32)
   const y=r===16?-4+rand()*6:r===29?rand()*10-2:rand()*8+1
   const x=Math.sin(a)*l,z=-2-Math.cos(a)*l
   if((Math.abs(x)<34&&z>-11&&z<-1)||(Math.abs(x)<14&&z<16&&z>-3))continue
   const building=block(row,x,z,w,w*.85,y,i)
   building.rotation.y=-a+rand()*.45-.22
   if(reserved(x,z,w*.68))row.remove(building)
   else if(r===29&&[18,22,26,30].includes(i))venue(building,20+(i-18)/4,w,w*.85,-.3)
  }
  combine(row)
 }
 for(const side of [-1,1]){
  const p=group(belt,side<0?'West station':'East station')
  for(const x of [10,19.5,23,26.5]){
   // Leave clearance for the launch gantry and the western broadcast mast.
   const z=x===23||(side>0&&x===19.5)?-19.15:-17.6
   block(p,side*x,z,2.85,3,-3+rand()*6,Math.round(x))
  }
  for(const x of [16,20,24,28]){
   const y=-3+rand()*7
   if(!reserved(side*x,.2,1.7))block(p,side*x,.2,3.28,3,y,Math.round(x/4)).rotation.y=Math.PI
  }
  combine(p)
 }
 // Reuse the ordinary building kit for small neighbours around each landmark.
 const neighbours=group(belt,'Neighbourhood blocks')
 // Relative to infill order. Shop signs face the street and the reverse boulevard.
 const shops=[0,1,2,3,null,null,null,4,5,null,6,7,8,9,null,10,11,null,null,null,12,13,14,15,16,17,18,19]
 const profiles=[3,7,6,8,1,2,9,0,5,8,6,7,1,3,9,2,8,0,5,4,7,5,6,4,6,3,7,0]
 for(const [i,[x,y,z,w]] of infill.entries()){
  const a=block(neighbours,x,z,w,2.36,y,profiles[i])
  if(z>0)a.rotation.y=Math.PI
  if(shops[i]!=null)venue(a,shops[i],w,2.36,[.26,-.48,.64,-.19][i%4])
 }
 combine(neighbours)
 // Lattice broadcast mast with two observation decks.
 const west=group(belt,'West broadcast')
 const mast=group(west,'Mast',-23,-3,-15.6)
 for(const j of [-1,1])for(const k of [-1,1]){
  const pt=(i,flip=1)=>[j*(1.55-.14*i)*flip,i,k*(1.55-.14*i)]
  rod(mast,pt(0),pt(10),.063,ink)
  for(let i=0;i<10;i++){
   rod(mast,pt(i),pt(i+1,-1),.026,0x19191d)
   rod(mast,pt(i),pt(i,-1),.027,ink)
  }
 }
 for(const [y,r] of [[6,1.26],[9.7,.62]]){
  cyl(mast,0,y,0,r,.53,ink);cyl(mast,0,y,0,r+.01,.19,0xb9b5ac)
 }
 cyl(mast,0,11,0,.063,2.4,ink);cyl(mast,0,12.24,0,.084,.14,0xff8184)
 flat(west,-23,-7.55,-15.6,3.5,9.1,3.5,maps[2])
 flat(west,-23,-3,-15.6,3.6,.15,3.6,ink)
 combine(west)
}
