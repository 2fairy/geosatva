import * as T from './three-runtime.js';
import {Reflector} from '../node_modules/three/examples/jsm/objects/Reflector.js';

// Use the real six-sided water mesh as the mask. Only the reflected
// view borrows a camera. The hull, slats, waterline and depths never move.
const waterVarying='varying vec4 poolProjected; varying vec2 poolXZ; varying vec2 poolSlope;\n';
const reflected=`
 #include <opaque_fragment>
 vec2 pos=poolXZ;
 vec2 waves=vec2(sin(dot(pos,vec2(19.,23.))+.72*sin(8.3*pos.y)),
                 sin(dot(pos,vec2(-27.,11.))+.96*sin(10.2*pos.x)));
 float r=distance(pos,vec2(.71,-.54));
 vec2 ring=(pos-vec2(.71,-.54))*(.09*sin(98.*r)*exp(-9.*abs(r-.41)));
 vec2 slope=.78*poolSlope+.0115*waves+ring;
 float mu=clamp(dot(normalize(vViewPosition),normal),0.,1.);
 float grazing=pow(1.-mu,3.);
 vec2 offset=(poolSlope+slope)*vec2(.032,.068);
 vec2 p=poolProjected.xy/max(.01,poolProjected.w)+offset;
 vec2 zone=min(p,1.-p);
 float inside=poolFresh*step(.01,poolProjected.w)*smoothstep(0.,.04,min(zone.x,zone.y));
 // Keep wet stone, the floor and the four submerged treads visible from
 // above. At a shallow viewing angle the light from the windows dominates.
 float F=.072+.76*grazing+.092*(1.-mu);
 float a=.51+grazing*.18+mu*.088;
 vec3 colour=outgoingLight*.49+vec3(.003,.019,.018)*(.7+mu);
 if(inside>.0){
  vec3 reflection=texture2D(poolMirror,p).rgb;
  reflection*=vec3(.79,.852,.87);
  float coefficient=inside*F;
  gl_FragColor.a=mix(a,1.,coefficient);
  gl_FragColor.rgb=mix(colour*a,reflection,coefficient)/gl_FragColor.a;
 }else gl_FragColor=vec4(colour,a);
`;

export function poolOptics(shader,uniforms){
 Object.assign(shader.uniforms,uniforms);
 shader.vertexShader=waterVarying+'uniform mat4 poolMatrix;\n'+shader.vertexShader
  .replace('#include <begin_vertex>',`
   #include <begin_vertex>
   poolXZ=position.xz;
   poolSlope=normal.xz;
   poolProjected=poolMatrix*vec4(position.x,-position.z,0.,1.);`);
 shader.fragmentShader=waterVarying+'uniform sampler2D poolMirror;uniform float poolFresh;\n'+
  shader.fragmentShader.replace('#include <opaque_fragment>',reflected);
}

export function poolReflections(stage,root,pool){
 const water=root.getObjectByProperty('name','Ватерлиния');
 if(!water?.userData.poolWater||!water.isMesh||!pool)return;
 const {material}=water;
 const old={shader:material.onBeforeCompile,key:material.customProgramCacheKey,draw:water.onBeforeRender};
 const key=old.key.call(material);
 let mirror,environment,time=-1;
 const placement=new T.Matrix4().makeRotationX(-Math.PI/2).setPosition(0,pool.waterY,0);
 const last=new T.Matrix4(),prior=new T.Matrix4(),vp=new T.Matrix4();
 const uniforms={poolMirror:{value:null},poolMatrix:{value:new T.Matrix4()},poolFresh:{value:0}};
 material.onBeforeCompile=function(shader,renderer){
  old.shader.call(this,shader,renderer);
  poolOptics(shader,uniforms);
 };
 material.customProgramCacheKey=()=>key+'|pool-water';
 material.needsUpdate=true;
 const cabin=root.getObjectByName('Парная');
 water.onBeforeRender=function(renderer,scene,camera,geometry,mat,group){
  old.draw.call(this,renderer,scene,camera,geometry,mat,group);
  const photo=stage.snapshotActive;
  if(!camera.isPerspectiveCamera||!photo&&(stage.walk||stage.enteringWalk||stage.renderTier<1||stage.cutaway)){
   uniforms.poolFresh.value=0;
   return;
  }
  // With the view stationary, reuse the depth-correct projection.
  // During a pan, sample the previous one until the next reflection.
  const now=performance.now();
  vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const still=vp.equals(prior);
  prior.copy(vp);
  const span=photo?1024:stage.renderTier>=2?640:384;
  const revision=stage.timeOfDay+'|'+stage.settingKind+'|'+stage.qualityMode?.forest?.complete+
   '|'+cabin?.userData.open+'|'+span;
  // Never reuse a low-resolution frame after a quality change. Track
  // both the previous request and the last rendered camera, so the end
  // of even a short pan always resolves to the exact final projection.
  if(!photo&&revision===environment&&mirror&&uniforms.poolFresh.value&&
     (vp.equals(last)||(!still&&now-time<114)))return;
  if(!mirror){
   mirror=new Reflector(new T.BufferGeometry(),{textureWidth:576,textureHeight:448,multisample:0,clipBias:.001});
   uniforms.poolMatrix.value=mirror.material.uniforms.textureMatrix.value;
   uniforms.poolMirror.value=mirror.getRenderTarget().texture;
  }
  mirror.getRenderTarget().setSize(Math.ceil(span*Math.min(camera.aspect,1)),Math.ceil(span/Math.max(1,camera.aspect)));
  mirror.matrixWorld.multiplyMatrices(water.matrixWorld,placement);
  if(camera.position.y<=mirror.matrixWorld.elements[13]+.002){
   uniforms.poolFresh.value=0;
   return;
  }
  // Avoid feeding the ripples back into their own texture. No change to
  // the existing geometry or the resident camera and its shadow pass.
  water.visible=false;
  try{
   mirror.onBeforeRender(renderer,scene,camera);
   uniforms.poolFresh.value=1;
   environment=revision;time=now;last.copy(vp);
  }finally{water.visible=true}
 };
 return {
  dispose(){
   water.onBeforeRender=old.draw;
   material.onBeforeCompile=old.shader;
   material.customProgramCacheKey=old.key;
   material.needsUpdate=true;
   mirror?.dispose();mirror?.geometry.dispose();
  }
 };
}
