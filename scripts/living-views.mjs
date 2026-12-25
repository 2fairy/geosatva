import {writeFile} from 'node:fs/promises';
import {readFile} from 'node:fs/promises';
const plans=JSON.parse(await readFile('assets/living/plans.json','utf8'));
const {chromium}=await import(process.env.PLAYWRIGHT_PATH);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
try {
 for(const example of Object.keys(plans)){
  if(process.argv.length>2&&!process.argv.slice(2).includes(example))continue;
  const id='living-'+example;
  const page=await browser.newPage({viewport:{width:1700,height:940}});
  try{
   page.setDefaultTimeout(45000);
   page.on('pageerror',console.error);
   await page.route('**/src/play.js*',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+'\nwindow.readForm=()=>({stage,c,plan:spaceUI.currentPlan,busy:pendingFrame()||pendingLayout()});'});
   });
   await page.goto(process.env.EDITOR_URL+'?example='+example+'&stay=forest#group-space');
   await page.waitForFunction(()=>window.readForm?.().stage?.spaceScene?.visible()&&!readForm().busy&&readForm().plan?.best&&!document.querySelector('#spaceView').inert);
   await page.evaluate(()=>document.fonts.ready);
   const camera=({1:'kitchen',2:'sleep',3:'kitchen',4:'sleep',5:'annex',11:'annex',12:'annex',13:'annex',14:'kitchen',15:'living',16:'living',17:'living',20:'sleep',21:'living'})[example];
   const view=page.locator('button[data-camera="'+camera+'"]:visible').first();
   if(await view.count())await view.click();
   await page.waitForTimeout(650);
   const image=await page.evaluate(()=>{
    let {stage,plan}=readForm();
    if(!plan.best||!plan.underfloor?.reservoir)throw Error('Missing reservoir');
    return stage.capture(stage.model)?.data.split(',')[1];
   });
   await writeFile('assets/living/'+example+'.jpg',Buffer.from(image,'base64'));
   console.log(id,image.length);
  }catch(e){console.error(id,e.message);process.exitCode=1}finally{await page.close()}
 }
}finally{await browser.close()}
