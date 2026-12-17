// Pool surfaces use the room's existing procedural grain. A single
// world-aligned field lets adjacent facets share continuous reflected
// light. This is a material effect, not a ray-traced energy simulation.
const floor=`
 vec2 slab=rp.xz/vec2(.82,.61);
 vec2 seam=abs(fract(slab+.5)-.5);
 vec2 foot=fwidth(slab);
 vec2 bands=smoothstep(.002-foot,.002+foot,seam);
 float joint=(1.-min(bands.x,bands.y))*max(0.,1.-max(foot.x,foot.y)*53.);
 vec2 id=floor(slab+.5);
 float tileTone=fract(dot(id,vec2(.561,.723)));
 float wetArea=smoothstep(-.19,.137,cloud+fleck*.059);
 diffuseColor.rgb*=mix(.83,1.15,tileTone)*(1.-.61*joint)*mix(1.,.68,wetArea);
 relief=.53*relief+.13*fleck-.09*joint;
`;
const wall=`
 vec2 coord=rp.xz-wetCenter.xy;
 float perimeter=max(abs(coord.y),abs(coord.x)*.8660254+abs(coord.y)*.5)-wetCenter.z;
 vec2 beam=vec2(atan(coord.y,coord.x)*3.9,rp.y);
 vec2 causticP=beam*vec2(6.6,9.3);
 causticP+=1.01*sin(causticP.yx*1.62+1.6)+.38*cos(causticP*.62);
 float line=sin(causticP.x+.87*causticP.y)+cos(causticP.y)+sin(.72*causticP.x-causticP.y);
 float soft=smoothstep(.62,1.,1.-abs(line)*.45);
 float reflectedWave=(.36*soft+1.41*pow(soft,7.))*smoothstep(-.13,.12,cloud+.09);
 float halo=exp(-2.2*max(0.,perimeter-.52)-1.44*abs(rp.y-.53));
 float flicker=reflectedWave*halo*(1.-smoothstep(.97,1.8,rp.y));
 diffuseColor.rgb*=.74-.21*cloud+fleck*.08;
 relief*=.42;
`;
export function wetFinish(mat,role,pool){
 if(!pool||!['floor','wall','plinth'].includes(role))return;
 const slab=role==='floor';
 const key=mat.customProgramCacheKey(),before=mat.onBeforeCompile;
 mat.customProgramCacheKey=()=>key+'|pool-'+(slab?'floor':'wall');
 mat.onBeforeCompile=shader=>{
  before.call(mat,shader);
  shader.uniforms.wetCenter={value:[...pool.center,pool.across/2]};
  shader.fragmentShader='uniform vec3 wetCenter;\n'+shader.fragmentShader
   .replace('#include <alphamap_fragment>',(slab?floor:wall)+'\n#include <alphamap_fragment>');
  if(slab){
   shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
    roughnessFactor=clamp(mix(.68,.35,wetArea)+.17*joint,.2,.9);
    #include <metalnessmap_fragment>`);
  }else{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    outgoingLight+=vec3(.11,.202,.215)*flicker*(.35+max(outgoingLight.g,.08));
    #include <opaque_fragment>`);
  }
 };
}
