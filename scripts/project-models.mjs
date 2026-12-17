// Materialise the exact public editor presets, one WASM scene per process.
// Different views of the same catalogue example share one set of files.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {mkdir,readFile,copyFile,writeFile} from 'node:fs/promises';
import {houses,interiors} from '../src/showcase.js';
import {projectExample} from '../src/space-use.js';

export const catalogue=[...houses,...interiors];
export const projectKey=item=>item.shape??('example-'+item.example);
export const designs=[...new Map(catalogue.map(item=>[projectKey(item),item])).values()];

export function inspectPresentation(bytes){
 if(bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2||
    bytes.readUInt32LE(8)!==bytes.length)throw Error('Incomplete presentation GLB');
 const scene=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
 if(!scene.meshes?.length||!scene.nodes?.length)throw Error('Empty GLB');
 const names=new Set(scene.nodes.map(node=>node.name));
 let triangles=0;
 for(const mesh of scene.meshes)for(const primitive of mesh.primitives){
  const pos=scene.accessors[primitive.attributes.POSITION],count=scene.accessors[primitive.indices].count;
  if(count%3||![...pos.min,...pos.max].every(Number.isFinite))throw Error('Incomplete geometry '+mesh.name);
  triangles+=count/3;
 }
 return {names,triangles};
}

export async function publishModel(item,target){
 const pwd=fileURLToPath(new URL('../',import.meta.url));
 const args=item.shape?[item.shape]:
  [projectExample(String(item.example)).id,'--spaces','--details','--example='+item.example];
 const key=projectKey(item);
 const {stdout}=await promisify(execFile)(process.execPath,['scripts/sculta-house.mjs',...args,'--complete'],{
  cwd:pwd,maxBuffer:1024*1024
 });
 const path=stdout.match(/^outputs\/sculta\/[\w-]+-complete(?= )/m)?.[0];
 if(!path)throw Error('Missing Sculta output for '+key);
 const file=join(pwd,path);
 const report=JSON.parse(await readFile(file+'.json','utf8'));
 const {names,triangles}=inspectPresentation(await readFile(file+'.glb'));
 const tent=!!report.study?.tent;
 if(!tent&&!names.has('frame')||tent&&names.has('facade')||
    !item.shape&&![...names].some(n=>n.startsWith('detail_')))throw Error('Wrong layers for '+key);
 const counts={triangles,layers:names.size,warnings:report.warnings.length,
  glass:report.glazing?.cells?.length??0,dropped:Object.values(report.welded).reduce((a,b)=>a+b,0)};
 if(counts.dropped)throw Error('Missing model faces '+key);
 await mkdir(target,{recursive:true});
 await copyFile(file+'.glb',join(target,'geosatva-'+key+'.glb'));
 await writeFile(join(target,'model-check.json'),JSON.stringify(counts));
 return counts;
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [root,...only]=process.argv.slice(2);
 if(!root)throw Error('Provide the target directory');
 for(const item of designs){
  const key=projectKey(item);
  if(only.length&&!only.includes(key))continue;
  const counts=await publishModel(item,join(root,key));
  console.log(key,JSON.stringify(counts));
 }
}
