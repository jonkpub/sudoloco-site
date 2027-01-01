// Upload the largest sign paintings before the first step. Each one can
// flush an entire queue of paths, gradients and shadows on a slow canvas.
// The smaller prints and the exterior shaders fit between landing frames.
export async function prepareCity(renderer,scene,camera,progress,renderFigureDepth){
  const early=[],later=[],seen=new Set()
  scene.traverse(mesh=>{
    const map=mesh.material?.map,image=map?.image
    if(!map?.isCanvasTexture||!image||image.id||map.isRenderTargetTexture||seen.has(image))return
    const name=mesh.name
    const print=/^(Arcade |Market circuit |After dark |夜猫線|anthropics • neon|Screenprint|Static • Desk tequila |SudoLoco • tequila sticker)/.test(name)
    const skyline=/^(Static • Skyline |Neon • |Cracked enamel|Rain banks|Offices |Beacon [0-9]|Automatic door |Ward details|Typhoon sky)/.test(name)
    if(!print&&!skyline)return
    seen.add(image)
    if(/^(Arcade [18] · |Market circuit |夜猫線|SudoLoco • tequila sticker)/.test(name))early.push(map)
    else later.push(()=>renderer.initTexture(map))
  })
  for(const [i,map] of early.entries()){
    renderer.initTexture(map)
    await progress(.95+.03*(i+1)/early.length)
  }

  // The landing lights are in their final positions after actor setup.
  return ()=>{
    const jobs=[]
    for(const name of ['Skyline','Night district','Rain','SeatAnchor']){
      const group=scene.getObjectByName(name)
      if(!group)continue
      jobs.push(()=>{
        const programs=renderer.info?.programs
        const first=programs?.length
        renderer.compile(group,camera,scene)
        // Three r187 defers uniform discovery until the first draw. When
        // available, spread that cost across the remaining idle slots.
        if(Array.isArray(programs)){
          for(const program of programs.slice(first)){
            if(typeof program.getUniforms==='function')jobs.push(()=>program.getUniforms())
          }
        }
      })
    }
    jobs.push(...later)
    // The figure has a private depth pass. Compiling the visible meshes
    // misses its alpha-tested masks. Prime that target behind the door.
    jobs.push(()=>renderFigureDepth(renderer,camera))
    function next(){
      // A skip or a slow device can reach the window before we finish.
      if(window.apartmentExterior||renderer.getContext().isContextLost())return
      jobs.shift()()
      if(!jobs.length)return
      if(window.requestIdleCallback)requestIdleCallback(next,{timeout:40})
      else requestAnimationFrame(next)
    }
    if(jobs.length)requestAnimationFrame(next)
  }
}
