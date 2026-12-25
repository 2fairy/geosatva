// Display references, not manufacturer colour codes. HD7 shell swatches
// and the original GeoSatva editor's graphite powder coat.
export const finishes={
 silver:{label:'Серебро',color:0xa4b2bb,roughness:.64,metalness:.43,reflection:1.05},
 gray:{label:'Графит',color:0x414347,roughness:.81,metalness:.28,reflection:.67},
 gold:{label:'Золото',color:0xe2c585,roughness:.52,metalness:.68,reflection:1.26}
};
export function applyFinish(stage){
 const f=finishes[stage.finish]??finishes.silver;
 for(const pair of [stage.fills,stage.roofFills,stage.triaPlinth]){
  for(let i=0;i<2;i++){
   const m=pair?.[i];
   if(!m)continue;
   m.color.setHex(f.color).multiplyScalar(i?1:.91);
   m.metalness=f.metalness;
   m.roughness=pair===stage.triaPlinth?f.roughness*.8:f.roughness;
   m.envMapIntensity=f.reflection;
  }
 }
}
