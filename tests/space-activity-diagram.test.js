import test from 'node:test';
import assert from 'node:assert/strict';
import {itemAt,spec,strip} from '../src/space-activities.js';
import {activityDiagram,activityShapes} from '../src/space-activity-diagram.js';

const ru=a=>a,en=(a,b)=>b;
const floor=[[-2,-1],[0,-2],[2,-1],[2,1],[0,2],[-2,1]];
function room(purpose='tea'){
 const item=itemAt({purpose,kind:'station',w:1.23,d:1.3},1,0,-Math.PI/2);
 item.approach=[.18,0];item.route=strip([0,0],item.approach,.54);
 return {shell:{floor},bands:{standing:floor},entry:[0,1.4],threshold:[0,2],width:.85,
  settings:{purpose},opening:{width:.93},best:{activity:true,items:[item],
   paths:[[[0,1.4],[0,0]],[[0,0],item.approach]]},
  windowPanels:[{id:'P<2 & "x"',outline:[[-2,-1],[-1,-1.5],[-1,-1.1]]}]};
}
test('a domestic overlay contains only rotated reservations and their actual approach',()=>{
 const p=room('library');
 p.best.activity=false;
 p.best.items.push(itemAt(spec('work','wall',0,0,0),0,-1,0),
  itemAt({kind:'divider',purpose:'home',w:1.35,d:.226},-1,0,Math.PI/2));
 const svg=activityShapes(p,ru);
 assert.doesNotMatch(svg,/<svg|<defs|undefined|NaN|P&lt;2/);
 assert.match(svg,/points="1.65,-0.615 1.65,0.615 0.35,0.615 0.35,-0.615"/);
 assert.match(svg,/Чтение/);
 assert.match(svg,/Ширма/);
 assert.match(svg,/data-kind="wall"/);
 assert.match(svg,/data-approach/);
 assert.equal(activityShapes({best:{}},en),'');
});
test('a second activity dome rotates its facade, routes and items into the first dome',()=>{
 const p=room(),annex=room('garden');
 const toMain=([x,z])=>[6-z,1+x];
 annex.route=[[.25,2],[.25,0],[0,0]];
 Object.assign(p,{annex,annexTransform:{toMain},link:{end:[2,0],strip:[[0,-.4],[2,-.4],[2,.4],[0,.4]]}});
 const svg=activityDiagram(p,en);
 assert.match(svg,/role="img"/);
 assert.match(svg,/points="7,-1 8,1 7,3 5,3 4,1 5,-1"/);
 assert.match(svg,/points="7,-1 7.5,0 7.1,0"/);
 assert.match(svg,/Garden/);
 assert.match(svg,/Lounge/);
 assert.match(svg,/data-link/);
 assert.match(svg,/points="0,0 2,0 4,1.25 6,1.25 6,1"/);
 assert.ok(svg.includes(activityShapes(annex,en,toMain)));
 const [x,y,w,h]=svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
 assert.ok(x< -2&&x+w>8&&y< -2&&y+h>3);
 assert.doesNotMatch(svg,/P<2|undefined|NaN/);
 assert.match(svg,/P&lt;2 &amp;/);
});
test('the fabric flap follows its two jambs, even in an empty pavilion',()=>{
 const p=room();
 p.best.items=[];p.best.paths=[p.best.paths[0]];
 p.canopy={lo:-.42,hi:.62,door:[{p:[[-.42,0,2],[.62,0,2],[.62,2,1.85]]}]};
 const svg=activityDiagram(p,ru);
 assert.match(svg,/Полог/);
 assert.match(svg,/points="-0.42,2 0.62,2"/);
 assert.doesNotMatch(svg,/data-kind="station"|undefined|NaN/);
 assert.equal(activityDiagram({error:'fit'},ru),'');
});
