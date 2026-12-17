import {ShaderChunk} from 'three';

// Approximate a widening source with three footprints. Each depth sample
// contributes to the adjacent footprints in complementary proportions.
// The effective source includes diffuse skylight around the opening.
// This is a visual setting, not a measured solar angular diameter.
export const roomSunBands={
 contact:.20,middle:1.04,distant:3.14,
 small:{radius:.038,rows:[5,-7,-1,3]},
 wide:{radius:.14,rows:[-19,-1,-5,11,7,9,15,-17,-13,-3]}
};

// One sample per row and column, mirrored in pairs. A regular square
// grid can repeatedly land between the same 14 mm balusters. Keep the
// pattern fixed in light space, including when the camera is moving.
function spread(name,{radius,rows},weight){
 const n=rows.length;
 const taps=rows.map((row,i)=>'vec2('+[(2*i+1)/(2*n),row/(2*n)].join(',')+')');
 return `
  const vec2 ${name}[${n}]=vec2[${n}](${taps.join(',')});
  float ${name}Sum=0.;
  for(int j=0;j<${n};j++){
   vec2 shift=${name}[j]*roomSunScale.xy*${radius};
   vec2 gaps=vec2(roomGap(depthMap,uv+shift,z),roomGap(depthMap,uv-shift,z));
   ${name}Sum+=${weight}(gaps.x)+${weight}(gaps.y);
   roomOpen+=dot(step(gaps,vec2(0.)),vec2(1.));
  }
  blocked+=${name}Sum/${2*n}.;
 `;
}

const enabled='#if defined( USE_SHADOWMAP ) && defined( SHADOWMAP_TYPE_PCF ) && NUM_DIR_LIGHT_SHADOWS == 1 && !defined( USE_REVERSED_DEPTH_BUFFER )';
const varying=`\n${enabled}\n varying vec3 roomSunScale;\n#endif\n`;
// The orthographic shadow matrix already contains the clip-to-texture
// transform. Its row lengths give UV per metre and depth per metre even
// when moving the same furniture from the overview to the site's sun.
const measure=`
 ${enabled}
  mat3 roomProjection=transpose(mat3(directionalShadowMatrix[ 0 ]));
  roomSunScale=vec3(length(roomProjection[0]),length(roomProjection[1]),
                    1./max(1e-8,length(roomProjection[2])));
 #endif
`;
const {contact,middle,distant,small,wide}=roomSunBands;
const filter=varying+`
 ${enabled}
 float roomGap(sampler2D depthMap,vec2 uv,float z){
  return (z-unpackRGBAToDepth(textureLod(depthMap,uv,0.)))*roomSunScale.z;
 }
 float roomDistant(float gap){return smoothstep(${middle},${distant},gap);}
 float roomMiddle(float gap){return smoothstep(${contact},${middle},gap)-roomDistant(gap);}
 float roomSunShadow(sampler2D depthMap,vec2 mapSize,float intensity,float bias,float radius,vec4 coord){
  vec3 p=coord.xyz/coord.w;
  vec2 uv=p.xy;
  float z=p.z+bias;
  if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.||z>1.)return 1.;
  // Compare before interpolating. Three's packed RGBA depth texture
  // uses nearest sampling. Bilinear coverage keeps contact edges stable.
  vec2 texel=1./mapSize,f=fract(uv*mapSize-.5),base=uv-f*texel;
  vec4 gap=vec4(roomGap(depthMap,base,z),roomGap(depthMap,base+vec2(texel.x,0.),z),
                roomGap(depthMap,base+vec2(0.,texel.y),z),roomGap(depthMap,base+texel,z));
  vec4 closeMask=(1.-step(gap,vec4(0.)))*(1.-smoothstep(${contact},${middle},gap));
  vec2 line=mix(closeMask.xz,closeMask.yw,f.x);
  float blocked=mix(line.x,line.y,f.y);
  if(blocked>=.9999)return 1.-intensity;
  // A change of blocker depth between kernels can leave a residual
  // even when a continuous shell covers the entire light. Reuse the
  // hard test on these same samples to reject that false opening.
  float roomOpen=dot(step(gap,vec4(0.)),vec4(1.));
  ${spread('smallDisc',small,'roomMiddle')}
  ${spread('wideDisc',wide,'roomDistant')}
  return 1.-intensity*min(1.,max(blocked,1.-roomOpen));
 }
 #else
  #define roomSunShadow getShadow
 #endif
`;

// Only change the directional call on these room materials. The stock
// function remains available to spotlights and all other shadow modes.
const lights=ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap','roomSunShadow( directionalShadowMap');
export function roomShadows(shader){
 shader.vertexShader=shader.vertexShader
  .replace('#include <shadowmap_pars_vertex>','#include <shadowmap_pars_vertex>'+varying)
  .replace('#include <shadowmap_vertex>','#include <shadowmap_vertex>'+measure);
 shader.fragmentShader=shader.fragmentShader
  .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>'+filter)
  .replace('#include <lights_fragment_begin>',lights);
}
