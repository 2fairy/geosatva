import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {additionalRooms,additionalForms,roomHomes,storyHome,separateCover} from './src/house-stories.js';
const root=path.dirname(fileURLToPath(import.meta.url)), port=+(process.env.PORT || 4186);
const types={'.jpg':'image/jpeg','.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.ttf':'font/ttf','.pdf':'application/pdf','.skp':'application/octet-stream','.glb':'model/gltf-binary','.json':'application/json'};
// Resolve only catalogue IDs. On a fresh checkout build the requested
// design once, keeping the on-demand Sculta jobs in a single queue.
const projectPage=/^\/projects\/([a-z0-9-]+)\/(?:index\.html)?$/;
const roomPage=/^\/projects\/([a-z0-9-]+)\/([a-z0-9-]+)\.html$/;
const projectFile=/^\/projects\/files\/([a-z0-9-]+)\/(?:(?:shell|section(?:-empty)?)\.svg|frame\.(?:skp|pdf)|(?:interior|systems|windows)\.pdf|brief-[a-z0-9-]+\.pdf|project\.json|geosatva-[a-z0-9-]+\.glb)$/;
const jobs=new Map();
let queue=Promise.resolve();
async function kitPrices(){
 const location=path.join(root,'projects','kit-prices.json');
 try{return await fs.readFile(location)}catch(e){if(e.code!=='ENOENT')throw e}
 // A fresh checkout can serve the same small catalogue without building GLBs.
 if(!jobs.has('kit-prices')){
  const job=queue.then(async()=>{
   const {houseStories}=await import('./src/house-stories.js');
   const {projectSource}=await import('./scripts/project-source.mjs');
   const {kitExample}=await import('./src/project-kit.js');
   const data={};
   for(const {id,items} of houseStories){
    const source=await projectSource(items[0]);
    try{data[id]=kitExample(source.stats)}finally{source.dispose()}
   }
   return JSON.stringify(data);
  });
  jobs.set('kit-prices',job);
  queue=job.then(()=>{},()=>jobs.delete('kit-prices'));
 }
 return jobs.get('kit-prices');
}
async function projectAsset(name,page,file){
 const location=path.join(root,name);
 try{return await fs.readFile(location)}catch(e){if(e.code!=='ENOENT')throw e}
 const {catalogue,projectKey}=await import('./scripts/project-models.mjs');
 const item=catalogue.find(it=>page?it.id===page[1]:projectKey(it)===file[1]);
 if(!item)throw Error('Unknown project');
 const key=projectKey(item);
 if(!jobs.has(key)){
  const job=queue.then(async()=>{
   const {buildProjects}=await import('./scripts/build-projects.mjs');
   await buildProjects(path.join(root,'projects'),{only:[key]});
  });
  jobs.set(key,job);
  queue=job.catch(error=>{jobs.delete(key);console.error(error)});
 }
 await jobs.get(key);
 return fs.readFile(location);
}
http.createServer(async(req,res)=>{
  try {
    let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(name==='/')name='/index.html';
    if(name==='/projects/kit-prices.json'){
     const data=await kitPrices();
     res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-cache'});res.end(data);return;
    }
    if(/^\/projects\/[a-z0-9-]+$/.test(name)){
     res.writeHead(308,{Location:name+'/'});res.end();return;
    }
    const room=roomPage.exec(name),file=projectFile.exec(name);
    const extra=additionalForms.find(h=>name==='/projects/'+h.id+'/'||name==='/projects/'+h.id+'/index.html')??additionalRooms.find(v=>name==='/projects/'+v.path);
    if(extra){
     const {extraPage}=await import('./scripts/project-page.mjs');
     res.writeHead(200,{'Content-Type':types['.html'],'Cache-Control':'no-cache'});res.end(extraPage(extra.id));return;
    }
    const roomHomeId=(projectPage.exec(name)??room)?.[1];
    const edition=roomHomes.find(h=>h.id===roomHomeId);
    if(edition){
     const {roomPage:render,roomRoutes}=await import('./scripts/room-gallery.mjs');
     const route=roomRoutes(edition).find(({path})=>name==='/projects/'+path||path.endsWith('/')&&name==='/projects/'+path+'index.html');
     if(route){
      const html=render(edition,route.view,'',route.balcony);
      res.writeHead(200,{'Content-Type':types['.html'],'Cache-Control':'no-cache'});res.end(html);return;
     }
    }
    const home=room&&room[2]==='inside'&&storyHome(room[1]);
    const page=projectPage.exec(name)||
     (home&&home.id===room[1]&&separateCover(home)?[name,home.id]:null)||
     (room&&room[1]!==room[2]&&storyHome(room[2])?.id===room[1]?[name,room[2]]:null);
    if(page&&name.endsWith('/'))name+='index.html';
    const allow=['/src/timber-lab.css','/assets/plates/hexa.svg','/assets/plates/tria.svg','/assets/plates/zome.svg','/assets/geosatva-horizontal.svg','/src/stay-calculator.css','/src/site-offer.css','/src/project-share.css','/assets/caveat-variable.ttf','/src/project-reader.css','/editor.html','/src/space-controls.css','/src/welcome.css','/assets/geosatva.svg','/assets/clearing-day.jpg','/assets/clearing-evening.jpg','/assets/clearing-night.jpg','/assets/clearing-grass.jpg','/assets/manrope-variable.ttf','/assets/forest-meadow.jpg','/node_modules/three/examples/jsm/objects/GroundedSkybox.js','/node_modules/three/examples/jsm/objects/Reflector.js','/examples/ten.html','/node_modules/openskp/dist/index.mjs','/node_modules/fflate/esm/browser.js','/node_modules/earcut/src/earcut.js','/examples/blend.pdf','/examples/depth.pdf','/examples/rail-court.pdf','/examples/two-bays.pdf','/examples/house-triple.pdf','/index.html','/assets/DejaVuSans.ttf','/node_modules/jspdf/dist/jspdf.umd.min.js','/style.css','/src/structural.css','/src/project-catalogue.css','/icon.svg','/assets/shapes.svg','/node_modules/three/build/three.module.js','/node_modules/three/build/three.core.js','/node_modules/three/examples/jsm/controls/OrbitControls.js','/node_modules/three/examples/jsm/controls/Controls.js'];
    if(!page&&!file&&!/^\/assets\/rooms\/[a-z0-9-]+\.(?:jpg|pdf|glb|svg)$/.test(name)&&!allow.includes(name)&&!/^\/assets\/living\/(?:\d+(?:-en|-photo)?\.(?:jpg|svg|json)|plans\.json|envelopes\.json)$/.test(name)&&!/^\/assets\/plates\/ink-[a-z0-9-]+\.svg$/.test(name)&&!/^\/assets\/(?:stories|plates|sites|forms)\/[a-z0-9-]+\.jpg$/.test(name)&&!/^\/assets\/projects\/\d{2}\.jpg$/.test(name)&&!/^\/node_modules\/three\/examples\/jsm\/(postprocessing|shaders|math)\/[A-Za-z0-9]+\.js$/.test(name)&&!/^\/node_modules\/flatbuffers\/mjs\/[a-z-]+\.js$/.test(name)&&!/^\/src\/[a-z0-9-]+\.js$/.test(name))throw Error();
    const data=page||file?await projectAsset(name,page,file):await fs.readFile(path.join(root,name));res.writeHead(200,{'Content-Type':types[path.extname(name)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);
  }catch{res.writeHead(404);res.end();}
}).listen(port,'127.0.0.1',()=>console.log('Грань · http://127.0.0.1:'+port));
