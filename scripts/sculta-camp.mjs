// Bake just one prototype. Each plot in the editor reuses its vertex buffers.
import {loadSculta} from 'sculta-3d';
import {mkdir,writeFile} from 'node:fs/promises';
import {campUnits} from '../src/camp-units.js';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {withOpening} from '../src/opening-model.js';

const id=process.argv[2]??'hd6';
if(!/^[a-z0-9-]+$/i.test(id))throw Error('Invalid preset name');
const design=makeDesign(id),m=buildFrame(design),plans=deckPlan(m,design.accessories?.deck??2.5);
const entry=buildEntry(plans,design.accessories??{entry:'door'}, {},m.faces,m);
const group=campUnits({...withOpening(m,entry),plans},[{x:0,y:0,z:0}]);
const engine=await loadSculta(),session=engine.createSession();
try{
 const commands=[];
 for(const mesh of group.children){
  const name=mesh.name,p=mesh.geometry.attributes.position,lines=[];
  const color=name==='campDeck'?[.42,.25,.13]:mesh.material.color.toArray();
  for(let i=0;i<p.count;i++)lines.push('v '+p.getX(i)+' '+(-p.getZ(i))+' '+(p.getY(i)+mesh.instanceMatrix.array[13]));
  for(let i=1;i<=p.count;i+=3)lines.push('f '+i+' '+(i+1)+' '+(i+2));
  session.insertAsset(name+'.obj',new TextEncoder().encode(lines.join('\n')+'\n'));
  commands.push(name+' = load("'+name+'.obj") | mat("'+name+'",color=('+color.join(',')+'))');
 }
 const result=session.eval(commands.join('\n'),{strict:false});
 const parts=Object.values(result.parts);
 if(parts.length!==commands.length||parts.some(p=>!p.tris||p.nan_verts||p.degenerate_faces))throw Error(result.text);
 const bytes=session.exportSceneBytes('glb');
 if(new TextDecoder().decode(bytes.slice(0,4))!=='glTF')throw Error('Invalid camp GLB');
 await mkdir('outputs/sculta',{recursive:true});
 await writeFile('outputs/sculta/camp-'+id+'.glb',bytes);
 console.log(id,parts.map(p=>p.tris),bytes.length,result.warnings.slice(0,3));
}finally{
 session.free();
 for(const mesh of group.children){mesh.dispose();mesh.geometry.dispose();mesh.material.dispose()}
}
