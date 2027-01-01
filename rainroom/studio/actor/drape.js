// Garment amplitudes are baked by rig.main. The actor module supplies a
// shared pose for the surface, outline and both kinds of shadow. Deform in
// rest space before skinning so a buckle and its facing stay registered.
export function drape(T,mesh,outline,pixels){
 clothSurface(T,mesh.material,pixels)
 const motion={value:new T.Vector4()},fit={value:new T.Vector4()}
 mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 mesh.customDistanceMaterial=new T.MeshDistanceMaterial()
 for(const material of [mesh.material,outline,mesh.customDepthMaterial,mesh.customDistanceMaterial]){
   const setup=material.onBeforeCompile
   material.onBeforeCompile=function(shader,renderer){
     setup.call(this,shader,renderer)
     shader.uniforms.breath=motion
     shader.uniforms.fit=fit
     shader.vertexShader='attribute vec4 pattern; uniform vec4 breath; uniform vec4 fit;\n'+shader.vertexShader.replace('#include <skinning_vertex>',`
${clothDisplacement}
       #include <skinning_vertex>`)
   }
 }
 return values=>{
   motion.value.fromArray(values,15)
   fit.value.fromArray(values,19)
 }
}

// Keep the direction of the fibres fixed to Rowan's bind pose. Distinct
// scales avoid a visible tile at the wide shot. The shader reads two values
// from each footprint and reuses them for shadow detail and pigment.
let weave
function clothTexture(T,pixels){
 if(pixels.length!==256*256*2)throw Error('Incorrect fabric tile')
 if(weave?.image.data.buffer===pixels.buffer)return weave
 const cloth=new T.DataTexture(pixels,256,256,T.RGFormat)
 cloth.magFilter=T.LinearFilter
 cloth.wrapS=cloth.wrapT=T.RepeatWrapping
 cloth.minFilter=T.LinearMipmapLinearFilter
 cloth.generateMipmaps=true
 cloth.needsUpdate=true
 return weave=cloth
}
export function clothSurface(T,material,pixels,arm=false){
 const cloth=clothTexture(T,pixels)
 material.onBeforeCompile=shader=>{
   shader.uniforms.weave={value:cloth}
   const vertex=arm?'attribute vec3 unpressed;\n':''
   const coords=arm?'unpressed,7.0':'position,pattern.x'
   shader.vertexShader=vertex+'varying vec4 swatch;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     swatch=vec4(${coords});
     #include <begin_vertex>`)
   shader.fragmentShader='varying vec4 swatch;uniform sampler2D weave;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     float layer=swatch.w;
     if(layer>1.5){
       vec3 p=swatch.xyz;
       vec2 st=vec2(p.x-.58*p.y,p.z+.14*p.y);
       vec2 uv=vec2(p.y+.87*p.x,p.z-.19*p.x);
       vec2 brush=texture2D(weave,st*vec2(4.3,2.44)).rg-.5;
       vec2 fibre=texture2D(weave,uv*vec2(7.1,5.83)).rg-.5;
       float cotton=1.-step(.5,min(abs(layer-4.),abs(layer-7.)));
       float jean=step(9.5,layer);
       float wash=brush.r*.65+fibre.r*.35;
       float tooth=brush.g*.62+fibre.g*.38;
       float base=.42*cotton+.32*jean+.16;
       float ink=dot(outgoingLight,vec3(.28,.59,.13));
       float lift=.91+.155*smoothstep(.032,.143,ink)+.058*smoothstep(.15,.25,ink);
       float value=lift+base*wash+(.29+.12*jean)*tooth;
       // A little cool bounce in a compressed fold; leave the drawn hems
       // and contrasting ink lines dark.
       float bright=smoothstep(.021,.081,ink);
       float rim=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
       vec3 dye=vec3(1.15,1.14,1.175)+.09*cotton+.18*(1.-cotton);
       outgoingLight*=mix(vec3(1.),dye*value,bright);
       outgoingLight+=bright*(vec3(.007,.008,.014)*(.86+tooth)+rim*vec3(.048,.033,.022));
     }
     #include <opaque_fragment>`)
 }
}

export const clothDisplacement=`
       float id=pattern.x;
       if(id>0.5){
         float swing=breath.y;
         float follow=breath.z;
         float flex=position.x<0. ? fit.z : fit.w;
         float push=pattern.w/255.;
         vec2 folds=(pattern.yz-128.)*(.012/255.);
         if(id<4.5){
           // Thoracic expansion; the canvas hangs further from the chest.
           float ribs=smoothstep(.97,1.28,position.z)*(1.-smoothstep(1.33,1.46,position.z));
           transformed.xy+=position.xy*breath.x*ribs;
           transformed.z+=.0013*breath.x*72.*ribs;
           if(id>1.5){
             transformed.xy+=folds*(.55*swing+.43*follow+.24*breath.w);
             transformed.z+=push*fit.x;
             transformed.x+=push*.0029*follow;
           }
         }else if(id>5.5 && id<7.5){
           transformed.xy+=folds*(.55*swing*sign(position.x)+.71*flex+.19*breath.w);
           transformed.z+=push*(.006*flex-.0028*follow*sign(position.x));
         }else if(id==8.){
           transformed.x+=fit.y*push;
           transformed.y-=push*(.0024*follow+.008*fit.x);
         }else if(id==9.){
           transformed.x+=.0048*push*follow;
           transformed.z+=.0027*push*breath.w;
         }else if(id==10.){
           transformed.xy+=folds*(.59*swing*sign(position.x)-.39*follow);
         }
       }
`
