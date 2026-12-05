import test from 'node:test';
import assert from 'node:assert/strict';
import {checkPassage,checkWalkStrip,minPassageHeight} from '../src/passage-clearance.js';
const walk={from:[0,0,0],to:[2,0,0]};
const quad=(x0,x1,y,z0=-1,z1=1)=>({n:[0,1,0],p:[[x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0]]});
const roof=[quad(0,2,2.4)],solid=surfaces=>({solid:{valid:true,surfaces}});
test('clear headroom is continuous, includes both entries, and admits exactly 2.2 m',()=>{
 assert.equal(minPassageHeight,2.2);
 for(const height of [2.199,2.2,2.25])assert.deepEqual(checkPassage(walk,[quad(0,2,height)]),{ok:height>=2.2,height});
 const sloped={n:[0,.9,.1],p:[[0,2.1,-1],[0,2.1,1],[2,2.6,1],[2,2.6,-1]]};
 assert.deepEqual(checkPassage(walk,[sloped]),{ok:false,height:2.1});
 assert.deepEqual(checkPassage(walk,[...roof,{n:[1,0,0],p:[[2,0,-1],[2,2.4,-1],[2,2.4,1],[2,0,1]]}]),{ok:false,height:0});
 assert.deepEqual(checkPassage({from:walk.from,to:walk.from},roof),{ok:false,height:0});
});
test('a narrow hole or point-to-point neck fails; actual continuous ridge and interior triangle fan pass',()=>{
 assert.equal(checkPassage(walk,[quad(0,.791,3),quad(.792,2,3)]).ok,false);
 assert.equal(checkPassage(walk,[quad(0,2,3,-1,0)]).ok,false);
 const y=2.4,pt=(x,z)=>[x,y,z],tri=(...p)=>({p,n:[0,1,0]});
 const left=tri(pt(0,-1),pt(1,0),pt(0,1)),right=tri(pt(1,0),pt(2,-1),pt(2,1));
 assert.equal(checkPassage(walk,[left,right]).ok,false);
 const fan=[left,right,tri(pt(1,0),pt(0,1),pt(2,1)),tri(pt(1,0),pt(0,-1),pt(2,-1))];
 assert.equal(checkPassage(walk,fan).ok,true);
 const pitched=[{n:[0,1,1],p:[[0,2,1],[2,2,1],[2,3,0],[0,3,0]]},{n:[0,1,-1],p:[[0,3,0],[2,3,0],[2,2,-1],[0,2,-1]]}];
 assert.deepEqual(checkPassage(walk,pitched),{ok:true,height:3});
});
test('an off-grid crossing by actual solid reduces headroom; floor threshold and remote stock do not',()=>{
 const thin=solid([quad(1.217,1.219,2.138).p]);
 const threshold={a:[.1,0,-1],b:[.1,0,1],...solid([quad(.05,.15,0).p,quad(.05,.15,.092).p])};
 const floating={a:[.1,.2,-1],b:[.1,.2,1],...solid([quad(.05,.15,.14).p])};
 assert.deepEqual(checkPassage(walk,roof,[thin,threshold]),{ok:false,height:2.138});
 assert.deepEqual(checkPassage(walk,[...roof,{...quad(0,2,0),bottom:true}],[threshold]),{ok:true,height:2.4});
 assert.deepEqual(checkPassage(walk,roof,[floating]),{ok:false,height:.14});
 const unknown={a:[.1,2,-1],b:[.1,2,1],width:95,depth:45,solid:{valid:false,surfaces:[]}};
 assert.deepEqual(checkPassage(walk,roof,[unknown]),{ok:false,height:null});
 assert.deepEqual(checkPassage(walk,roof,[{...unknown,a:[3,2,-1],b:[3,2,1]}]),{ok:true,height:2.4});
 assert.equal(checkPassage(walk,roof,[{...unknown,a:[1,2,.05],b:[1,2,1]}]).height,null);
});
test('rotation, translation and elevated floor preserve a true 2.1 m soffit cut at the portal',()=>{
 const phi=.58,rot=([x,y,z])=>[6+x*Math.cos(phi)-z*Math.sin(phi),y+1.7,-3+x*Math.sin(phi)+z*Math.cos(phi)];
 const route={from:rot(walk.from),to:rot(walk.to)};
 const faces=roof.map(f=>({...f,p:f.p.map(rot)}));
 const rail=solid([[[0,2.1,-1],[0,2.1,1],[.11,2.4,1],[.11,2.4,-1]].map(rot)]);
 const result=checkPassage(route,faces,[rail]);assert.equal(result.ok,false);assert.ok(Math.abs(result.height-2.1)<1e-8);
});
test('the full strip detects an off-axis shoulder beam and measures the soffit at the clipped boundary',()=>{
 const low=solid([quad(1.217,1.219,2.035,.328,.333).p]);
 assert.equal(checkPassage(walk,roof,[low]).ok,true);
 assert.deepEqual(checkWalkStrip(walk,roof,[low]),{ok:false,height:2.035});
 assert.deepEqual(checkWalkStrip(walk,roof,[low],.6),{ok:true,height:2.4});
 const sloped={n:[0,1,.5],p:[[0,2.8,-1],[2,2.8,-1],[2,1.8,1],[0,1.8,1]]};
 assert.ok(Math.abs(checkWalkStrip(walk,[sloped]).height-2.1)<1e-8);
 assert.deepEqual(checkWalkStrip(walk,[quad(0,2,2.2,-.4,.4)]),{ok:true,height:2.2});
});
test('a hole away from axis fails even with a doubly covered area of equal size beside it',()=>{
 const narrow=[quad(0,2,3,-.4,.21),quad(0,2,3,.22,.4),quad(0,.71,3,.21,.22),quad(.72,2,3,.21,.22)];
 assert.equal(checkPassage(walk,narrow).ok,true);
 assert.equal(checkWalkStrip(walk,[...narrow,quad(.7,.71,3,.21,.22)]).ok,false);
 assert.equal(checkWalkStrip(walk,[...narrow,quad(.705,.725,3,.197,.238)]).ok,true);
 assert.equal(checkWalkStrip(walk,[quad(0,2,3,-.395,.395)]).ok,false);
});
test('touching lateral jambs define exact clear width; blockers at either entrance intrude',()=>{
 const wall=z=>({n:[0,0,1],p:[[0,0,z],[2,0,z],[2,2.4,z],[0,2.4,z]]});
 assert.equal(checkWalkStrip(walk,[...roof,wall(-.4),wall(.4)]).ok,true);
 assert.equal(checkWalkStrip(walk,[...roof,wall(.399)]).height,0);
 for(const x of [0,2]){
  const blocker=solid([[[x,2.11,-.39],[x,2.11,-.32],[x,2.3,-.32],[x,2.3,-.39]]]);
  assert.deepEqual(checkWalkStrip(walk,roof,[blocker]),{ok:false,height:2.11})
 }
 const missing={a:[.8,2,.48],b:[1,2,.48],width:95,depth:45,solid:{valid:false}};
 assert.deepEqual(checkWalkStrip(walk,roof,[missing]),{ok:false,height:null});
 assert.deepEqual(checkWalkStrip(walk,roof,[{...missing,a:[2.3,2,0],b:[2.4,2,0]}]),{ok:true,height:2.4});
});
test('a diagonally tiled strip has full coverage after rotation; a skewed opening still clips in 3D',()=>{
 const phi=.78,rot=([x,y,z])=>[.8+x*Math.cos(phi)-z*Math.sin(phi),y+2,-5+x*Math.sin(phi)+z*Math.cos(phi)];
 const loc=[[0,2.4,-.4],[2,2.4,-.4],[2,2.4,.4],[0,2.4,.4]].map(rot);
 const roof=[[0,1,2],[0,2,3]].map(ids=>({p:ids.map(i=>loc[i]),n:[0,1,0]}));
 const w={from:rot(walk.from),to:rot(walk.to)};
 const test=checkWalkStrip(w,roof);assert.ok(test.ok);assert.ok(Math.abs(test.height-2.4)<1e-8);
 const r=solid([quad(1,1.03,2.01,-.41,-.38).p.map(rot)]);
 assert.ok(Math.abs(checkWalkStrip(w,roof,[r]).height-2.01)<1e-8);
});
