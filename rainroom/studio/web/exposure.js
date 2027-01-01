// Blood supplies the exposure curves and shaders. During a move, keep the
// original frame for the pen lines and reduce a second copy for local light.
// All surfaces stay on the GPU. A settled shot goes straight to the canvas.
import optics from 'studio:optics' with {type:'json'}

export function lens(renderer,T){
  const canvas=renderer.domElement
  const uniforms={
    sceneIn:{value:null},iris:{value:null},
    drive:{value:new T.Vector2()},size:{value:new T.Vector2()}
  }
  const pass=fragmentShader=>new T.ShaderMaterial({
    uniforms,vertexShader:optics.lens.vertex,fragmentShader,
    depthWrite:false,depthTest:false,toneMapped:false
  })
  const gather=pass(optics.lens.gather),print=pass(optics.lens.print)
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),gather)
  quad.frustumCulled=false
  const view=new T.Scene(),eye=new T.Camera()
  view.add(quad)
  const light=new T.WebGLRenderTarget(1,1,{
    depthBuffer:false,stencilBuffer:false,generateMipmaps:true,
    minFilter:T.LinearMipmapLinearFilter
  })
  let input
  return (wide,close)=>{
    const amount=Math.max(wide,close)
    if(amount<=.001)return
    const {width:w,height:h}=canvas
    if(!input||input.image.width!==w||input.image.height!==h){
      input?.dispose()
      input=new T.FramebufferTexture(w,h)
      input.minFilter=input.magFilter=T.LinearFilter
      uniforms.sceneIn.value=input
      light.setSize(Math.ceil(w/4),Math.ceil(h/4))
      uniforms.size.value.set(w,h)
    }
    uniforms.drive.value.set(amount,1-close)
    renderer.copyFramebufferToTexture(input)
    quad.material=gather
    uniforms.iris.value=null
    renderer.setRenderTarget(light)
    renderer.render(view,eye)
    quad.material=print
    uniforms.iris.value=light.texture
    renderer.setRenderTarget(null)
    renderer.render(view,eye)
  }
}
