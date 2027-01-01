// Walkable floor: include the island, bar stools and lantern added by
// joinery.js after the apartment shell has recorded its own limits.
export const obstacles = [
  [-2.075,2.075,-.38,2.64], // writing desk
  [-.985,.985,2.05,3.65], // parked chair, including backrest and castors
  [-6.5,-4.22,1.68,7.12], // sofa
  [-4.24,-2.39,2.95,6.06], // plinth
  [-6.5,-4.37,-2.4,.54], // palm
  [-.23,6.5,7.46,9], // cabinets
  [.40,4.84,5.19,7.12], // breakfast counter
  [1.115,2.416,4.61,5.76], [2.817,4.119,4.61,5.76], // stools
  [-5.63,-4.23,.92,2.31], // standing lantern
]
// Match the cushions to the leg chain at 1.56 scale. Datum -0.535 is
// the top of the fabric, with a few millimetres of give under each thigh.
export function furnish(source){
  const fit=(from,to)=>{
    if(!source.includes(from))throw Error('Check upholstery dimensions: '+from)
    source=source.replace(from,to)
  }
  fit('paper(set,.135,-.588,i*1.405,1.387,.365,1.398,.134','paper(set,.135,-.653,i*1.405,1.387,.235,1.398,.105')
  fit('flat(set,.835,-.588,i*1.405+.54*side,.009,.33','flat(set,.835,-.653,i*1.405+.54*side,.009,.203')
  fit("group(set,'Charcoal cushion',-.062,-.014","group(set,'Charcoal cushion',-.062,-.144")
  fit('paper(set,0,-.492,s*2.245,1.66,.555','paper(set,0,-.527,s*2.245,1.66,.485')
  return source
}

// Insert the Blood cutting before static batching. Work in the vase's local
// coordinates so changes to the kitchen never leave a floating branch.
export function arrange(source){
  const start=source.indexOf(' const branch=[[0,.394,0]')
  const end=source.lastIndexOf('\n}')
  if(start<0||end<=start||!source.slice(0,start).includes("group(island,'Single branch'"))
    throw Error('Check the breakfast counter')
  return `import cutting from 'studio:cutting' with {type:'json'}\n`+source.slice(0,start)+`
 for(const [plate,color] of [[cutting.bark,0x453b33],[cutting.sage,0x899777],[cutting.jade,0x425e50],[cutting.buds,0xd65c31]]){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.BufferAttribute(Float32Array.from(plate,x=>x*.0001),3))
   g.computeVertexNormals()
   vase.add(new T.Mesh(g,new T.MeshBasicMaterial({color})))
 }
`+source.slice(end)
}
