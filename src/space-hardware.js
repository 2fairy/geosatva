import {Color} from './three-runtime.js';

// The hardware group owns its material. Do not recolour glazing, fabric,
// lights, water, glossy enamel, plants or the shared exterior scene.
const finishes={
 graphite:[0x344041,.47,.68],
 zinc:[0xbabeba,.33,.72],
 warm:[0xc79552,.35,.72]
};
export function finishHardware(root,mode){
 const finish=finishes[mode];
 if(!finish)return;
 const [color,roughness,metalness]=finish,tint=new Color(color);
 root.traverse(o=>{
  const m=o.material;
  if(!o.isMesh||!m?.color||m.transparent||m.vertexColors||o.userData?.polished||o.userData?.kasane||
   !(m.metalness>=.43&&m.metalness<.95)||m.emissive?.getHex())return;
  m.metalness=metalness;m.roughness=roughness;
  if(o.instanceColor){
   for(let i=0;i<o.count;i++)o.setColorAt(i,tint);
   o.instanceColor.needsUpdate=true;
   m.color.setHex(0xffffff);
  }else m.color.copy(tint);
 });
}
