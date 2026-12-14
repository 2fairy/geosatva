import test from 'node:test';
import assert from 'node:assert/strict';
import {solveFrame,prepareFrame} from '../src/structural-solver.js';
const E=11e9,G=.69e9,A=.095*.045,Iy=.095*.045**3/12,Iz=.045*.095**3/12,J=1e-6,L=2;
const section={E,G,A,Iy,Iz,J,side:[0,1,0]};
const fixed=[true,true,true,true,true,true],free=[false,false,false,false,false,false];
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol*Math.max(Math.abs(b),1e-8),`${a} vs ${b}`);
const cantilever=(force,q)=>solveFrame({nodes:[[0,0,0],[L,0,0]],members:[{a:0,b:1,...section,q}],loads:[[0,0,0,0,0,0],force],supports:[fixed,free]});
function must(r){assert.equal(r.ok,true,r.error);assert.ok(r.residual<1e-8);return r;}
test('cantilever axial load and torque match PL/EA and TL/GJ',()=>{
 const P=130,T=9,r=must(cantilever([P,0,0,T,0,0]));
 near(r.displacements[1][0],P*L/E/A);near(r.displacements[1][3],T*L/G/J);
 near(r.reactions[0][0],-P);near(r.reactions[0][3],-T);
});
test('cantilever bends independently about both local axes with correct rotation signs',()=>{
 const Py=80,Pz=-60,r=must(cantilever([0,Py,Pz,0,0,0]));
 near(r.displacements[1][1],Py*L**3/(3*E*Iz));near(r.displacements[1][5],Py*L**2/(2*E*Iz));
 near(r.displacements[1][2],Pz*L**3/(3*E*Iy));near(r.displacements[1][4],-Pz*L**2/(2*E*Iy));
 near(r.reactions[0][5],-Py*L);near(r.reactions[0][4],Pz*L);
});
test('cantilever UDL has exact tip displacement and consistent fixed-end resultants',()=>{
 const q=[3,-120,70],r=must(cantilever([0,0,0,0,0,0],q));
 near(r.displacements[1][0],q[0]*L**2/(2*E*A));
 near(r.displacements[1][1],q[1]*L**4/(8*E*Iz));near(r.displacements[1][2],q[2]*L**4/(8*E*Iy));
 near(r.displacements[1][5],q[1]*L**3/(6*E*Iz));near(r.displacements[1][4],-q[2]*L**3/(6*E*Iy));
 q.forEach((v,i)=>near(r.reactions[0][i],-v*L));
 near(r.memberForces[0].local[5],-q[1]*L**2/2);near(r.memberForces[0].local[4],q[2]*L**2/2);
 for(const v of r.memberForces[0].local.slice(6))assert.ok(Math.abs(v)<1e-9);
 assert.deepEqual(r.memberForces[0].localLoad,q);
});
test('simply supported UDL: exact midspan 5qL^4/384EI and zero end bending moments',()=>{
 const q=-230;
 const r=must(solveFrame({nodes:[[0,0,0],[L/2,0,0],[L,0,0]],
  members:[{a:0,b:1,...section,q:[0,q,0]},{a:1,b:2,...section,q:[0,q,0]}],
  supports:[[true,true,true,true,false,false],free,[false,true,true,false,false,false]]}));
 near(r.displacements[1][1],5*q*L**4/(384*E*Iz));
 near(r.reactions[0][1],-q*L/2);near(r.reactions[2][1],-q*L/2);
 assert.ok(Math.abs(r.memberForces[0].local[5])<1e-9);assert.ok(Math.abs(r.memberForces[1].local[11])<1e-9);
});
test('refining a cantilever preserves analytical nodal solution',()=>{
 const q=-120;
 for(const count of [1,2,4,8]){
  const nodes=Array.from({length:count+1},(_,i)=>[L*i/count,0,0]);
  const members=Array.from({length:count},(_,i)=>({a:i,b:i+1,...section,q:[0,q,0]}));
  const r=must(solveFrame({nodes,members,supports:[fixed]}));
  near(r.displacements.at(-1)[1],q*L**4/(8*E*Iz),1e-7);
 }
});
test('arbitrary proper rotation and translation preserve global displacement and reactions',()=>{
 const rotate=([x,y,z])=>[(x+2*y+2*z)/3,(2*x+y-2*z)/3,(-2*x+2*y-z)/3];
 const offset=[9,-7,11],force=[23,-80,60],moment=[2,3,-4],q=[4,-9,5];
 const ref=must(cantilever([...force,...moment],q));
 const r=must(solveFrame({nodes:[[0,0,0],[L,0,0]].map(p=>rotate(p).map((v,i)=>v+offset[i])),
  members:[{a:0,b:1,...section,side:rotate(section.side),q:rotate(q)}],
  loads:[Array(6).fill(0),[...rotate(force),...rotate(moment)]],supports:[fixed]}));
 for(let n=0;n<2;n++)for(const key of ['displacements','reactions']){
  const expected=[...rotate(ref[key][n].slice(0,3)),...rotate(ref[key][n].slice(3))];
  expected.forEach((v,i)=>{
   const absolute=key==='reactions'?1e-8:1e-12;
   assert.ok(Math.abs(r[key][n][i]-v)<=absolute+Math.abs(v)*1e-6);
  });
 }
});
test('unrestrained rigid motion, detached member and unused free node are rejected even without loads',()=>{
 assert.equal(cantilever([0,0,0,0,0,0]).ok,true);
 const member={a:0,b:1,...section};
 for(const spec of [
  {nodes:[[0,0,0],[L,0,0]],members:[member],supports:[]},
  {nodes:[[0,0,0],[L,0,0],[0,2,0],[L,2,0]],members:[member,{...member,a:2,b:3}],supports:[fixed]},
  {nodes:[[0,0,0],[L,0,0],[0,2,0]],members:[member],supports:[fixed]}
 ]){const r=solveFrame(spec);assert.equal(r.ok,false);assert.equal(r.code,'unstable');}
});
test('invalid geometry, units/properties and loads fail explicitly',()=>{
 const base={nodes:[[0,0,0],[L,0,0]],members:[{a:0,b:1,...section}],supports:[fixed]};
 for(const change of [
  {nodes:[[0,0,0],[0,0,0]]},{nodes:[[0,0,0],[NaN,0,0]]},
  {members:[{...base.members[0],E:0}]},{members:[{...base.members[0],side:[1,0,0]}]},
  {loads:[[],[0,NaN,0,0,0,0]]},{members:[{...base.members[0],a:2}]}
 ])assert.equal(solveFrame({...base,...change}).ok,false);
});
test('all-fixed member still reports exact reactions to uniform load',()=>{
 const q=-100,r=must(solveFrame({nodes:[[0,0,0],[L,0,0]],members:[{a:0,b:1,...section,q:[0,q,0]}],supports:[fixed,fixed]}));
 near(r.reactions[0][1],-q*L/2);near(r.reactions[1][1],-q*L/2);
 near(r.reactions[0][5],-q*L**2/12);near(r.reactions[1][5],q*L**2/12);
});
test('spatial frame reactions balance all applied forces and moments including UDL',()=>{
 const nodes=[[0,0,0],[1,2,0],[2,3,1]],q=[20,-40,30],load=[90,-50,60,8,-3,9];
 const r=must(solveFrame({nodes,members:[{a:0,b:1,...section,q},{a:1,b:2,...section,q}],loads:[undefined,undefined,load],supports:[fixed]}));
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const force=load.slice(0,3),moment=load.slice(3);
 const appliedMoment=cross(nodes[2],force);appliedMoment.forEach((v,i)=>{moment[i]+=v;});
 for(let k=0;k<2;k++){
  const L=Math.hypot(...nodes[k+1].map((v,i)=>v-nodes[k][i])),f=q.map(v=>v*L);
  const mid=nodes[k].map((v,i)=>(v+nodes[k+1][i])/2),m=cross(mid,f);
  f.forEach((v,i)=>{force[i]+=v;moment[i]+=m[i];});
 }
 force.forEach((v,i)=>near(r.reactions[0][i],-v,1e-7));moment.forEach((v,i)=>near(r.reactions[0][i+3],-v,1e-7));
});
test('prepared stiffness reuses factorization and isolates multiple load cases',()=>{
 const spec={nodes:[[0,0,0],[L,0,0]],members:[{a:0,b:1,...section,q:[0,-100,0]}],supports:[fixed]};
 const prepared=prepareFrame(spec);assert.equal(prepared.ok,true,prepared.error);
 for(const q of [[0,0,0],[3,-240,30],[-5,100,-90]]){
  const loads=[undefined,[20,-10,5,0,3,-2]];
  const reused=must(prepared.solve({loads,memberLoads:[q]}));
  const fresh=must(solveFrame({...spec,members:[{...spec.members[0],q}],loads}));
  assert.deepEqual(reused.displacements,fresh.displacements);
  assert.deepEqual(reused.memberForces,fresh.memberForces);
 }
 assert.deepEqual(prepared.solve().displacements,solveFrame(spec).displacements);
 assert.equal(prepared.solve({memberLoads:[[NaN,0,0]]}).ok,false);
});
test('Timoshenko optional shear areas add exact cantilever point-load and UDL deflection',()=>{
 const Ay=A*5/6,Az=A*.7,P=100,q=-60;
 for(const axis of [1,2]){
  const I=axis===1?Iz:Iy,As=axis===1?Ay:Az;
  const force=Array(6).fill(0);force[axis]=P;
  const udl=[0,0,0];udl[axis]=q;
  const spec={nodes:[[0,0,0],[L,0,0]],members:[{a:0,b:1,...section,Ay,Az,q:udl}],loads:[undefined,force],supports:[fixed]};
  const r=must(solveFrame(spec));
  near(r.displacements[1][axis],P*L**3/(3*E*I)+P*L/(G*As)+q*L**4/(8*E*I)+q*L**2/(2*G*As));
  near(r.reactions[0][axis],-P-q*L);
 }
 assert.equal(solveFrame({nodes:[[0,0,0],[L,0,0]],members:[{a:0,b:1,...section,Ay:0}],supports:[fixed]}).ok,false);
});
test('Timoshenko simply supported uniform load adds qL²/8GA at midspan',()=>{
 const Ay=5*A/6,Az=5*A/6,q=-120;
 const r=must(solveFrame({nodes:[[0,0,0],[L/2,0,0],[L,0,0]],
  members:[{a:0,b:1,...section,Ay,Az,q:[0,q,0]},{a:1,b:2,...section,Ay,Az,q:[0,q,0]}],
  supports:[[true,true,true,true,false,false],free,[false,true,true,false,false,false]]}));
 near(r.displacements[1][1],5*q*L**4/(384*E*Iz)+q*L**2/(8*G*Ay));
});
