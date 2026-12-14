// Bake each visual layer of an editor preset as a Sculta assembly in metres.
// The skins are open render surfaces, not boolean operands or solid stock.
import * as T from 'three';
import {loadSculta} from 'sculta-3d';
import {mkdir,writeFile} from 'node:fs/promises';
import {makeDesign,designs} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {ExteriorStage} from '../src/exterior-stage.js';
import {cladding} from '../src/exterior-materials.js';

function build(design){
 const mat=new T.MeshStandardMaterial(),wood=Array(4).fill(mat);
 const stage=Object.assign(Object.create(ExteriorStage.prototype),{
  scene:new T.Scene(),fills:cladding(),innerTrim:mat,lining:mat,interiorPlywood:mat,revealBack:mat,cassetteBack:mat,profileMaterial:mat,trim:mat,wood,activeWood:wood,seamWood:wood,
  deckFinishes:{beam:mat,steel:mat,boards:mat},scaleGuide:{update(){}},r:{shadowMap:{}},draw(){},fit(){}
 });
 stage.setAccessories(design.accessories);
 stage.setFilled(true);
 stage.show(buildFrame(design),1);
 stage.group.updateMatrixWorld(true);
 return stage;
}

function layer(root,skip=[]){
 const points=new Map(),vertices=[],faces=[],v=new T.Vector3(),world=new T.Matrix4();
 function visit(node){
  if(skip.includes(node))return;
  if(node.isMesh){
   const {index,attributes:{position:p}}=node.geometry;
   for(let j=0;j<(node.isInstancedMesh?node.count:1);j++){
    if(node.isInstancedMesh){node.getMatrixAt(j,world);world.premultiply(node.matrixWorld)}
    else world.copy(node.matrixWorld);
    for(let i=0;i<(index?.count??p.count);i+=3){
     const tri=[];
     for(let k=i;k<i+3;k++){
      v.fromBufferAttribute(p,index?index.getX(k):k).applyMatrix4(world);
      const key=[v.x,-v.z,v.y].map(x=>x.toFixed(7)).join(' ');
      if(!points.has(key)){
       points.set(key,points.size+1);
       vertices.push(new T.Vector3(...key.split(' ').map(Number)));
      }
      tri.push(points.get(key));
     }
     // Triangles that collapse at OBJ precision have no surface normal.
     const [a,b,c]=tri.map(i=>vertices[i-1]);
     if(new T.Triangle(a,b,c).getArea()>=1e-12)faces.push('f '+tri.join(' '));
    }
   }
  }
  node.children.forEach(visit);
 }
 if(root)visit(root);
 if(!faces.length)return null;
 return new TextEncoder().encode([...points.keys()].map(k=>'v '+k).concat(faces).join('\n')+'\n');
}

const engine=await loadSculta();
await mkdir('outputs/sculta',{recursive:true});
for(const system of ['hexa','tria','zome'])for(const preset of process.argv[2]==='all'?designs.map(d=>d[0]):[process.argv[2]??(system==='hexa'?'hd6':'vaulted')]){

 if(!/^[a-zA-Z0-9_-]+$/.test(preset))throw Error('Invalid preset name');
 const stage=build(makeDesign(preset,system));
 const {deck,entryPreview:entry,interior,profile,portal,panels}=stage;
 const door=entry?.userData.swing?.pivot;
 const session=engine.createSession(),commands=[];
 try{
  for(const [name,node,skip,color] of [
   ['frame',stage.group,[deck,interior,profile,portal,...panels],'0.53,0.28,0.12'],
   ['portal',portal,[],'0.5,0.24,0.09'],
   ['foundation',deck,[entry],'0.63,0.42,0.22'],
   ['entry',entry,[door],'0.36,0.21,0.12'],
   ['door',door,[],'0.59,0.31,0.12'],
   ['lining',interior,[],'0.74,0.54,0.31'],
   ['seams',profile,[],'0.09,0.12,0.14'],
   ['facade',{children:panels},[],'0.2,0.32,0.36']
  ]){
   const bytes=layer(node,skip);if(!bytes)continue;
   session.insertAsset(name+'.obj',bytes);
   commands.push(name+' = load("'+name+'.obj") | mat("'+name+'",color=('+color+'))');
  }
  const obs=session.eval(commands.join('\n'),{strict:false});
  const parts=Object.values(obs.parts);
  if(parts.length!==commands.length||parts.some(p=>!p.tris||p.nan_verts||p.degenerate_faces))throw Error(obs.text);
  const glb=session.exportSceneBytes('glb');
  if(new TextDecoder().decode(glb.slice(0,4))!=='glTF')throw Error('Invalid GLB');
  const view=new DataView(glb.buffer,glb.byteOffset,glb.byteLength);
  const scene=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+view.getUint32(12,true))));
  if(view.getUint32(8,true)!==glb.length||scene.meshes.length!==parts.length||scene.nodes.some(n=>!obs.parts[n.name]))throw Error('Missing layer');
  const path='outputs/sculta/'+system+'-'+preset;
  await writeFile(path+'.glb',glb);
  await writeFile(path+'.json',JSON.stringify({parts:obs.parts,warnings:obs.warnings},null,2));
  console.log(path,obs.warnings.length,'diagnostics',parts.length,'layers',parts.reduce((s,p)=>s+p.tris,0),'triangles',glb.length,'bytes');
 }finally{session.free()}
}
