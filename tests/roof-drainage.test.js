import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeDrainage} from '../src/roof-drainage.js';
const panel=(faceKey,p,n)=>({faceKey,p,n});
const up=[0,1,0];
const drain=faces=>analyzeDrainage({faces});
test('a tilted roof discharges at its eave; a wall is not a roof slope',()=>{
 const f=panel('roof',[[0,3,0],[1,2,0],[1,2,1],[0,3,1]],[1,1,0]);
 const wall=panel('wall',[[1,2,0],[1,0,0],[1,0,1],[1,2,1]],[1,0,0]);
 assert.deepEqual(drain([f,wall]).counts,{roofFaces:1,flatFaces:0,basins:0,basinFaces:0,problemFaces:0})
});
test('a flat with open edges is marked once across CSG fragments and has no trapped low point',()=>{
 const r=drain([panel('cap',[[0,2,0],[0,2,2],[1,2,2],[1,2,0]],up),
  panel('cap',[[1,2,0],[1,2,1],[2,2,1],[2,2,0]],up),
  panel('cap',[[1,2,1],[1,2,2],[2,2,2],[2,2,1]],up)]);
 assert.deepEqual(r.flatFaces,['cap']);assert.equal(r.basins.length,0);assert.deepEqual(r.problemFaces,['cap'])
});
function gutter(closed,fall=0){
 // A level central gutter A–B between two pitched roof planes.
 const a=[0,1,0],b=[2,1-fall,0],l=[0,2,1],q=[2,2-fall,1],t=[0,2,-1],u=[2,2-fall,-1];
 const faces=[panel('north',[a,b,q,l],[-fall/2,1,-1]),panel('south',[b,a,t,u],[-fall/2,1,1])];
 if(closed){
  const front=[-1,2,0],back=[3,2,0];
  faces.push(panel('front1',[a,l,front],[1,1,-1]),panel('front2',[a,front,t],[1,1,1]),
   panel('back1',[b,back,q],[-1,1,-1]),panel('back2',[b,u,back],[-1,1,1]));
 }
 return faces
}
test('a level or descending valley with an exit is not a basin',()=>{
 for(const delta of [0,.5]){const r=drain(gutter(false,delta));assert.equal(r.basins.length,0);assert.equal(r.levelsWithOutlet,r.checkedLevels)}
});
test('the same valley closed by rising end planes is one basin; all adjacent slopes are identified',()=>{
 const faces=gutter(true),r=drain(faces);
 assert.equal(r.flatFaces.length,0);assert.ok(r.levelsWithOutlet<r.checkedLevels);assert.equal(r.basins.length,1);assert.equal(r.basins[0].y,1);
 assert.deepEqual(new Set(r.basinFaces),new Set(faces.map(f=>f.faceKey)));
 // T-junction on the north slope: two pieces meet one long edge on the south.
 const a=[0,1,0],c=[1,1,0],b=[2,1,0],l=[0,2,1],m=[1,2,1],q=[2,2,1];
 const split=[panel('north',[a,c,m,l],[0,1,-1]),panel('north',[c,b,q,m],[0,1,-1]),...faces.slice(1)];
 assert.deepEqual(drain(split).counts,r.counts)
});
test('a horizontal bottom enclosed by rising walls is both flat and trapped even at Y=0',()=>{
 const p=[[0,0,0],[0,0,1],[1,0,1],[1,0,0]],faces=[panel('floor',p,up)];
 for(let i=0;i<4;i++){const a=p[i],b=p[(i+1)%4];faces.push(panel('wall'+i,[a,b,[b[0],1,b[2]],[a[0],1,a[2]]],i%2?[0,0,1]:[1,0,0]))}
 const r=drain(faces);assert.deepEqual(r.flatFaces,['floor']);assert.equal(r.basins.length,1);assert.deepEqual(r.basinFaces,['floor'])
});
test('a bowl draining through a descending multi-panel notch has a route to an exterior edge',()=>{
 const a=[0,2,0],b=[1,1.5,0],c=[2,1.2,0];
 const l0=[-1,3,1],r0=[-1,3,-1],l1=[1,2.5,1],r1=[1,2.5,-1],l2=[2,2.2,1],r2=[2,2.2,-1];
 const faces=[panel('upper-left',[a,l1,l0]),panel('upper-right',[a,r0,r1]),
  panel('back',[a,l0,r0]),panel('channel-left',[a,b,l1]),panel('channel-right',[b,a,r1]),
  panel('out-left',[b,c,l2,l1]),panel('out-right',[c,b,r1,r2])];
 // The fixture uses no supplied normals. Orient each surface to face the sky.
 for(const f of faces){
  const areaXZ=f.p.reduce((v,p,i)=>v+p[0]*f.p[(i+1)%f.p.length][2]-p[2]*f.p[(i+1)%f.p.length][0],0);
  if(areaXZ>0)f.p.reverse();
 }
 const r=drain(faces);
 assert.equal(r.counts.roofFaces,faces.length);assert.equal(r.basins.length,0);assert.equal(r.levelsWithOutlet,r.checkedLevels);
});
