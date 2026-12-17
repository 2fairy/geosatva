import {mill} from './space-sauna-mill.js';

// The joints and variations in the glaze are filtered in the surface
// shader. A 6 m pool doesn't need thousands of individual tile meshes.
// Work in the same local metres on the bottom, mitres and tread blanks.
export function ceramic(mesh,pool,zc){
 const {material}=mesh;
 mesh.userData.polished=true;
 material.roughness=.34;
 material.onBeforeCompile=shader=>{
  shader.uniforms.basin={value:[zc,pool.across/2-pool.rim,pool.waterY]};
  const varying='varying vec3 tilePoint; varying vec3 tileFace;\n';
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   tilePoint=position;tileFace=normal;
   #ifdef USE_INSTANCING
    tilePoint=(instanceMatrix*vec4(position,1.)).xyz;
    tileFace=normalize(mat3(instanceMatrix)*normal);
   #endif`);
  shader.fragmentShader=varying+'uniform vec3 basin;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 tp=tilePoint-vec3(0.,basin.z,basin.x);
    vec2 grid=abs(tileFace.y)>.5?tp.xz:vec2(dot(tp.xz,vec2(-tileFace.z,tileFace.x)),tp.y);
    grid=grid/.063+.5;
    vec2 cell=floor(grid);
    vec2 du=max(fwidth(grid)*.55,.0001);
    vec2 joint=smoothstep(.021-du,.021+du,abs(fract(grid)-.5));
    float detail=1.-smoothstep(.19,.62,max(du.x,du.y));
    float grout=(1.-min(joint.x,joint.y))*detail;
    vec3 noiseCell=fract(cell.xyx*vec3(.1031,.103,.0973));
    noiseCell+=dot(noiseCell,noiseCell.yzx+33.33);
    float variation=(fract((noiseCell.x+noiseCell.y)*noiseCell.z)-.5)*detail;
    diffuseColor.rgb*=1.+variation*vec3(.54,.34,.29);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.225,.218),grout*.77);
    // Light through a rippled surface, with one soft pool of light
    // directly below each of the three apertures in the ceramic course.
    vec2 wave=tp.xz*vec2(8.7,11.3)+tp.y*vec2(6.7,4.2);
    wave+=.89*sin(wave.yx*1.17)+.25*sin(wave*.63+wave.yx*1.71);
    float crest=sin(wave.x+wave.y*.48)+cos(wave.y)+.41*sin(wave.x*.91-wave.y);
    float glint=1.-smoothstep(.01,.17+fwidth(crest),abs(crest));
    glint*=1.-smoothstep(.22,.85,fwidth(crest));
    float axial=max(-tp.z,.8660254*abs(tp.x)+.5*tp.z);
    float lamp=exp(-6.*max(0.,dot(tp.xz,tp.xz)-axial*axial)
      -2.95*abs(axial-basin.y)-2.4*abs(tp.y+.32));
    float submerged=1.-smoothstep(-.05,.006,tp.y);
    diffuseColor.rgb*=1.+submerged*(.23*glint-.07*crest);
   `)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+.3*grout+.08*variation,.2,.79);`)
   .replace('#include <opaque_fragment>',`
    outgoingLight+=submerged*(vec3(.045,.41,.37)*lamp+
     vec3(.022,.091,.088)*(glint*.56+.35)*diffuseColor.g);
    #include <opaque_fragment>`);
 };
 return mesh;
}

