import test from 'node:test';
import assert from 'node:assert/strict';
import {boardViews,projectBoard,boardGroups} from '../src/board-drawing.js';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {autoTower} from '../src/rebuild.js';

test('the cutting album accounts for every blank, including the three arch members',()=>{
 const model=buildFrame(autoTower(makeDesign('duet')));
 const rails=model.rails.rails,groups=boardGroups(rails);
 // 481 original blanks plus two new perimeter members per wall cassette
 // and two extra blanks in each of the two three-piece vertical returns.
 const expected=481+2*model.lowerBelt.panels.length+4;
 assert.equal(groups.flatMap(g=>g.ids).length,expected);
 assert.equal(new Set(groups.flatMap(g=>g.ids)).size,expected);
 const arch=rails.find(r=>r.bundle&&!r.signature.includes('/skirt/'));
 const boards=boardViews(arch);
 assert.equal(boards.length,3);
 for(const [i,b] of boards.entries()){
  assert.equal(b.length,arch.pieceLengths[i]);
  const view=projectBoard(b);
  assert.ok(view.edge&&view.faces.some(f=>f.marked));
  assert.ok(view.lines.length>3);
  assert.ok(view.lines.flat(2).every(Number.isFinite));
  assert.ok(view.edge[0][0]<view.edge[1][0]);
  assert.ok(view.lines.length<b.faces.reduce((s,f)=>s+f.p.length,0)/2);
 }
 for(const g of groups)assert.ok(g.board.length>0);
});
