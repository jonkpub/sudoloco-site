// Project actual upholstery triangles into a 2D grid. This tests the bent
// plywood and rounded seat, including corners lost by a single box test.
// Passed to Playwright as a function; no code is added to the release.
export function fixtures(){
 const scene=walker.root.parent,find=n=>scene.getObjectByName(n)
 const vec=()=>walker.root.position.clone().set(0,0,0)
 const seat=find('ChairSwivel'),anchor=find('SeatAnchor')
 function surface(horizontal,high){
   const cells=new Map()
   const bin=x=>Math.floor(x*32),key=(i,j)=>i+j*2048
   let count=0
   function add(p,q,r){
     const x=p.x,y=horizontal?p.z:p.y,z=horizontal?p.y:p.z
     const bx=q.x-x,by=(horizontal?q.z:q.y)-y,bz=(horizontal?q.y:q.z)-z
     const cx=r.x-x,cy=(horizontal?r.z:r.y)-y,cz=(horizontal?r.y:r.z)-z
     const det=bx*cy-cx*by
     if(Math.abs(det)<1e-11)return
     count++
     const tri=[x,y,z,bx/det,by/det,bz,cx/det,cy/det,cz]
     const right=bin(x+Math.max(0,bx,cx)),top=bin(y+Math.max(0,by,cy))
     for(let i=bin(x+Math.min(0,bx,cx));i<=right;i++){
       for(let j=bin(y+Math.min(0,by,cy));j<=top;j++){
         const k=key(i,j)
         if(!cells.has(k))cells.set(k,[])
         cells.get(k).push(tri)
       }
     }
   }
   function sample(x,y){
     const list=cells.get(key(bin(x),bin(y)))
     let result=high?-Infinity:Infinity
     if(!list)return result
     for(let i=0;i<list.length;i++){
       const t=list[i],a=x-t[0],b=y-t[1]
       const u=a*t[7]-b*t[6],v=b*t[3]-a*t[4]
       if(u<0||v<0||u+v>1)continue
       const d=t[2]+u*t[5]+v*t[8]
       result=high?Math.max(result,d):Math.min(result,d)
     }
     return result
   }
   return {sample,add,get count(){return count}}
 }
 const base=surface(true,true),back=surface(false,false),sofa=surface(true,true)
 const a=vec(),b=vec(),c=vec()
 const inv=seat.matrixWorld.clone().invert()
 function collect(o,chair){
   if(o===anchor||!o.visible)return
   if(o.isMesh&&o.layers.mask!==0&&o.material?.opacity!==0){
     const g=o.geometry,idx=g.index?.array,pos=g.attributes.position
     const m=chair?o.matrixWorld.clone().premultiply(inv):o.matrixWorld
     const vertex=(v,i)=>v.fromBufferAttribute(pos,idx?idx[i]:i).applyMatrix4(m)
     for(let i=0,n=idx?.length||pos.count;i<n;i+=3){
       vertex(a,i);vertex(b,i+1);vertex(c,i+2)
       if(chair){
         if(Math.min(a.y,b.y,c.y)>.32)back.add(a,b,c)
         if(Math.max(a.y,b.y,c.y)<=.19)base.add(a,b,c)
       }else if(Math.max(a.y,b.y,c.y)<-.485&&Math.min(a.y,b.y,c.y)>-.63&&
                Math.max(a.x,b.x,c.x)<-4.4&&Math.max(a.z,b.z,c.z)>5.20)sofa.add(a,b,c)
     }
   }
   for(const child of o.children)collect(child,chair)
 }
 collect(seat,true)
 collect(find('Apartment'),false)
 const metrics={chair:0,sofa:0,back:0,seatGap:1,couchGap:1,
   layers:[base.count,back.count,sofa.count],at:{}}
 const world=vec(),pt=vec()
 const worst=(name,d,i)=>{
   if(d>metrics[name]){
     metrics[name]=d
     metrics.at[name]=[i,...world,...take.state.slice(5,7),take.state[14]]
   }
 }
 const indices=walker.mesh.geometry.attributes.skinIndex
 const vertices=[]
 for(let i=0;i<indices.count;i++){
   const b=indices.getX(i)
   if(b===0||b===1||b===2||b===43||b===44||b===47||b===48)vertices.push(i)
 }
 window.support=(couch,rest)=>{
   inv.copy(seat.matrixWorld).invert()
   let clearance=1
   for(let k=0;k<vertices.length;k++){
     const i=vertices[k]
     walker.mesh.getVertexPosition(i,world).applyMatrix4(walker.mesh.matrixWorld)
     if(couch){
       const y=sofa.sample(world.x,world.z)
       if(world.y>-.75){
         clearance=Math.min(clearance,world.y-y)
         worst('sofa',y-world.y,i)
       }
     }else{
       pt.copy(world).applyMatrix4(inv)
       if(pt.y>.32&&pt.z>.03){
         const z=back.sample(pt.x,pt.y)
         if(pt.z<.49)worst('back',pt.z-z,i)
       }
       if(pt.y>0&&pt.y<.25){
         const y=base.sample(pt.x,pt.z)
         worst('chair',y-pt.y,i)
         clearance=Math.min(clearance,pt.y-y)
       }
     }
   }
   if(rest)metrics[couch?'couchGap':'seatGap']=clearance
 }
 window.supportMetrics=metrics
}