// Mill the lettering into a small enamel plaque. These marks remain
// readable in geometric exports as well as in the live room.
const strokes=[
 [[0,0],[4,0]],[[4,0],[4,3]],[[4,3],[4,6]],[[4,6],[0,6]],
 [[0,6],[0,3]],[[0,3],[0,0]],[[0,3],[4,3]]
];
const digits=['012345','12','01643','01623','5612','05623','056432','012','0123456','015623'];
// A rail folds through itself at acute joins (notably 1 and м). Machine
// each connected glyph from one outline and space the digital strokes.
const outlines={
 '1':[[.7,1.42],[2.28,-.32],[2.84,-.32],[2.84,5.64],[4,5.64],[4,6.34],[.8,6.34],[.8,5.64],[2.12,5.64],[2.12,.91],[1.21,1.93]],
 'м':[[-.35,6],[-.35,.76],[.29,.76],[2,3.32],[3.71,.76],[4.35,.76],[4.35,6],[3.65,6],[3.65,2.13],[2,4.59],[.35,2.13],[.35,6]],
 ',':[[.22,5.12],[.98,5.12],[.98,6.08],[.19,7],[-.29,6.66],[.22,5.87]]
};
function depthPlates(root,p,zc){
 const trim=mill('Отметки глубины','METAL'),label=p.waterDepth.toFixed(2).replace('.',',')+' м';
 const b=p.across/2-p.rim;
 for(const side of [-1,1]){
  const offset=Math.min(p.innerRadius/2-.24,p.parts.inside[0].w/2+.24);
  const at=(u,y,v)=>[side*(offset+u),p.top+y,zc+side*(b+.205+v)];
  const line=(a,c,height,width,tint)=>trim.rail([a,c],height,width,tint);
  line(at(-.211,.0006,0),at(.211,.0006,0),.0012,.158,0xba945a);
  line(at(-.205,.0017,0),at(.205,.0017,0),.001,.146,0x0b343b);
  let u=-.167;
  for(const char of label){
   const point=([x,z])=>at(u+x*.014,.0028,(z-3)*.015);
   if(outlines[char]){
    const shape=outlines[char].map(pt=>{const [x,,z]=point(pt);return [x,z]});
    trim.slab(shape,p.top+.0022,p.top+.0034,0xfff3d9);
   }else if(digits[char]){
    for(const i of digits[char]){
     const [a,c]=strokes[i].map(point);
     const d=a.map((v,j)=>Math.sign(c[j]-v)*.006);
     line(a.map((v,j)=>v+d[j]),c.map((v,j)=>v-d[j]),.0012,.0105,0xfff3d9);
    }
   }
   u+=char===','?.029:char===' '?.013:.076;
  }
 }
 const mesh=trim.build(root);
 mesh.userData.label=label;
}

export const nicheWidth=.32,nicheHeight=.102;
export function poolFittings(root,p,zc){
 const b=p.across/2-p.rim,y=p.waterY-.32;
 const frame=mill('Рамки и перемычки водослива','METAL');
 const light=mill('Подводные светильники','GLOW');
 const n=Math.ceil((b+.082)*2/Math.sqrt(3)/.128);
 for(let j=0;j<6;j++){
  const c=Math.cos(j*Math.PI/3),s=Math.sin(j*Math.PI/3);
  const at=(u,h,d)=>[c*u+s*(b+d),h,zc+c*(b+d)-s*u];
  // Small bridges span a real 45 mm dark recess. The sides of the
  // channel at a mitre are narrower than they are at the outer lip.
  for(let i=0;i<n;i++){
   const x=(2*(i+.5)/n-1)*(b+.058)/Math.sqrt(3);
   frame.rail([at(x,p.top-.004,.063),at(x,p.top-.004,.112)],.006,.013,0xbca276);
  }
  if(j%2===0)continue;
  const w=nicheWidth/2,h=nicheHeight;
  const strip=(layer,width,height,d,thickness,color)=>
   layer.rail([at(-width,y,d),at(width,y,d)],height,thickness,color);
  strip(frame,w,h,.014,.010,0x233d42);
  strip(frame,w-.006,h-.012,.0085,.001,0xb9996c);
  strip(frame,w-.013,h-.026,.0075,.001,0x19383b);
  strip(light,w-.022,h-.04,.0065,.001,0xe3faf4);
 }
 frame.build(root);
 const lens=light.build(root);
 lens.material.emissive.setHex(0xbdeff4);
 lens.material.emissiveIntensity=1.6;
 depthPlates(root,p,zc);
}
