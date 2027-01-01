// Bind the authored props once. The per-frame path reads one fixed row of
// Blood output and updates transforms, including the objects targeted by the
// moving projector beams. Suppress the original 1:10000 "hidden" meshes.
export function bindProjection(T,rig,body,words,cap,bands,beam,aura,live){
  const get=n=>{
    const o=rig.getObjectByName(n)
    if(!o)throw Error('Missing projection element: '+n)
    return o
  }
  const list=(s,n)=>Array.from({length:n},(_,i)=>get(s+i))
  const stream=list('Pour ',15),spray=list('Splash ',10)
  const tears=list('RGB tear ',11),laser=list('Agave laser ',3)
  const glass=get('Caballito'),liquor=get('Golden pour')
  const up=new T.Vector3(0,1,0),tangent=new T.Vector3()
  body.rotation.order='YXZ'
  liquor.position.y=.1
  live(rig,t=>{
    const {text,glitch,row:d}=window.cityMotion.projection(t)
    body.visible=beam.visible=!text
    words.visible=text
    body.position.set(d[6],d[7],0)
    body.rotation.set(0,d[8],d[9])
    body.scale.setScalar(d[10])
    cap.visible=d[11]>.00011
    cap.scale.setScalar(d[11])
    cap.position.y=d[12]
    words.position.set(d[13],d[14],.42)
    words.rotation.y=d[15]
    glass.visible=d[16]>.00011
    glass.scale.setScalar(d[16])
    liquor.scale.set(d[17],d[18],d[17])
    liquor.visible=d[18]>.00011
    aura.material.color.setScalar(d[19])
    for(let i=0;i<bands.length;i++)bands[i].position.x=d[24+i]
    for(let i=0;i<tears.length;i++){
      const o=tears[i],k=39+i*3
      o.visible=glitch
      if(glitch){o.position.set(d[k],d[k+1],.68);o.scale.x=d[k+2]}
    }
    for(let i=0;i<laser.length;i++){
      const o=laser[i],k=72+i*2
      o.position.y=d[k];o.scale.setScalar(d[k+1])
    }
    for(let i=0;i<stream.length;i++){
      const o=stream[i],k=78+i*8
      o.visible=d[k+3]>.000005
      if(!o.visible)continue
      o.position.fromArray(d,k)
      o.scale.set(d[k+3],d[k+4],d[k+3])
      o.quaternion.setFromUnitVectors(up,tangent.fromArray(d,k+5))
    }
    for(let i=0;i<spray.length;i++){
      const o=spray[i],k=198+i*4
      o.visible=d[k+3]>.00011
      if(!o.visible)continue
      o.position.fromArray(d,k)
      o.scale.setScalar(d[k+3])
    }
  })
  return t=>window.cityMotion.projection(t)
}
