import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {moduleSheet} from '../src/space-sheet.js';
import {cabinetPoint,localCabinet,sofaRun} from '../src/space-modules.js';
import {wardrobeTray} from '../src/space-wardrobe.js';

const plan=spaceStudy(buildFrame(catalogDesign('hd6')),{seed:0},{x:-.2091984,z:3.45498,width:.926});
const mm=v=>Math.round(v*1000);
const svg=moduleSheet(plan);

test('A4 furniture sheet is self-contained, localized and deterministic',()=>{
 assert.match(svg,/^<\?xml version="1.0" encoding="UTF-8"\?>/);
 assert.match(svg,/<svg .*width="297mm" height="210mm"/);
 assert.match(svg,/не готовый раскрой/i);
 assert.match(svg,/фурнитуру.*допуски.*скат/i);
 assert.doesNotMatch(svg,/NaN|Infinity|undefined|<script|<image|href=|url\(/i);
 assert.equal(moduleSheet(plan),svg);
 const en=moduleSheet({...plan,seed:'</text><script>alert(1)</script>'},true);
 assert.doesNotMatch(en,/[а-яё]|<script|alert\(/i);
 assert.match(en,/not a cutting list/i);
});

test('each seat uses its generated chamfers, taper, depth and clear drawer dimensions',()=>{
 const sofa=sofaRun({livingSide:1,seatBox:[0,1.2,-1.2,1.2],
  loungeShape:[[0,-1.2],[.71,-1.2],[1.05,0],[.85,1.2],[0,1.2]]});
 assert.ok(sofa.modules.some(m=>m.back[0]!==m.back[1]));
 const sheet=moduleSheet({...plan,best:{...plan.best,sofa}});
 const scale=1600/297*1000/Number(sheet.match(/1:(\d+)/)[1]);
 const seats=[...sheet.matchAll(/data-seat="\d+" points="([^"]+)"/g)];
 assert.equal(seats.length,sofa.modules.length);
 for(const [i,m] of sofa.modules.entries()){
  const points=seats[i][1].split(' ').map(pair=>pair.split(',').map(Number));
  assert.equal(points.length,m.outline.length);
  for(const [j,[u,d]] of m.outline.entries()){
   assert.ok(Math.abs((points[j][0]-points[0][0])-(u-m.outline[0][0])*scale)<.025);
   assert.ok(Math.abs((points[j][1]-points[0][1])+(d-m.outline[0][1])*scale)<.025);
  }
  assert.ok(sheet.includes(m.drawer.map(mm).join(' × ')));
  assert.ok(sheet.includes(m.back.map(mm).join(' / ')));
 }
 assert.ok(svg.includes('295'));
});

test('cabinet profiles and registration respond to the lining and the placed cabinet',()=>{
 const w=plan.best.wardrobe,section=localCabinet(w),tray=wardrobeTray(section);
 const profiles=[...svg.matchAll(/data-level="(\d+)" points="([^"]+)"/g)];
 assert.deepEqual(profiles.map(m=>Number(m[1])),[328,1676]);
 assert.notEqual(profiles[0][2],profiles[1][2]);
 for(const x of [-w.length/2,w.length/2]){
  const coords=cabinetPoint(w.pose,x,section.box[3]);
  assert.ok(svg.includes(coords.map(mm).join(' / ')));
 }
 assert.ok(svg.includes([tray.w,tray.d,tray.h].map(mm).join(' × ')));
 assert.ok(svg.includes(String(mm(tray.clear[3]-tray.clear[2]))));
 // A manufactured test wall has a different crease on each shelf.
 // Verify the inverse transform, not just the presence of two drawings.
 const levelDepths=[];
 const profile={clear(lo,hi){
  assert.ok(Math.abs((hi-lo)-.022)<1e-8);
  const y=(lo+hi)/2,depth=.12+y*.05;
  levelDepths.push(mm(section.box[3]+depth));
  return [[-2,-.08],[0,-depth],[2,-.08],[2,2],[-2,2]].map(([u,v])=>cabinetPoint(w.pose,u,v));
 }};
 const line=moduleSheet({...plan,bands:{profile}});
 assert.equal(levelDepths.length,5);
 for(const d of levelDepths)assert.ok(line.includes('>'+d+'</text>'));
 const without=moduleSheet({...plan,best:{...plan.best,wardrobe:null}},true);
 assert.match(without,/No wardrobe/);
 assert.doesNotMatch(without,/data-level|NaN|Infinity|undefined/);
});
