// Run against the local editor. PLAYWRIGHT_PATH may specify an external Playwright installation.
import {roomCameras} from './room-cameras.mjs';
import {roomEdition,editions} from '../src/room-editions.js';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {timberForms,timberURL} from '../src/timber-design.js';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH||'playwright');
const headers=process.env.PORTRAIT_HEADERS;
const picks=headers?(await import('./room-gallery.mjs')).picks:null;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
const base=process.env.EDITOR_URL||'http://127.0.0.1:4186/editor.html',dir=process.env.PORTRAIT_DIR||'output/room-portraits';
try{
 await mkdir(dir,{recursive:true});
 if(headers)await mkdir(headers,{recursive:true});
 const page=await browser.newPage({viewport:{width:1440,height:960}});
 const errors=[];
 page.on('pageerror',error=>errors.push(String(error)));
 page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});
 const map=(await readFile('editor.html','utf8')).match(/<script type="importmap">.*?<\/script>/s)[0];
 await page.route(base,route=>route.fulfill({contentType:'text/html',body:map+'<style>body{margin:0}canvas{width:100vw;height:100vh}</style><canvas></canvas>'}));
 await page.goto(base);
 await page.evaluate(async()=>{
  const [{TimberStage},{buildTimberFrame},T]=await Promise.all([import('./src/timber-stage.js'),import('./src/timber-model.js'),import('three')]);
  const s=new TimberStage(document.querySelector('canvas'),()=>{});
  s.r.setPixelRatio(1);s.r.setSize(innerWidth,innerHeight);s.cam.aspect=innerWidth/innerHeight;
  await s.landscape('day');
  // Apply the same season before every pass, including newly selected tree
  // LODs. This is a local photographic set. It never mutates editor presets.
  const site=s.clearing,soil=site.ground.material,refresh=site.refresh;
  const snow=new T.MeshStandardMaterial({color:0xe9f0f3,roughness:1});
  // The orbit viewer dithers foliage touching the lens. Keep a single
  // clear shooting position in all views, including the view back out.
  let tripod;
  const offCamera=new WeakSet();
  site.refresh=(...args)=>{
   site.ground.material=soil;
   const changed=refresh(...args);
   const winter=s.model.config.season==='winter';
   if(winter)site.ground.material=snow;
   site.fog.color.setHex(winter?0xc1cfdb:0x88938a);
   for(const group of site.sky.children){
    if(group.getObjectByName('WR-05 ground cover'))group.visible=!winter;
    for(const tree of group.children){
     const {nature,crown,familyId}=tree.userData;
     if(!nature)continue;
     tree.visible=!winter||!(familyId.startsWith('G')||crown&&['T01','T03','T13'].includes(familyId));
     if(!tripod||!familyId.startsWith('T')||offCamera.has(tree))continue;
     offCamera.add(tree);
     const matrix=new T.Matrix4(),color=new T.Color();
     let keep=0;
     for(let i=0;i<tree.count;i++){
      tree.getMatrixAt(i,matrix);
      if(Math.hypot(matrix.elements[12]-tripod.x,matrix.elements[14]-tripod.z)<6)continue;
      if(keep!==i){
       tree.setMatrixAt(keep,matrix);
       tree.getColorAt(i,color);tree.setColorAt(keep,color);
      }
      keep++;
     }
     if(keep<tree.count){
      tree.count=keep;
      tree.instanceMatrix.needsUpdate=tree.instanceColor.needsUpdate=true;
     }
    }
   }
   return changed;
  };
  window.shoot=(config,mode,marks,hero)=>{
   if(config){
    tripod=null;
    s.angle='overview';s.interior=false;s.show(buildTimberFrame(config));
    if([s.details,s.cabinet,s.shade,...s.built.group.children.filter(m=>m.userData.interior)].some(o=>o?.visible))
     throw Error('Interior visible in Form: '+config.type);
    const winter=config.season==='winter';
    s.sky.color.setHex(winter?0xf1f6ff:0xeef4ff);
    s.sky.groundColor.setHex(winter?0xd4dce4:0xe1c696);
    s.sky.intensity=winter?1.86:1.75;
    s.sun.intensity=winter?1.52:3.1;
    s.sun.color.setHex(winter?0xffefdc:0xffdcab);
    s.sun.position.set(-9,winter?6:9,7);
    s.rim.intensity=winter?.26:.48;
   }
   const {dim,levels:l,config:c,bounds}=s.model;
   const r=l.room,cam=s.cam;
   s.interior=true; // Same furniture, lining and windows in both directions.
   s.angle=mode==='plan'?'volume':'overview';s.updateParts();
   const capture=(j=0)=>{
    cam.updateProjectionMatrix();s.draw();
    if(s.r.getContext().isContextLost()||!s.built.layers.interior_lining?.visible||!s.details?.visible)
     throw Error('Incomplete render: '+c.type+' '+mode);
    const jpeg=()=>s.c.toDataURL('image/jpeg',.97).split(',')[1];
    const frame=jpeg();
    if(hero!==j)return {frame};
    // Render a separate phone-sized reference from the very same scene,
    // without resizing a compressed album JPEG or changing the lens.
    s.r.setSize(1024,683,false);s.draw();
    const reference=jpeg();
    s.r.setSize(innerWidth,innerHeight,false);
    return {frame,reference};
   };
   if(mode==='plan'){s.fit(true);return [capture()]}
   if(mode==='approach'){
    const [x,y,z]=bounds.map(([a,b])=>(a+b)/2);
    const bearing={saucer:-.61,wing:.63,lookout:.48,bay:.62,bridge:.24,wings:.25,court:-.43,garden:.42,alpine:.7}[c.type];
    const scale={saucer:1.65,wing:1.47,lookout:1.52,bay:1.55,bridge:1.39,wings:1.22,court:1.27,garden:1.5,alpine:1.64};
    const distance=Math.max(dim.w,dim.l,bounds[1][1]*1.12)*scale[c.type];
    cam.position.set(x+Math.sin(bearing)*distance,c.type==='court'?2.04:1.58,z+Math.cos(bearing)*distance);
    tripod=cam.position.clone();
    cam.fov=c.type==='court'?48:['wings','lookout'].includes(c.type)?43:36;
    cam.lookAt(x,y*.89,z);return [capture()];
   }
   if(!r||r.missing||marks?.length!==3)throw Error('Missing layout or camera marks for '+c.type);
   return marks.map(([x,y,z,u,v,w,fov],j)=>{
    cam.position.set(x,r.y+y,z);cam.fov=fov;cam.lookAt(u,r.y+v,w);
    return capture(j);
   });
  };
 });
 for(const [type,house] of Object.entries(timberForms)){
  if(process.argv.length>2&&!process.argv.slice(2).includes(type))continue;
  const meta=[];
  for(const i of editions[type].keys()){
   const c=roomEdition(type,i);
   meta.push(timberURL(c));
   for(const mode of ['approach','plan','inside']){
    const hero=headers&&mode!=='plan'?(mode==='approach'?0:Number(picks[type][i][1])):null;
    const images=await page.evaluate(args=>window.shoot(...args),[mode==='approach'?c:null,mode,roomCameras[type][i],hero]);
    if(errors.length)throw Error(errors.join('\n'));
    for(const [j,{frame,reference}] of images.entries()){
     const name=type+'-'+mode+i+j+'.jpg';
     await writeFile(dir+'/'+name,Buffer.from(frame,'base64'));
     if(reference)await writeFile(headers+'/'+name,Buffer.from(reference,'base64'));
    }
    console.log(type,mode,i,images.length);
   }
  }
  await writeFile(dir+'/'+type+'.json',JSON.stringify({name:house.name,meta}));
 }
}finally{await browser.close()}
