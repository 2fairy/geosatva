import {access,copyFile,cp,mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {basename,dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const root=fileURLToPath(new URL('../',import.meta.url));
const vendors=['openskp','fflate','earcut','flatbuffers','jspdf','three'];

// Preload only the initial editor graph, never a dynamic import, a worker,
// a drawing or an exporter. Chunks shared by two workspaces are fetched once.
function initialFiles({outputs}){
 const seen=new Set();
 const walk=path=>{
  if(seen.has(path))return;
  seen.add(path);
  for(const item of outputs[path].imports){
   if(!item.external&&item.kind==='import-statement')walk(item.path);
  }
 };
 const entry=Object.keys(outputs).find(file=>outputs[file].entryPoint==='src/entry.js');
 walk(entry);seen.delete(entry);
 return [...seen].map(path=>basename(path));
}

export async function assemblePages(target,sha){
 const version=sha?.slice(0,12);
 if(!/^[0-9a-f]{12}$/.test(version))throw new Error('Missing GitHub commit SHA');
 // Require a fresh tree so an old asset cannot mask a broken release.
 target=resolve(target);
 await mkdir(target);
 const copy=async name=>{
  await mkdir(dirname(join(target,name)),{recursive:true});
  await copyFile(join(root,name),join(target,name));
 };
 for(const name of ['assets','examples']){
  await cp(join(root,name),join(target,name),{recursive:true,filter:path=>!path.endsWith('.DS_Store')&&!/\/(?:stories\/[\w-]+-model|plates\/[\w-]+-(?:cut|shell))\.jpg$|\/caveat-variable\.ttf$/i.test(path)});
 }
 await copy('icon.svg');
 for(const pkg of vendors)await copy('node_modules/'+pkg+'/LICENSE');
 await copy('node_modules/jspdf/dist/jspdf.umd.min.js');
 const inputs=await readdir(join(root,'src'));
 const workers=inputs.filter(f=>f.endsWith('-worker.js')).sort();
 const {metafile,outputFiles}=await build({
  absWorkingDir:root,outdir:join(target,'src'),
  entryPoints:['entry.js','welcome.js','project-reader.js',...workers].map(name=>'src/'+name),
  platform:'browser',format:'esm',target:'es2022',charset:'utf8',
  bundle:true,splitting:true,metafile:true,minify:true,write:false,
  // Optional Node-only PDF path. In a browser jsPDF loads on first export.
  external:['node:*','jspdf']
 });
 const preload=initialFiles(metafile);
 const links=preload.map(name=>'<link rel="modulepreload" href="./src/'+name+'">').join('\n  ');
 await mkdir(join(target,'src'));
 const required=new Set();
 async function stage(file,source){
  const destination=join(target,file);
  // Worker names, display assets and the entry URL stay stable. Stamp all
  // local references consistently, including dynamic imports and SVG sprites.
  const text=source.replace(/(['"])(\.\.?\/[\w./-]+\.(?:m?js|css|svg|ttf|jpg))(?=['"#])/g,
   (_,quote,url)=>{
    const base=url.startsWith('./assets/')?target:dirname(destination);
    required.add(join(base,url));
    return quote+url+'?v='+version;
   });
  await writeFile(destination,text);
 }
 for(const output of outputFiles)await stage('src/'+basename(output.path),output.text);
 for(const name of ['style.css',...inputs.filter(f=>f.endsWith('.css')).map(f=>'src/'+f)]){
  await stage(name,await readFile(join(root,name),'utf8'));
 }
 // Local development keeps the import map. The published entry and its
 // workers already resolve the same bundled Three.js instance.
 await stage('index.html',await readFile(join(root,'index.html'),'utf8'));
 const html=await readFile(join(root,'editor.html'),'utf8');
 await stage('editor.html',html.replace(/<script type="importmap">.*?<\/script>/s,links));
 await Promise.all([...required].map(name=>access(name)));
 return {metafile,preload};
}
