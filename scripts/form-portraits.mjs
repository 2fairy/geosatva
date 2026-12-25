// Capture the actual catalogue editor link. No changes to the model or the user's scene.
import {mkdir,writeFile} from 'node:fs/promises';
import {homeCatalogue,formViews} from '../src/house-stories.js';
import {formLink} from './form-link.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH||'playwright');
const base=process.env.EDITOR_URL||'http://127.0.0.1:4186/editor.html';
const target=process.env.FORM_DIR||'assets/forms';
await mkdir(target,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
try{
 for(const home of homeCatalogue){
  if(process.argv.length>2&&!process.argv.slice(2).includes(home.id))continue;
  const page=await browser.newPage({viewport:{width:1500,height:1000}});
  try{
   page.setDefaultTimeout(45000);
   page.on('pageerror',e=>console.error(e));
   page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))});
   if(home.type){
    // Observe the live editor without adding a public debug API.
    await page.route('**/src/timber-lab.js*',async route=>{
     const response=await route.fetch();
     await route.fulfill({response,body:(await response.text()).replace('render(config);\n switchTab(active);','render(config);\n switchTab(active);window.currentHouse=stage;')});
    });
    await page.goto(new URL(formLink(home),base).href);
    await page.waitForFunction(()=>window.currentHouse?.clearing);
    const state=await page.evaluate(()=>{
     const s=window.currentHouse,{config,levels}=s.model;
     if(config.interior!=='empty'||levels.room||config.pack||config.bed||config.study||config.kitchen||config.storage||!s.skin)throw Error('Furnished form');
     s.interior=true;s.updateParts();
     if(!s.built.layers.interior_lining?.visible)throw Error('Missing lining');
     return {config,bounds:s.model.bounds};
    });
    console.log(home.id,JSON.stringify(state));
    for(let i=0;i<formViews(home);i++){
     const data=await page.evaluate(i=>{
      const s=window.currentHouse,{cam,controls,r}=s;
      r.setPixelRatio(1);r.setSize(1800,1200,false);cam.aspect=1.5;
      s.fit(true);
      const offset=cam.position.clone().sub(controls.target);
      offset.applyAxisAngle(cam.up,(s.model.config.type==='lookout'?[-1.23,.56,2.17]:[0,-1.23,2.38])[i]);
      offset.y=i===2?offset.length()*.48:Math.max(.15,offset.length()*.055);
      cam.position.copy(controls.target).add(offset);
      controls.update();s.fit(false);s.draw();
      const car=s.scene.getObjectByName('Универсал');if(car)car.visible=false;
      s.draw();
      if(r.getContext().isContextLost())throw Error('Context lost');
      return s.c.toDataURL('image/jpeg',.97).split(',')[1];
     },i);
     await writeFile(target+'/'+home.id+(i?'-'+(i+1):'')+'.jpg',Buffer.from(data,'base64'));
    }
    continue;
   }
   await page.route('**/src/play.js*',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+'\nwindow.readForm=()=>({stage,c,plan:spaceUI.currentPlan,busy:pendingFrame()||pendingLayout()});'});
   });
   await page.goto(new URL(formLink(home),base).href);
   await page.waitForFunction(()=>window.readForm?.().stage?.model&&!readForm().busy);
   await page.evaluate(async()=>{await readForm().stage.prepareSite();await readForm().stage.qualityPending});
   const state=await page.evaluate(()=>{
    const {stage:s,c,plan}=readForm();
    return {purpose:c.space.purpose,layout:plan?.settings?.purpose,furniture:c.accessories?.furniture,
     filled:s.filled,glass:s.glassCells.size,bounds:s.model.bounds,camera:s.cam.position.toArray(),entry:s.entryPreview?.rotation.y};
   });
   console.log(home.id,JSON.stringify(state));
   if(state.purpose!=='empty'||state.furniture||!state.filled||state.layout&&state.layout!=='empty')throw Error('Incorrect empty state');
   for(const [index,angle] of (formViews(home)===3?[0,1,2]:[0]).entries()){
    const data=await page.evaluate(({angle,id})=>{
     const {stage:s}=readForm(),{cam,controls,r}=s;
     r.setPixelRatio(1);r.setSize(1800,1200,false);cam.aspect=1.5;cam.fov=35;cam.updateProjectionMatrix();s.fit(true);
     const offset=cam.position.clone().sub(controls.target);
     const yaw=angle===0?0:angle===1?(id==='wings'?-1.28:-2.28):(id==='wings'?2.04:2.45);
     offset.applyAxisAngle(cam.up,yaw);
     offset.y*=angle===2?2.45:.66;
     cam.position.copy(controls.target).add(offset);
     controls.update();s.fit(false);
     const car=s.scene.getObjectByName('Универсал');if(car)car.parent.visible=false;
     s.r.shadowMap.needsUpdate=true;s.draw();
     if(r.getContext().isContextLost())throw Error('Context lost');
     return s.c.toDataURL('image/jpeg',.97).split(',')[1];
    },{angle,id:home.id});
    await writeFile(target+'/'+home.id+(index?'-'+(index+1):'')+'.jpg',Buffer.from(data,'base64'));
   }
  }finally{await page.close()}
 }
}finally{await browser.close()}
