import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url)), port=+(process.env.PORT || 4186);
const types={'.jpg':'image/jpeg','.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.ttf':'font/ttf','.pdf':'application/pdf'};
http.createServer(async(req,res)=>{
  try {
    let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(name==='/')name='/index.html';
    const allow=['/editor.html','/src/space-controls.css','/src/welcome.css','/assets/geosatva.svg','/assets/clearing-day.jpg','/assets/clearing-evening.jpg','/assets/clearing-night.jpg','/assets/clearing-grass.jpg','/assets/manrope-variable.ttf','/assets/forest-meadow.jpg','/node_modules/three/examples/jsm/objects/GroundedSkybox.js','/node_modules/three/examples/jsm/objects/Reflector.js','/examples/ten.html','/node_modules/openskp/dist/index.mjs','/node_modules/fflate/esm/browser.js','/node_modules/earcut/src/earcut.js','/examples/blend.pdf','/examples/depth.pdf','/examples/rail-court.pdf','/examples/two-bays.pdf','/examples/house-triple.pdf','/index.html','/assets/DejaVuSans.ttf','/node_modules/jspdf/dist/jspdf.umd.min.js','/style.css','/src/structural.css','/src/project-catalogue.css','/icon.svg','/assets/shapes.svg','/node_modules/three/build/three.module.js','/node_modules/three/build/three.core.js','/node_modules/three/examples/jsm/controls/OrbitControls.js','/node_modules/three/examples/jsm/controls/Controls.js'];
    if(!allow.includes(name)&&!/^\/assets\/stories\/[a-z0-9-]+\.jpg$/.test(name)&&!/^\/assets\/projects\/\d{2}\.jpg$/.test(name)&&!/^\/node_modules\/three\/examples\/jsm\/(postprocessing|shaders|math)\/[A-Za-z0-9]+\.js$/.test(name)&&!/^\/node_modules\/flatbuffers\/mjs\/[a-z-]+\.js$/.test(name)&&!/^\/src\/[a-z0-9-]+\.js$/.test(name))throw Error();
    const data=await fs.readFile(path.join(root,name));res.writeHead(200,{'Content-Type':types[path.extname(name)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);
  }catch{res.writeHead(404);res.end();}
}).listen(port,'127.0.0.1',()=>console.log('Грань · http://127.0.0.1:'+port));
