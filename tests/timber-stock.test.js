import test from 'node:test';
import assert from 'node:assert/strict';
import {add,cross,mul,unit} from '../src/geometry.js';
import {referenceShell,hd6Size} from '../src/house-shell.js';
import {stripStudy,stockSummary} from '../src/timber-stock.js';

const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} ≠ ${expected}`);
const n=unit([1,2,-3]),u=unit([2,-1,0]),v=cross(n,u);
const tilted=points=>points.map(([x,y])=>add([4,3,-2],add(mul(u,x),mul(v,y))));
const rectangle=w=>({p:tilted([[0,0],[2,0],[2,w],[0,w]]),n});

test('tilted sheet has independent strip width, diagonal, area and blank width',()=>{
 const {p}=rectangle(1.2);
 const s=stripStudy(p,n);
 close(s.width,1200);
 close(s.span,Math.hypot(2000,1200));
 close(s.area,2.4);
 close(s.folded,1240);
});

test('concavity keeps the true area, uses the hull for width and prevents a fold layout',()=>{
 // The two long sides of the hull bridge notches. Neither occurs in the contour.
 const p=tilted([[0,0],[1,.2],[2,0],[2,1],[1,.8],[0,1]]);
 const s=stripStudy(p,n);
 close(s.width,1000);
 close(s.area,1.6);
 assert.equal(s.folded,null);
});

test('short edges and acute corners withhold the blank and do not inflate oversize counts',()=>{
 const acute={p:tilted([[0,0],[3,0],[1.5,1.4]]),n};
 const summary=stockSummary([acute,rectangle(.07),rectangle(1.2),rectangle(1.25),rectangle(1.3)]);
 assert.equal(summary.count,5);
 assert.equal(summary.unknown,2);
 close(summary.maxWidth,1400);
 close(summary.maxFolded,1340);
 assert.deepEqual(summary.scenarios,[
  {width:1200,over:3,overFolded:3},
  {width:1250,over:2,overFolded:2},
  {width:1300,over:1,overFolded:1}
 ]);
 assert.equal(stockSummary([acute]).maxFolded,null);
});

test('HD6 reference before opening, including future windows and excluding skirt',()=>{
 const {faces}=referenceShell(hd6Size);
 const summary=stockSummary(faces);
 assert.equal(summary.count,61);
 assert.equal(summary.unknown,0);
 close(summary.maxWidth,1449.72652593516);
 close(summary.maxFolded,1489.72652593516);
 assert.deepEqual(summary.scenarios,[1200,1250,1300].map(width=>({width,over:46,overFolded:46})));
 // For this pentagon the opposite support is a vertex, so adding 40 mm is wrong.
 const {p,n}=faces.find(f=>f.hd6Type==='А');
 const {folded,width}=stripStudy(p,n);
 close(folded-width,20);
});

test('reject invalid flat patterns instead of measuring a foreshortened projection',()=>{
 const {p}=rectangle(1);
 p[2]=add(p[2],mul(n,.01));
 assert.throws(()=>stripStudy(p,n),RangeError);
 assert.throws(()=>stripStudy(tilted([[0,0],[1,0],[2,0]]),n),RangeError);
});
