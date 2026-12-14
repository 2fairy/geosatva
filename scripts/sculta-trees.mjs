// Bake reference forest templates through the same local Sculta pipeline
// as the houses. The interactive renderer retains per-vertex tints and UVs.
import {loadSculta} from 'sculta-3d';
import {mkdir,writeFile} from 'node:fs/promises';
import {portraitTree,treeTemplate} from '../src/snapshot-trees.js';


function obj(geometry){
 const p=geometry.getAttribute('position'),lines=[];
 for(let i=0;i<p.count;i++)lines.push('v '+p.getX(i)+' '+(-p.getZ(i))+' '+p.getY(i));
 for(let i=1;i<=p.count;i+=3)lines.push('f '+i+' '+(i+1)+' '+(i+2));
 return new TextEncoder().encode(lines.join('\n')+'\n');
}
const engine=await loadSculta();
await mkdir('outputs/sculta',{recursive:true});
for(const key of [0,1,2,3])for(const distant of [false,true]){
 const d=treeTemplate(key),{familyId}=d;
 const tree=portraitTree(d,distant),session=engine.createSession();
 const name=familyId+(key%2?'-b':'')+(distant?'-far':'-near');
 try{
  const commands=tree.children.map((mesh,i)=>{
   const part=i?'crown':'trunk';
   session.insertAsset(part+'.obj',obj(mesh.geometry));
   const color=i?'0.19,0.28,0.08':familyId==='T11'?'0.21,0.13,0.08':'0.66,0.64,0.56';
   return part+' = load("'+part+'.obj") | mat("'+part+'",color=('+color+'))';
  });
  const result=session.eval(commands.join('\n'),{strict:false});
  const parts=Object.values(result.parts);
  if(parts.length!==2||parts.some(p=>!p.tris||p.nan_verts||p.degenerate_faces))throw Error(result.text);
  const bytes=session.exportSceneBytes('glb');
  if(new TextDecoder().decode(bytes.slice(0,4))!=='glTF')throw Error(name);
  await writeFile('outputs/sculta/'+name+'.glb',bytes);
  console.log(name,parts.reduce((s,p)=>s+p.tris,0),'triangles',bytes.length,'bytes',result.warnings.length,'diagnostics');
 }finally{
  session.free();
  for(const mesh of tree.children){
   mesh.geometry.dispose();mesh.material.map?.dispose();mesh.material.dispose();
  }
 }
}
