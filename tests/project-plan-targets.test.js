import test from 'node:test';
import assert from 'node:assert/strict';
import {designs} from '../scripts/project-models.mjs';
import {projectSource} from '../scripts/project-source.mjs';
import {drawing} from '../scripts/project-plan-drawing.mjs';
import {area} from '../src/space-contours.js';
import {box} from '../scripts/project-plan-geometry.mjs';
import * as plans from '../scripts/project-plans.mjs';

const overlays=svg=>svg.match(/<(?:polygon|polyline|path)\b[^>]*\bdata-overlay\b[^>]*>/g)??[];
const keyOf=tag=>tag.match(/data-part="([^"]+)"/)?.[1];
const targets=(tags,key)=>tags.filter(t=>keyOf(t)?.split(' ').includes(key));
const coords=tag=>tag.match(/(?:points|d)="([^"]+)"/)?.[1];
const projected=(polygon,view)=>polygon.map(p=>view.at(p).map(n=>Math.round(n*100)/100).join(',')).join(' ');

test('each authored layout has distinct bilingual facts addressing real regions in the same SVG frame',async()=>{
 assert.equal(typeof plans.planFacts,'function');
 for(const item of designs){
  if(item.shape){assert.deepEqual(plans.planFacts({item}),[]);continue}
  const source=await projectSource(item);
  try{
   const {plan,stats}=source,c=plan.best,rows=plans.planFacts(source);
   assert.ok(rows.length>=2&&rows.length<=5,item.id);
   const keys=rows.map(r=>r[2]);
   assert.equal(new Set(keys).size,keys.length);
   const ru=plans.planSvg(source),en=plans.planSvg(source,true),tags=overlays(ru);
   assert.deepEqual(tags,overlays(en));
   assert.doesNotMatch(ru+en,/NaN|undefined|Infinity/);
   const regions=new Set();
   for(const [label,value,key] of rows){
    assert.match(key,/^[a-z0-9-]+$/);
    for(const pair of [label,value]){
     assert.equal(pair.length,2);
     assert.ok(pair.every(s=>typeof s==='string'&&s.trim()));
    }
    const shapes=targets(tags,key);
    assert.ok(shapes.length,item.id+' '+key);
    for(const tag of shapes){
     assert.match(tag,/fill="none".*stroke="none"/);
     if(tag.startsWith('<polygon'))assert.ok(area(coords(tag).split(' ').map(p=>p.split(',').map(Number)))>0,key);
    }
    regions.add(shapes.map(coords).join('|'));
   }
   assert.equal(regions.size,keys.length,item.id);
   const values=Object.fromEntries(rows.map(([,v,key])=>[key,v]));
   const g=plans.projection(drawing(plan),[216,92,568,536]);
   const check=(key,rings)=>{
    assert.deepEqual(targets(tags,key).map(coords),rings.map(p=>projected(p,g)),item.id+' '+key);
   };
   if(c.publicWC){
    const wc=c.publicWC;
    check('public-wc',[wc.shape]);
    check('wc-service',[wc.serviceShape]);
    assert.equal(values['public-wc'][0],Math.round(wc.w*100)+' × '+Math.round(wc.d*100)+' см');
    assert.equal(values['wc-service'][1],stats.publicWC.serviceArea.toFixed(2)+' m²');
    assert.match(ru,/data-zone="public-wc" data-part="public-wc wc-service"/);
   }
   if(stats.upperArea){
    assert.equal(values.loft[1],stats.upperArea.toFixed(2)+' m²');
    const upper=overlays(ru.split('data-layer="loft"')[1]);
    const [floor]=targets(upper,'loft');
    assert.match(floor,/fill-rule="evenodd"/);
    const inset=plans.projection(drawing(plan,'loft'),[791,23,186,164]);
    const contours=coords(floor).match(/M[^Z]+Z/g);
    // The catalogue lofts have one bed. The third ring subtracts its
    // overlap with the usable contour, followed by any cut-out rings.
    const sum=contours.reduce((v,r,i)=>v+(i<2?1:-1)*area(r.slice(1,-1).split(' ').map(p=>p.split(',').map(Number))),0);
    assert.ok(Math.abs(sum/inset.k**2-stats.upperArea)<.01,item.id);
    if(c.hammock?.nets?.length)assert.equal(coords(targets(upper,'net')[0]),projected(box(c.hammock.nets[0].box),inset));
    if(values.bed)assert.equal(coords(targets(upper,'bed')[0]),projected(box(c.bed),inset));
   }
   if(c.pool)check('pool',[c.pool.outer]);
   if(item.example===11){
    assert.deepEqual(values['family-bath'],['Два входа','Separate doors']);
    assert.deepEqual(values.net,['2,28 × 1,15 м','2.28 × 1.15 m']);
    assert.equal(targets(tags,'family-bath').length,4);
    check('link',[plan.link.strip]);
    check('annex-bed',plan.annex.regions.filter(r=>r.name==='bed').map(r=>box(r.mattress).map(plan.annexTransform.toMain)));
   }
   if(item.example===23){
    assert.equal(values['pool-walk'][0],'85 см');
    assert.ok(!values['public-wc']&&!values['wc-service']);
   }
   if(item.example===26){
    assert.equal(targets(tags,'library').length,4);
    assert.equal(targets(tags,'wall-library').length,8);
    assert.equal(targets(tags,'atlas').length,1);
   }
   if(item.example===9){
    assert.equal(values.flap[0],'1,04 × 2,05 м');
    check('floor',[plan.shell.floor]);
    check('standing',[plan.bands.standing]);
   }
  }finally{source.dispose()}
 }
});
