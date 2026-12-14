// Bake the three pond surfaces in metres. Convert Y-up to Z-up.
import {loadSculta} from 'sculta-3d';
import {mkdir,writeFile} from 'node:fs/promises';
import {estatePond} from '../src/estate-pond.js';

const engine=await loadSculta(),session=engine.createSession(),pond=estatePond();
try{
 const commands=[];
 for(const mesh of pond.children){
  const name=mesh.name,p=mesh.geometry.attributes.position,colors=mesh.geometry.attributes.color;
  const lines=[],tint=[0,0,0];
  for(let i=0;i<p.count;i++){
   lines.push('v '+p.getX(i)+' '+(-p.getZ(i))+' '+p.getY(i));
   for(let j=0;j<3;j++)tint[j]+=colors.getComponent(i,j)/p.count;
  }
  for(let i=1;i<=p.count;i+=3)lines.push('f '+i+' '+(i+1)+' '+(i+2));
  session.insertAsset(name+'.obj',new TextEncoder().encode(lines.join('\n')+'\n'));
  commands.push(name+' = load("'+name+'.obj") | mat("'+name+'",color=('+tint.join(',')+'))');
 }
 const result=session.eval(commands.join('\n'),{strict:false});
 const parts=Object.values(result.parts);
 if(parts.length!==commands.length||parts.some(part=>!part.tris||part.nan_verts||part.degenerate_faces))throw Error(result.text);
 const bytes=session.exportSceneBytes('glb');
 if(new TextDecoder().decode(bytes.slice(0,4))!=='glTF')throw Error('Invalid pond GLB');
 await mkdir('outputs/sculta',{recursive:true});
 await writeFile('outputs/sculta/estate-pond.glb',bytes);
 console.log(parts.map(p=>p.tris),bytes.length,result.warnings.length);
}finally{
 session.free();
 for(const mesh of pond.children){
  mesh.geometry.dispose();mesh.material.map?.dispose();mesh.material.dispose();
 }
}
