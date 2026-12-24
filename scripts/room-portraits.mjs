// Run against the local editor. PLAYWRIGHT_PATH may specify an external Playwright installation.
import {roomEdition,editions} from '../src/room-editions.js';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {timberForms,timberURL} from '../src/timber-design.js';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
const base=process.env.EDITOR_URL||'http://127.0.0.1:4186/editor.html',dir='output/room-portraits';
await mkdir(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:960}});
 page.on('pageerror',console.error);
 const map=(await readFile('editor.html','utf8')).match(/<script type="importmap">.*?<\/script>/s)[0];
 await page.route(base,route=>route.fulfill({contentType:'text/html',body:map+'<style>body{margin:0}canvas{width:100vw;height:100vh}</style><canvas></canvas>'}));
 await page.goto(base);
 await page.evaluate(async()=>{
  const [{TimberStage},{buildTimberFrame},{timberWalk},T]=await Promise.all([import('./src/timber-stage.js'),import('./src/timber-model.js'),import('./src/timber-walk.js'),import('three')]);
  const s=new TimberStage(document.querySelector('canvas'),()=>{});
  s.r.setPixelRatio(1);s.r.setSize(innerWidth,innerHeight);s.cam.aspect=innerWidth/innerHeight;
  await s.landscape('day');
  window.shoot=(config,mode)=>{
   if(config){
    s.angle='overview';s.interior=false;s.show(buildTimberFrame(config));
   }
   const {dim,levels:l,config:c,bounds}=s.model;
   const r=l.room,cam=s.cam;
   s.interior=mode!=='approach';
   s.angle=mode==='plan'?'volume':'overview';s.updateParts();
   const capture=()=>{cam.updateProjectionMatrix();s.draw();return s.c.toDataURL('image/jpeg',.93).split(',')[1]};
   if(mode==='plan'){s.fit(true);return [capture()]}
   if(mode==='approach'){
    const [x,y,z]=bounds.map(([a,b])=>(a+b)/2);
    const bearing={saucer:-.61,wing:.63,lookout:.48,bay:-.55,bridge:.24,wings:.26,court:-.29,garden:.42,alpine:.7}[c.type];
    const distance=Math.max(dim.w,dim.l,bounds[1][1]*1.12)*(c.type==='lookout'?1.81:c.type==='saucer'?1.65:1.39);
    cam.position.set(x+Math.sin(bearing)*distance,1.58,z+Math.cos(bearing)*distance);
    cam.fov=36;cam.lookAt(x,y*.89,z);return [capture()];
   }
   const site=timberWalk(s.model,'upper',true);
   const target=new T.Vector3(r.x,r.y+({rest:.56,yoga:.23,tea:.38,library:.89}[r.mode]??.84),r.z);
   const candidates=[],ray=new T.Raycaster();
   const objects=s.built.group.children.filter(o=>o.visible&&!o.material.transparent);
   for(let i=0;i<36;i++)for(const d of [2.4,2.9,1.95,3.55,1.55]){
    const a=i*Math.PI/18,p=new T.Vector3(r.x+d*Math.sin(a),r.y+1.43,r.z+d*Math.cos(a));
    if(!site.clear(p.x,p.z))continue;
    let score=0;
    for(const dx of [-.63,0,.63])for(const dy of [-.32,.2]){
     const v=target.clone().add(new T.Vector3(dx,dy,0)).sub(p);
     ray.far=v.length()-.55;ray.set(p,v.normalize());
     if(!ray.intersectObjects(objects,false).length)score++;
    }
    candidates.push({p,a,score:score-Math.abs(2.42-d)*.75+.64*Math.cos(a)+.32*Math.abs(Math.sin(2*a))});
   }
   const shots=[],angles=[];
   for(const {p,a} of candidates.sort((a,b)=>b.score-a.score)){
    if(angles.some(prev=>Math.cos(a-prev)>.46))continue;
    angles.push(a);cam.position.copy(p);cam.fov=57;cam.lookAt(target);shots.push(capture());
    if(shots.length===3)break;
   }
   return shots;
  };
 });
 for(const [type,house] of Object.entries(timberForms)){
  if(process.argv.length>2&&!process.argv.slice(2).includes(type))continue;
  const meta=[];
  for(const i of editions[type].keys()){
   const c=roomEdition(type,i);
   meta.push(timberURL(c));
   for(const mode of (i?['inside']:['approach','plan','inside'])){
    const images=await page.evaluate(([config,mode])=>window.shoot(config,mode),[mode===(i?'inside':'approach')?c:null,mode]);
    for(const [j,data] of images.entries())await writeFile(dir+'/'+type+'-'+mode+i+j+'.jpg',Buffer.from(data,'base64'));
    console.log(type,mode,i,images.length);
   }
  }
  await writeFile(dir+'/'+type+'.json',JSON.stringify({name:house.name,meta}));
 }
}finally{await browser.close()}
