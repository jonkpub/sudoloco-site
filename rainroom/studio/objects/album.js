// Texture binding for the six wall plates and the companion monograph.
// The first pair is already in the apartment. Fetch other textures on
// approach, leaving the landing, laptop and Linux guest free of their cost.
import plates from 'studio:catalog'

export function bindEdition(T,M,S,art,books){
  const loader=new T.TextureLoader()
  const frames=art.children.filter(m=>m.name==='Screenprint')
  const prints=frames.map(m=>m.material.map),pages=[]
  const pending=new Set()
  function load(list,i,url){
    if(list[i]||pending.has(url))return
    pending.add(url)
    loader.load(url,texture=>{
      texture.colorSpace=T.SRGBColorSpace
      texture.anisotropy=8
      list[i]=texture
      pending.delete(url)
      window.invalidateScene()
    },undefined,()=>pending.delete(url))
  }
  function prepare(id){
    if(id==='art'||id==='book'){
      for(let i=2;i<plates.length;i++)load(prints,i,plates[i].src)
    }
    if(id==='book')for(let i=1;i<=3;i++)load(pages,i,'art/spread-'+i+'.webp')
  }

  // The hinge is the inside edge of the existing physical cover.
  const top=books.children.filter(o=>o.name==='Binding').at(-1)
  const cover=new T.Group()
  cover.name='Monograph • hinged cover'
  cover.position.set(-.279,.0725,0)
  for(const part of [...top.children]){
    if(part.position.y<.07)continue
    part.position.sub(cover.position)
    cover.add(part)
  }
  top.add(cover)
  pages[0]=loader.load('folio.svg',()=>window.invalidateScene())
  pages[0].anisotropy=4
  pages[0].colorSpace=T.SRGBColorSpace
  function printedPlane(left,turning){
    const geometry=new T.PlaneGeometry(.552,.726,turning?32:1)
    const uv=geometry.attributes.uv
    for(let k=0;k<uv.count;k++)uv.setX(k,(1+(left?-1:1)*uv.getX(k))/2)
    const material=new T.MeshBasicMaterial({
      map:pages[0],vertexColors:turning,
      side:turning?(left?T.BackSide:T.FrontSide):T.DoubleSide
    })
    const page=new T.Mesh(geometry,material)
    page.name=turning?(left?'Turning • verso':'Turning • recto'):(left?'Frontispiece':'Night shift')
    page.userData.print=true
    page.userData.page=left?-1:1
    if(turning){
      page.frustumCulled=false
      page.visible=false
      page.raycast=()=>{}
      top.add(page)
    }else{
      page.rotation.x=-Math.PI/2
      page.position.set(left?.279:0,left?-.0088:.0682,0)
      ;(left?cover:top).add(page)
    }
    return page
  }
  const verso=printedPlane(true,false),recto=printedPlane(false,false)
  const front=printedPlane(false,true),back=printedPlane(true,true)
  const position=front.geometry.attributes.position.setUsage(T.DynamicDrawUsage)
  const tint=new T.BufferAttribute(new Float32Array(66*3),3).setUsage(T.DynamicDrawUsage)
  for(const page of [front,back]){
    page.geometry.setAttribute('position',position)
    page.geometry.setAttribute('color',tint)
  }
  const address=M.blood_alloc(33*7*4,4)
  const leaf=new Float32Array(M.memory.buffer,address,33*7)
  function turn(o){
    const i=o[40],dir=o[41],j=o[43]
    const left=dir<0?j:i,right=dir>0?j:i
    verso.material.map=pages[left]||pages[0]
    recto.material.map=pages[right]||pages[0]
    front.visible=back.visible=!!dir
    if(!dir)return
    front.material.map=pages[left]||pages[0]
    back.material.map=pages[right]||pages[0]
    if(!M.objects_leaf(S,address,leaf.length))throw Error('Missing leaf positions')
    for(let k=0;k<33;k++){
      const p=k*7,c=leaf[p+6]
      position.setXYZ(k,leaf[p],leaf[p+1],leaf[p+2])
      position.setXYZ(k+33,leaf[p+3],leaf[p+4],leaf[p+5])
      tint.setXYZ(k,c,c,c)
      tint.setXYZ(k+33,c,c,c)
    }
    position.needsUpdate=tint.needsUpdate=true
  }

  const masks=frames.map(frame=>{
    const mat=new T.MeshBasicMaterial({color:0xf6efdf,transparent:true,depthWrite:false})
    const veil=new T.Mesh(frame.geometry,mat)
    veil.position.z=.001
    veil.userData.print=true
    veil.name='Mulberry paper'
    veil.visible=false
    veil.raycast=()=>{}
    frame.add(veil)
    return veil
  })
  function apply(o){
    const index=o[38]*2
    const loaded=prints[index]&&prints[index+1]
    for(let i=0;i<frames.length;i++){
      const m=frames[i].material
      if(loaded)m.map=prints[index+i]
      m.color.setScalar(o[37])
      const veil=masks[i]
      veil.visible=o[44]>0
      if(veil.visible)veil.material.opacity=o[44]
    }
    cover.rotation.z=o[32]
    top.position.x=o[33]
    top.rotation.y=o[34]
    top.position.y=o[35]
    turn(o)
  }
  const pairs=[0,2,4].map(i=>plates[i].title+'  /  '+plates[i+1].title)
  const singles=plates.map(p=>p.plate+'  ·  '+p.title)
  function title(id,o){
    if(id==='art')return o[12]?singles[o[45]*2+(o[39]>0?1:0)]:pairs[o[45]]
    if(id==='book'&&o[13]){
      const at=o[41]&&Math.abs(o[42]-(o[41]<0?1:0))>.5?o[43]:o[40]
      return at?pairs[at-1]:'Rain Room  /  Night shift'
    }
    return ''
  }
  return {apply,prepare,title}
}
