import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {envelope} from '../src/room-envelope.js';
import {profiles,area,pointInside,cutBox,spanAt} from '../src/space-contours.js';

const hd6=buildFrame(catalogDesign('hd6'));
test('an outward belly is not floor, and the deck needs its own datum',()=>{
 const shell=envelope(hd6),p=profiles(shell);
 assert.ok(area(p.clear(1.2,1.2))>shell.area+1);
 assert.ok(Math.abs(area(p.clear(0,1.2))-shell.area)<.002);
 assert.ok(area(p.clear(0,2))<shell.area);
 assert.ok(area(p.clear(2.1,2.28))>area(p.clear(2.1,3.48)));
 assert.equal(area(p.clear(0,10)),0);
 assert.ok(Math.abs(area(cutBox(p.clear(0,2),[-1,1,-1,1]))-4)<1e-8);
});
test('a vertical slice keeps the faceted overhang beyond the floor',()=>{
 const shell=envelope(hd6),p=profiles(shell);
 const cut=p.vertical(0,0);
 assert.ok(cut.some(([z])=>z>spanAt(shell.floor,0,0)[1]+.01));
 assert.ok(cut.some(([,y])=>Math.abs(y-shell.ceiling([0,0,0,0]))<1e-5));
});
for(const [id,system] of [['hd6','hexa'],['hd7','hexa'],['td6','tria'],['zd6','zome']])test('clear polygon agrees with independent triangle queries at rotated '+id,()=>{
 const shell=envelope(buildFrame(catalogDesign(id,system)),.43),p=profiles(shell);
 for(const h of [.9,1.55,2,2.28,3.48]){
  const ring=p.clear(0,h);
  assert.ok(area(ring)>0);
  for(let i=-25;i<=25;i++)for(let j=-25;j<=25;j++){
   const x=i*.165+.019,z=j*.165+.031;
   const actual=shell.ceiling([x,x,z,z]);
   if(Math.abs(actual-h)>1e-6)assert.equal(pointInside(ring,x,z),actual>=h,JSON.stringify({x,z,h,actual}));
  }
 }
});
