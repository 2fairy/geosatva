// Rebuild the assembled parked vehicle using the local Sculta engine.
// Runtime batches keep their per-vertex colours, shared OBJ uses finish tints.
import {loadSculta} from 'sculta-3d';
import {mkdir,writeFile} from 'node:fs/promises';
import {gardenCar} from '../src/garden-car.js';

function obj(geometry){
 const p=geometry.getAttribute('position'),lines=[];
 for(let i=0;i<p.count;i++)lines.push('v '+p.getX(i)+' '+(-p.getZ(i))+' '+p.getY(i));
 for(let i=1;i<=p.count;i+=3)lines.push('f '+i+' '+(i+1)+' '+(i+2));
 return new TextEncoder().encode(lines.join('\n')+'\n');
}
const engine=await loadSculta(),session=engine.createSession(),car=gardenCar();
try{
 const commands=car.children.map(mesh=>{
  const name=mesh.name.slice('wagon-'.length),rgb=mesh.geometry.attributes.color.array.slice(0,3);
  session.insertAsset(name+'.obj',obj(mesh.geometry));
  return name+' = load("'+name+'.obj") | mat("'+name+'",color=('+rgb.join(',')+'))';
 });
 const result=session.eval(commands.join('\n'),{strict:false});
 const parts=Object.values(result.parts);
 if(parts.length!==commands.length||parts.some(p=>!p.tris||p.nan_verts||p.degenerate_faces))throw Error(result.text);
 const bytes=session.exportSceneBytes('glb');
 if(new TextDecoder().decode(bytes.slice(0,4))!=='glTF')throw Error('Missing Sculta vehicle');
 await mkdir('outputs/sculta',{recursive:true});
 await writeFile('outputs/sculta/garden-car.glb',bytes);
 console.log('Garden car',parts.reduce((s,p)=>s+p.tris,0),'triangles',bytes.length,'bytes');
 console.log(result.warnings);
}finally{
 session.free();
 for(const mesh of car.children){mesh.geometry.dispose();mesh.material.dispose()}
}
