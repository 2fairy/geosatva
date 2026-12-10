import * as T from 'three';
import {relief} from './terrain.js';

const installed=new WeakSet();
export function addRealismShader(material,kind){
 if(!material||installed.has(material))return;
 installed.add(material);
 const original=material.onBeforeCompile;
 material.onBeforeCompile=shader=>{
  original?.(shader);
  shader.vertexShader='varying vec3 realismWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrealismWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
  shader.fragmentShader='varying vec3 realismWorld;\n'+shader.fragmentShader;
  const field=kind==='shell'
   ? '0.5+0.25*sin(realismWorld.x*3.1+realismWorld.y*1.7)*sin(realismWorld.z*2.7-realismWorld.y*1.1)'
   : kind==='glass'
    ? '0.5+0.5*sin(realismWorld.x*13.0+realismWorld.y*4.0)'
    : '0.5+0.5*sin(realismWorld.x*21.0+sin(realismWorld.z*8.0)*0.45)';
  const weather=kind==='shell'
   ? 'float lowerDust=1.0-smoothstep(0.18,1.35,realismWorld.y); diffuseColor.rgb*=1.0-lowerDust*(0.012+0.018*realismVariation);'
   : kind==='glass'
    ? 'diffuseColor.rgb*=mix(0.97,1.01,realismVariation);'
    : kind==='deck-board'
     ? 'float boardVariation=fract(sin(floor(realismWorld.z*6.9)*91.73)*43758.5453); diffuseColor.rgb*=mix(0.92,1.07,boardVariation);'
     : 'diffuseColor.rgb*=mix(0.98,1.02,realismVariation);';
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\nfloat realismVariation=${field};\ndiffuseColor.rgb*=mix(0.95,1.05,realismVariation);\n${weather}`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*mix(0.89,1.11,realismVariation),0.04,1.0);');
  if(kind!=='glass'){
   const height=kind==='shell'
    ? '0.0025*sin(realismWorld.x*9.0+realismWorld.y*2.0)*sin(realismWorld.z*8.0)'
    : '0.0012*sin(realismWorld.z*48.0+sin(realismWorld.x*3.0)*0.7)';
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    float realismHeight=${height};
    vec3 realismX=normalize(dFdx(-vViewPosition));
    vec3 realismY=normalize(dFdy(-vViewPosition));
    vec3 realismR1=cross(realismY,normal);
    vec3 realismR2=cross(normal,realismX);
    float realismDet=dot(realismX,realismR1)*faceDirection;
    normal=normalize(abs(realismDet)*normal-sign(realismDet)*(dFdx(realismHeight)*realismR1+dFdy(realismHeight)*realismR2));`);
  }
 };
 material.customProgramCacheKey=()=>`realism-${kind}`;
 material.needsUpdate=true;
}
function radialTexture(rgb){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,3,64,64,64);
 g.addColorStop(0,`rgba(${rgb},.55)`);g.addColorStop(1,`rgba(${rgb},0)`);
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 return new T.CanvasTexture(canvas);
}
// One layer shared by all times of day: two tiny shader variations, a single
// batched contact-shadow draw and a warm, unshadowed patch at the entrance.
export class RealismLayer{
 constructor(stage){
  this.stage=stage;this.group=new T.Group();stage.scene.add(this.group);
  for(const mat of stage.fills.slice(0,2))addRealismShader(mat,'shell');
  for(const mat of stage.fills.slice(2))addRealismShader(mat,'glass');
  this.shadowTexture=radialTexture('15,20,16');this.warmTexture=radialTexture('255,171,89');this.time='day';
 }
 setLighting(key){this.time=key;if(this.warm)this.warm.visible=this.group.visible&&(key==='evening'||key==='night')}
 clear(){for(const child of [...this.group.children]){this.group.remove(child);child.geometry?.dispose();child.material?.dispose()}this.warm=null}
 sync(){
  const s=this.stage;this.clear();this.group.visible=!!s.filled;
  if(s.deckFinishes){addRealismShader(s.deckFinishes.boards,'deck-board');addRealismShader(s.deckFinishes.beam,'deck-beam')}
  if(!s.filled||!s.plans?.length)return;
  const positions=[],uv=[];
  const contact=(x,z,y,rx,rz)=>{
   const q=[[-rx,-rz,0,0],[rx,-rz,1,0],[rx,rz,1,1],[-rx,rz,0,1]];
   for(const i of [0,1,2,0,2,3]){const [dx,dz,u,v]=q[i];positions.push(x+dx,y,z+dz);uv.push(u,v)}
  };
  for(const plan of s.plans){
   for(const pile of plan.piles)contact(pile.x,pile.y,-.875+relief(pile.x,pile.y),.45,.45);
   // The shell meets the deck along the inner ring; soft spots read as one
   // continuous grounded edge without another shadow-map pass.
   for(const p of plan.ring)contact(p.x,p.y,.006,.6,.6);
  }
  if(s.furniturePreview){
   const {position,rotation}=s.furniturePreview,c=Math.cos(rotation.y),sn=Math.sin(rotation.y);
   for(const localX of [-.86,0,.86])contact(position.x+c*localX,position.z-sn*localX,.009,localX? .5:.32,localX? .45:.32);
  }
  if(positions.length){
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map:this.shadowTexture,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide}));
   mesh.renderOrder=1;this.group.add(mesh);
  }
  if(s.entryPreview){
   const e=s.entryPreview,z=.85,x=e.position.x+Math.sin(e.rotation.y)*z,w=e.position.z+Math.cos(e.rotation.y)*z;
   this.warm=new T.Mesh(new T.PlaneGeometry(3.3,2.4),new T.MeshBasicMaterial({map:this.warmTexture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
   this.warm.rotation.x=-Math.PI/2;this.warm.position.set(x,.012,w);this.warm.visible=this.time==='evening'||this.time==='night';this.group.add(this.warm);
  }
 }
 dispose(){this.clear();this.group.removeFromParent();this.shadowTexture.dispose();this.warmTexture.dispose()}
}
