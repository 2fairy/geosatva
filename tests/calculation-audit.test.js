import test from 'node:test';
import assert from 'node:assert/strict';
import {frame,boardVolume} from '../src/geometry.js';
import {solidMeasure} from '../src/timber.js';
import {standingVolume} from '../src/volume-fit.js';
import {reportSpace} from '../src/report-scope.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} vs ${b}`);
test('square frame equals outer prism minus the inner opening in cubic metres',()=>{
 const s=frame([[0,0,0],[1000,0,0],[1000,1000,0],[0,1000,0]],100,50);
 near(boardVolume(s.boards,100,50),(1-.8*.8)*.05);
});
test('tetrahedron: determinant volume, centroid, translation and cubic scaling',()=>{
 const pts=[[0,0,0],[2,0,0],[0,3,0],[0,0,4]],faces=[[0,2,1],[0,1,3],[0,3,2],[1,2,3]];
 for(const scale of [.001,1,10]){
  const p=pts.map(v=>v.map((x,i)=>x*scale+[7,-3,11][i]));
  const m=solidMeasure(faces.map(f=>f.map(i=>p[i])));
  near(m.volume,4*scale**3);
  m.center.forEach((v,i)=>near(v,[7,-3,11][i]+[.5,.75,1][i]*scale));
 }
});
test('sloping roof analytical integral above 2.2m: area 5.6, volume 20.16',()=>{
 const faces=[{p:[[0,1,0],[0,1,2],[4,5,2],[4,5,0]]}];
 const result=standingVolume(faces,2.2);
 near(result.area,5.6);near(result.volume,20.16);
});
test('report withholds an obsolete source volume when the current shell is open',()=>{
 const source={volume:12345,faces:[]};
 assert.equal(reportSpace({volume:null,source,strictPanels:{complete:false}}),null);
 assert.equal(reportSpace({volume:2,source,strictPanels:{complete:false}}),null);
 assert.equal(reportSpace({volume:null,source}),null);
 assert.equal(reportSpace({volume:2,faces:[]}).total,2);
});

test('a portal can be labelled with its uncut reference only when that shell is complete',async()=>{
 const {drawingSpace}=await import('../src/report-scope.js');
 const source={volume:24,faces:[{p:[[0,1,0],[0,1,2],[4,5,2],[4,5,0]]}],strictPanels:{complete:true}};
 const m={...source,volume:null,source,opening:{cut:{}}};
 assert.equal(reportSpace(m),null);
 const nominal=drawingSpace(m);
 assert.equal(nominal.beforeOpening,true);
 near(nominal.volume,20.16);near(nominal.total,24);
 assert.equal(drawingSpace({...m,opening:null}),null);
 assert.equal(drawingSpace({...m,strictPanels:{complete:false}}),null);
 assert.equal(drawingSpace({...m,source:{...source,strictPanels:{complete:false}}}),null);
 assert.equal(drawingSpace(source).beforeOpening,undefined);
});
