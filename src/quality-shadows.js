import {localReflection} from './quality-probe.js';
import {ShaderChunk} from 'three';

// Three r180 packs directional depth as RGBA. Search for blockers in the
// orthographic sun map, then spread the filter according to their separation
// from the receiver. Keep stock point lights and non-PCF paths intact.
const chunk=ShaderChunk.shadowmap_pars_fragment;
const start=chunk.indexOf('vec2 texelSize',chunk.indexOf('float getShadow('));
const end=chunk.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )',start);
const filtered=chunk.slice(0,start)+`
 vec2 texel=1.0/shadowMapSize;
 float phase=6.2831853*fract(52.982*fract(dot(floor(shadowCoord.xy*shadowMapSize),vec2(.06711056,.00583715))));
 vec2 tap=vec2(cos(phase),sin(phase));
 mat2 spin=mat2(-.73737,.67549,-.67549,-.73737);
 float separation=0.,count=0.;
 for(int i=0;i<10;i++){
  vec2 offset=tap*texel*(float(i)*.97);
  float dz=shadowCoord.z-unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+offset));
  if(dz>.00012){separation+=dz;count+=1.;}
  tap=spin*tap;
 }
 // Convert depth to metres and project a finite light disc into texels.
 float radius=clamp(separation/max(count,1.)*sunPenumbra*shadowMapSize.x,1.15,13.);
 shadow=0.;
 for(int i=0;i<24;i++){
  vec2 offset=tap*texel*radius*sqrt((float(i)+.5)/24.);
  shadow+=texture2DCompare(shadowMap,shadowCoord.xy+offset,shadowCoord.z);
  tap=spin*tap;
 }
 shadow/=24.;
`+chunk.slice(end);

export function softSun(material,sun){
 const compile=material.onBeforeCompile,metal=material.metalness>.5,key=material.customProgramCacheKey();
 const camera=sun.shadow.camera;
 material.customProgramCacheKey=()=>key+'|softSun'+(metal?'|metal':'');
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  if(metal)localReflection(shader,ShaderChunk.envmap_physical_pars_fragment);
  shader.uniforms.sunPenumbra={value:.025*(camera.far-camera.near)/(camera.right-camera.left)};
  shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',
   'uniform float sunPenumbra;\n'+filtered);
 };
 material.needsUpdate=true;
}

// A repeatable cosine-weighted hemisphere, denser near the contact point.
// Use the pass's own depth uniforms so refitting the camera keeps metric edges.
export function contactShadows(pass){
 const {kernel,ssaoMaterial:ao,blurMaterial:blur}=pass;
 kernel.forEach((v,i)=>{
  const t=(i+.5)/kernel.length, z=Math.sqrt(((i*7)%kernel.length+.5)/kernel.length);
  const a=i*2.39996323,r=Math.sqrt(1-z*z);
  v.set(r*Math.cos(a),r*Math.sin(a),z).multiplyScalar(.045+.955*t*t);
 });
 ao.fragmentShader=ao.fragmentShader.replace(/vec2 noiseScale[^;]*;\s*vec3 random[^;]*;/,`
  float angle=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 axis=abs(viewNormal.z)<.95?vec3(0.,0.,1.):vec3(0.,1.,0.);
  vec3 basis=normalize(cross(viewNormal,axis));
  vec3 random=cos(angle)*basis+sin(angle)*cross(viewNormal,basis);`);
 const {cameraNear,cameraFar,tDepth}=ao.uniforms;
 Object.assign(blur.uniforms,{cameraNear,cameraFar,tDepth});
 blur.fragmentShader=`
  varying vec2 vUv;
  uniform sampler2D tDiffuse,tDepth;
  uniform vec2 resolution;
  uniform float cameraNear,cameraFar;
  float metres(vec2 uv){
   float d=texture2D(tDepth,uv).r;
   return cameraNear*cameraFar/mix(cameraFar,cameraNear,d);
  }
  void main(){
   float center=metres(vUv),total=0.,weight=0.;
   for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
    vec2 p=vec2(float(x),float(y));
    vec2 uv=vUv+p/resolution;
    float delta=(metres(uv)-center)/max(.018,center*.008);
    float w=exp2(-.22*dot(p,p)-delta*delta);
    total+=texture2D(tDiffuse,uv).r*w;
    weight+=w;
   }
   gl_FragColor=vec4(vec3(total/weight),1.);
  }`;
}
