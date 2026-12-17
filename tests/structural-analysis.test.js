import test from 'node:test';
import assert from 'node:assert/strict';
import {rectangle,analyseStructure,sizeStructure} from '../src/structural-analysis.js';
import {structuralSettings} from '../src/structural-settings.js';
import {structuralModel} from '../src/structural-model.js';
import {projectFile,readProject} from '../src/project-file.js';
import {makeDesign} from '../src/gallery.js';
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
const beam=()=>({nodes:[[0,0,0],[2,0,0]],members:[{a:0,b:1,side:[0,1,0],width:100,depth:200,blankDepth:200,scale:1,index:0,surface:2,projected:2,windX:0,windZ:0}],supports:[[true,true,true,true,true,true],[false,false,false,false,false,false]],stock:{width:100,depth:200},height:2,issues:[],extras:false});
test('reference settings round-trip without deriving strength from species or density',()=>{
 const c=makeDesign('hd6');c.engineering=structuralSettings({snow:2.4,auto:false});
 assert.deepEqual(readProject(projectFile({c})).c.engineering,c.engineering);
 assert.equal(structuralSettings({snow:Infinity}).snow,1.5);
 assert.equal(structuralSettings({snow:-20}).snow,0);
});
test('section moments and force envelopes match a uniformly loaded cantilever',()=>{
 const model=beam(),settings=structuralSettings({snow:0,wind:0,dead:1,density:500}),r=analyseStructure(model,settings);
 assert.equal(r.ok,true);
 const q=1000+500*9.81*.1*.2,section=rectangle(.1,.2);
 near(r.maxMoment,q*2**2/2);
 near(r.maxDisplacement,q*2**4/(8*settings.E*1e6*section.Iz)+q*2**2/(2*settings.G*1e6*(5*section.A/6)));
 assert.ok(r.maxResidual<1e-8);
 near(section.A,.02);near(section.Iy,.1*.2**3/12);
});
test('no automatic recommendation for invalid or disconnected geometry',()=>{
 const m=beam();m.issues=['disconnected'];
 assert.deepEqual(sizeStructure(m,{}),{current:{ok:false,issues:['disconnected']},recommended:null});
});
test('greater load cannot reduce the required screen utilisation for the same section',()=>{
 const model=beam();const a=analyseStructure(model,{dead:.5,snow:0,wind:0}),b=analyseStructure(model,{dead:3,snow:0,wind:0});
 assert.ok(b.utilisation>a.utilisation);assert.ok(b.maxDisplacement>a.maxDisplacement);
});
test('adapter rejects zero edges and preserves unsupported scope',()=>{
 const m={faces:[],rails:{rails:[{a:[0,0,0],b:[0,0,0],width:95,depth:45,frame:{side:[1,0,0]}}]},strictPanels:{complete:false},dim:{h:3}};
 const result=structuralModel(m);assert.ok(result.issues.includes('degenerate'));assert.ok(result.issues.includes('open-shell'));
});

test('pin-jointed rigidity distinguishes a braced tetrahedron from a mechanism',async()=>{
 const {pinnedMechanisms}=await import('../src/structural-rigidity.js');
 const nodes=[[0,0,0],[1,0,0],[0,0,1],[.2,1,.2]],members=[{a:0,b:3},{a:1,b:3},{a:2,b:3}],supports=[[true,true,true],[true,true,true],[true,true,true],[false,false,false]];
 assert.equal(pinnedMechanisms({nodes,members,supports}).mechanisms,0);
 assert.equal(pinnedMechanisms({nodes,members:members.slice(0,2),supports}).mechanisms,1);
});

test('cantilever local deflection uses internal stationary point, not nine samples',()=>{
 const model=beam(),settings=structuralSettings({dead:1,snow:0,wind:0,density:500}),r=analyseStructure(model,settings);
 assert.equal(r.ok,true);
 const L=2,q=1000+500*9.81*.1*.2,section=rectangle(.1,.2),EI=settings.E*1e6*section.Iz,GA=settings.G*1e6*5*section.A/6;
 // Independent bounded maximization of the analytical relative-to-chord curve.
 // Signs of shear and bending differ after chord subtraction. Return the
 // magnitude so this test remains independent of force sign conventions.
 const exact=t=>{
  const deflection=q*L**4/(24*EI)*(t**4-4*t**3+6*t*t)+q*L*L/(2*GA)*(2*t-t*t);
  const tip=q*L**4/(8*EI)+q*L*L/(2*GA);
  return Math.abs(deflection-t*tip);
 };
 let lo=0,hi=1;
 for(let k=0;k<100;k++){const a=lo+(hi-lo)/3,b=hi-(hi-lo)/3;if(exact(a)>exact(b))hi=b;else lo=a;}
 near(r.maxLocalDeflection,exact((lo+hi)/2),1e-10);
 const oldSample=Math.max(...Array.from({length:9},(_,i)=>exact(i/8)));
 assert.ok(r.maxLocalDeflection>=oldSample);
});
test('load diagrams balance support forces and recover the deflected cantilever',()=>{
 const r=analyseStructure(beam(),{dead:1,snow:2,wind:.5,density:500});
 const load=name=>r.loadsSummary.find(c=>c.name===name);
 for(const c of r.loadsSummary)for(let k=0;k<3;k++)near(c.total[k]+c.reactions.reduce((s,p)=>s+p.force[k],0),0);
 near(load('dead').total[1],-2196.2);
 near(load('gravity').total[1],-6196.2);
 near(load('half-minus').total[1],load('dead').total[1]);
 const row=load('gravity').members[0];
 near(row.moment,6196.2);
 near(row.curve[0][1],0);
 near(row.curve.at(-1)[1],-r.maxDisplacement);
 assert.ok(load('uplift').reactions[0].force[1]<0);
});
test('opposite half snow cases partition the full snow force across a crossing member',()=>{
 const m=beam();m.nodes=[[-.5,0,0],[1.5,0,0]];
 const cases=analyseStructure(m,{snow:2,wind:0}).loadsSummary;
 const load=id=>cases.find(c=>c.name===id).total[1];
 near(load('half-snow')-load('dead'),-3000);
 near(load('half-minus')-load('dead'),-1000);
 near(load('half-snow')+load('half-minus'),load('gravity')+load('dead'));
});
