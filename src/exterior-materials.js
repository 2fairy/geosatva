import * as T from 'three';

// A repeatable strip of sawn softwood. Bend the growth lines around knots
// in board coordinates so the grain stays aligned on sloping rails.
export function softwood(){
 const canvas=document.createElement('canvas'),w=1024,h=192;
 canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(w,h);
 let seed=1271;
 const random=()=>(seed=seed*16807%2147483647)/2147483647;
 const knots=[[203,48,8],[711,136,5],[928,78,3]];
 for(let x=0;x<w;x++){
  const phase=x*2*Math.PI/w;
  for(let y=0;y<h;y++){
   let v=y+1.8*Math.sin(phase+y*.06)+.6*Math.sin(3*phase+.1*y),stain=0;
   for(const [cx,cy,r] of knots){
    const dx=(x-cx)/(1.7*r),dy=(y-cy)/r,d=dx*dx+dy*dy;
    if(d>80)continue;
    v-=r*dy*5/(d+5);
    stain+=Math.max(0,1-d)*66+Math.exp(-Math.abs(d-1)*3)*25;
   }
   const growth=v*.81+2.6*Math.sin(v*.16)+.3*Math.sin(phase*4+v*.4);
   const shade=5*Math.sin(v*.22)+3*Math.sin(v*3.3)-18*Math.pow(.5+.5*Math.cos(growth),6)+10*(random()-.5)-stain;
   const i=(y*w+x)*4;
   pixels.data[i]=211+shade*.8;pixels.data[i+1]=172+shade;pixels.data[i+2]=129+shade;pixels.data[i+3]=255;
  }
 }
 ctx.putImageData(pixels,0,0);
 const texture=new T.CanvasTexture(canvas);
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.colorSpace=T.SRGBColorSpace;
 texture.anisotropy=4;
 return texture;
}

// Overlap matching forest edges, with a smooth transition across the join.
// Both the grounded panorama and window reflections use this same image.
export function panorama(image){
 const canvas=document.createElement('canvas');
 const overlap=Math.round(image.width*.028);
 const width=canvas.width=image.width-overlap,height=canvas.height=image.height;
 const ctx=canvas.getContext('2d');
 ctx.drawImage(image,0,0);
 for(let x=0;x<overlap;x++){
  ctx.globalAlpha=.5+.5*Math.cos(Math.PI*x/(overlap-1));
  ctx.drawImage(image,width+x,0,1,height,x,0,1,height);
 }
 const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;
 texture.wrapS=T.RepeatWrapping;
 texture.anisotropy=4;
 return texture;
}

// A small, mipmapped scalar map keeps the powder-coated finish quiet
// at a distance. Both selection states reuse the same texture.
function powderCoat(){
 const size=128,data=new Uint8Array(size*size*4);
 let seed=127;
 for(let i=0;i<data.length;i+=4){
  seed=seed*16807%2147483647;
  data[i+1]=158+Math.round(seed/2147483647*96);
  data[i+3]=255;
 }
 const map=new T.DataTexture(data,size,size);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.generateMipmaps=true;
 map.magFilter=T.LinearFilter;
 map.minFilter=T.LinearMipmapLinearFilter;
 map.needsUpdate=true;
 return map;
}

// One low-resolution environment for the standard material's roughness
// levels. The original, full-size forest is reserved for the background.
export function facadeEnvironment(source){
 const canvas=document.createElement('canvas');
 canvas.width=1024;canvas.height=512;
 const ctx=canvas.getContext('2d');
 ctx.drawImage(source.image,0,0,canvas.width,canvas.height);
 const map=new T.CanvasTexture(canvas);
 map.mapping=T.EquirectangularReflectionMapping;
 map.colorSpace=T.SRGBColorSpace;
 return map;
}

export function cladding(){
 const surface={side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2};
 const roughnessMap=powderCoat();
 const panels=[0x414347,0x4a4c50].map(color=>{
  const mat=new T.MeshStandardMaterial({...surface,color,roughness:.71,roughnessMap,metalness:.28,envMapIntensity:.52});
  mat.userData.interior={value:0};
  mat.onBeforeCompile=shader=>{
   shader.uniforms.interiorGlow=mat.userData.interior;
   shader.fragmentShader='uniform float interiorGlow;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    if(!gl_FrontFacing) {
     metalnessFactor=0.;
     roughnessFactor=.94;
     totalEmissiveRadiance+=vec3(.11)+vec3(1.,.43,.125)*interiorGlow;
    }
   `).replace('#include <color_fragment>',`
    #include <color_fragment>
    if (!gl_FrontFacing) diffuseColor.rgb = vec3(.72);
   `);
  };
  return mat;
 });
 const glass=[0x789ead,0x93bac7].map(color=>{
  const mat=new T.MeshStandardMaterial({
   ...surface,side:T.FrontSide,color,transparent:true,opacity:.32,depthWrite:false,
   metalness:0,roughness:.095,envMapIntensity:1.51
  });
  mat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float grazing = 1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
    diffuseColor.a = mix(diffuseColor.a, 0.92, pow(grazing, 5.0));
    // Alpha blending must not attenuate the dielectric reflection twice.
    // Keep this inexpensive approximation without a transmission render pass.
    outgoingLight -= 0.70 * (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse);
    outgoingLight += (reflectedLight.directSpecular + reflectedLight.indirectSpecular)
      * (1.0 / max(diffuseColor.a, 0.04) - 1.0);
    #include <opaque_fragment>
   `);
  };
  return mat;
 });
 return [...panels,...glass];
}
