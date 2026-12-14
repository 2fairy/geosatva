import test from 'node:test';
import assert from 'node:assert/strict';
import {polynomialRoots,polyValue,multiplyPolynomial,normStations,stressStations} from '../src/structural-extrema.js';
const near=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
test('derivative isolation finds seven simple roots including endpoints',()=>{
 const expected=[0,.12,.27,.41,.62,.83,1];
 const p=expected.reduce((a,t)=>multiplyPolynomial(a,[-t,1]),[1]);
 const result=polynomialRoots(p);assert.equal(result.length,expected.length);
 result.forEach((x,i)=>near(x,expected[i]));
});
test('even multiplicity and dimensional coefficient scales retain roots',()=>{
 const p=[.2,.2,.7].reduce((a,t)=>multiplyPolynomial(a,[-t,1]),[1]);
 for(const scale of [1e-20,1,1e20]){
  const result=polynomialRoots(p.map(x=>x*scale));
  assert.equal(result.length,2);near(result[0],.2);near(result[1],.7);
 }
 assert.deepEqual(polynomialRoots([0,0]),[]);assert.deepEqual(polynomialRoots([1]),[]);
});
test('cantilever tip-load chord-relative deflection peaks between old sample stations',()=>{
 // 6EI/(PL³) times v(t)-t*v(1) = -2t + 3t² - t³.
 const p=[0,-2,3,-1],stations=[0,...normStations([p]),1];
 const peak=stations.reduce((a,b)=>Math.abs(polyValue(p,a))>Math.abs(polyValue(p,b))?a:b);
 near(peak,1-1/Math.sqrt(3));
 near(Math.abs(polyValue(p,peak)),2/(3*Math.sqrt(3)));
 const sampled=Math.max(...Array.from({length:9},(_,i)=>Math.abs(polyValue(p,i/8))));
 assert.ok(Math.abs(polyValue(p,peak))>sampled*1.01);
});
test('UDL cantilever chord-relative quartic finds analytical interior extremum',()=>{
 // 24EI/(qL⁴) times v(t)-t*v(1).
 const p=[0,-3,6,-4,1],stations=normStations([p]);
 const expected=1-Math.cbrt(.25);
 assert.ok(stations.some(t=>Math.abs(t-expected)<1e-9));
});
test('combined signed axial and biaxial bending includes an off-grid stress maximum',()=>{
 const N=[1,.2],My=[1,4,-5],Mz=[-.5,.4];
 const properties={A:1,Wy:1,Wz:1,fc:1,ft:1,fm:1};
 const stations=[0,...stressStations(N,My,Mz,properties),1];
 // In the active positive-N, positive-My, negative-Mz branch: 2.5+3.8t-5t².
 const expected=.38;assert.ok(stations.some(t=>Math.abs(t-expected)<1e-10));
 const stress=t=>Math.abs(polyValue(N,t))+Math.abs(polyValue(My,t))+Math.abs(polyValue(Mz,t));
 near(Math.max(...stations.map(stress)),stress(expected));
});
