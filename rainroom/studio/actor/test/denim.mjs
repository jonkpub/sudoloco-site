// The two small denim panels are part of the same skinned export as the
// trousers. Find them by connected surface, never hard-code the release
// indices (which change when the character is remeshed).
import {T,count,tris,pattern,positions,colors} from './mesh.mjs'
const belongs=i=>pattern[4*i]===10 && colors[3*i]>6000
const parents=Uint32Array.from({length:count},(_,i)=>i)
function root(i){return parents[i]===i?i:parents[i]=root(parents[i])}
function stitch(a,b){a=root(a);b=root(b);parents[Math.max(a,b)]=Math.min(a,b)}
const mesh=[]
for(let k=0;k<tris.length;k+=3){
 const [a,b,c]=tris.subarray(k,k+3)
 if(!belongs(a)||!belongs(b)||!belongs(c))continue
 stitch(a,b);stitch(a,c)
 mesh.push([a,b,c])
}
const group=new Map()
for(const t of mesh){
 const k=root(t[0])
 if(!group.has(k))group.set(k,{faces:[],vertices:new Set(),box:new T.Box3()})
 const g=group.get(k)
 g.faces.push(t)
 for(const i of t)g.vertices.add(i)
}
for(const g of group.values()){
 for(const i of g.vertices)g.box.expandByPoint(new T.Vector3().fromArray(positions,3*i))
}
const regions=[...group.values()].sort((a,b)=>b.vertices.size-a.vertices.size)
const [pants,...smaller]=regions
const pockets=smaller.filter(g=>g.box.min.y>0&&g.box.min.z>.7&&g.box.max.z<.90&&g.vertices.size>90&&g.box.max.z-g.box.min.z>.105&&g.box.max.x-g.box.min.x>.1)
if(pockets.length!==2)throw Error('A single back pocket is expected on each side of the seat')
const near=pants.faces.filter(t=>t.some(i=>positions[3*i+1]>.005&&positions[3*i+2]>.661))
export function pocketFit(v){
 const points=new Map()
 function at(i){if(!points.has(i))points.set(i,new T.Vector3().fromArray(v,3*i));return points.get(i)}
 const surface=near.map(t=>new T.Triangle(...t.map(at)))
 const projected=new T.Vector3(),normal=new T.Vector3(),ray=new T.Vector3()
 const out=[]
 for(const g of pockets){
   let worst=0,depth=0,seen=0,sum=0
   for(const i of g.vertices){
     const q=at(i)
     let gap=Infinity,side=1
     for(const face of surface){
       face.closestPointToPoint(q,projected)
       const d=projected.distanceToSquared(q)
       if(d>=gap)continue
       gap=d
       face.getNormal(normal)
       side=Math.sign(normal.dot(ray.subVectors(q,projected)))
     }
     const mm=Math.sqrt(gap)*1000
     worst=Math.max(worst,mm)
     depth=Math.min(depth,mm*side)
     sum+=mm;seen++
   }
   out.push([worst,depth,sum/seen].map(x=>+x.toFixed(2)))
 }
 return out
}
