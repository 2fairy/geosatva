import {access,copyFile,cp,mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const vendors={
 openskp:['dist/index.mjs'],fflate:['esm/browser.js'],earcut:['src/earcut.js'],
 flatbuffers:['mjs/'],jspdf:['dist/jspdf.umd.min.js'],
 three:['build/three.module.js','build/three.core.js','examples/jsm/controls/OrbitControls.js',
  'examples/jsm/objects/GroundedSkybox.js','examples/jsm/objects/Reflector.js',
  'examples/jsm/postprocessing/','examples/jsm/shaders/','examples/jsm/math/']
};

// Use the very same staging path for local checks and Pages. Always start
// with an empty directory, so an obsolete local file can't mask a bad build.
export async function assemblePages(target,sha){
 const version=sha?.slice(0,12);
 if(!/^[0-9a-f]{12}$/.test(version))throw new Error('Missing GitHub commit SHA');
 await mkdir(target);
 for(const name of ['index.html','style.css','icon.svg','src','assets','examples']){
  await cp(join(root,name),join(target,name),{recursive:true,filter:path=>!path.endsWith('.DS_Store')});
 }
 for(const [pkg,entries] of Object.entries(vendors)){
  for(const file of ['LICENSE',...entries]){
   const name=join('node_modules',pkg,file),src=join(root,name),dest=join(target,name);
   if(file.endsWith('/')){
    await cp(src,dest,{recursive:true,filter:(path)=>path===src||path.endsWith('.js')});
   }else{
    await mkdir(dirname(dest),{recursive:true});
    await copyFile(src,dest);
   }
  }
 }
 // Check even the modules loaded on demand, then version the entire app
 // graph, including worker URLs and dynamic imports. Keep SVG fragment IDs.
 const files=['index.html','style.css',...(await readdir(join(target,'src'))).filter(f=>/\.(js|css)$/.test(f)).map(f=>'src/'+f)];
 for(const file of files){
  const path=join(target,file),source=await readFile(path,'utf8');
  const required=new Set();
  const stamped=source.replace(/(['"])(\.\.?\/[\w./-]+\.(?:m?js|css|svg|ttf|jpg))(?=['"#])/g,
   (_,quote,url)=>{
    const base=url.startsWith('./assets/')?target:dirname(path);
    required.add(join(base,url));
    return quote+url+'?v='+version;
   });
  await Promise.all([...required].map(name=>access(name)));
  if(stamped!==source)await writeFile(path,stamped);
 }
}
