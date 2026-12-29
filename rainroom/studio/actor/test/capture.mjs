// Run the shipped drape expression and current palette on WebGL2 and read
// the transformed points back. Covers the shader displacement which a
// CPU-only SkinnedMesh.applyBoneTransform() measurement would miss.
import {open} from '../../qa/browser.mjs'
import {clothDisplacement} from '../drape.js'
import {positions,pattern,idx,weights,count} from './mesh.mjs'
const encode=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
export async function capture(){
 const b=await open()
 try{
  const p=await b.newPage()
  await p.evaluate(({inputs,length,code})=>{
    const gl=document.createElement('canvas').getContext('webgl2')
    if(!gl)throw Error('WebGL2 required for garment regression')
    const program=gl.createProgram()
    function shader(type,source){
      const s=gl.createShader(type)
      gl.shaderSource(s,source)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(program,s)
    }
    shader(gl.VERTEX_SHADER,`#version 300 es
precision highp float;
in vec3 position;
in vec4 pattern;
in vec4 bone;
in vec4 weight;
uniform vec4 breath;
uniform vec4 fit;
uniform mat4 joint[51];
out vec3 skinned;
void main(){
 vec3 transformed=position;
 ${code}
 vec4 rest=vec4(transformed,1.);
 vec4 skin=joint[int(bone.x)]*rest*weight.x+
           joint[int(bone.y)]*rest*weight.y+
           joint[int(bone.z)]*rest*weight.z+
           joint[int(bone.w)]*rest*weight.w;
 skinned=skin.xyz;
 gl_Position=vec4(skinned,1.);
}`)
    shader(gl.FRAGMENT_SHADER,`#version 300 es
precision mediump float;
out vec4 c;
void main(){c=vec4(0.);}`)
    gl.transformFeedbackVaryings(program,['skinned'],gl.SEPARATE_ATTRIBS)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    for(const [name,base64] of Object.entries(inputs)){
      const data=Uint8Array.from(atob(base64),x=>x.charCodeAt(0))
      const loc=gl.getAttribLocation(program,name)
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
      gl.enableVertexAttribArray(loc)
      const xyz=name==='position'
      gl.vertexAttribPointer(loc,xyz?3:4,xyz?gl.FLOAT:gl.UNSIGNED_BYTE,name==='weight',0,0)
    }
    const target=gl.createBuffer()
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,target)
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,length*12,gl.STREAM_READ)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,target)
    gl.enable(gl.RASTERIZER_DISCARD)
    const xyz=new Uint8Array(length*12)
    const loc=key=>gl.getUniformLocation(program,key)
    window.sample=({palette,motion})=>{
      gl.uniform4fv(loc('breath'),motion.slice(0,4))
      gl.uniform4fv(loc('fit'),motion.slice(4))
      gl.uniformMatrix4fv(loc('joint[0]'),false,palette)
      gl.beginTransformFeedback(gl.POINTS)
      gl.drawArrays(gl.POINTS,0,length)
      gl.endTransformFeedback()
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,xyz)
      const error=gl.getError()
      if(error)throw Error('Transform feedback: '+error)
      let out=''
      for(let i=0;i<xyz.length;i+=32768)out+=String.fromCharCode(...xyz.subarray(i,i+32768))
      return btoa(out)
    }
  },{inputs:{position:encode(positions),pattern:encode(pattern),bone:encode(idx),weight:encode(weights)},length:count,code:clothDisplacement})
  return {
    close:()=>b.close(),
    async points(palette,motion){
      const str=await p.evaluate(x=>sample(x),{palette,motion})
      const buf=Buffer.from(str,'base64')
      return new Float32Array(buf.buffer,buf.byteOffset,count*3)
    }
  }
 }catch(e){await b.close();throw e}
}
