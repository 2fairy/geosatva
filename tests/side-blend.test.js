import test from 'node:test';
import assert from 'node:assert/strict';
import {layout,preset} from '../src/composition.js';
import {buildFrame} from '../src/model.js';
import {analyzeDrainage} from '../src/roof-drainage.js';
import {add,dist,dot,sub,cross,mag} from '../src/geometry.js';
const eps=1e-6;
const config=(opts,n=2)=>{
 const c=preset('row',n,true);c.shedCrown=true;Object.assign(c.nodes[1],opts);return c
};
function check(c){
 const positions=layout(c),m=buildFrame(c);
 for(const [i,p] of positions.entries())assert.deepEqual([p.x,p.y,p.z],[m.parts[i].x,m.parts[i].y,m.parts[i].z]);
 const pts=positions.flatMap(d=>d.local.faces.flatMap(f=>f.p.map(q=>add(q,[d.x,d.y,d.z]))));
 for(const k of [0,1,2]){
  assert.ok(Math.abs(m.bounds[k][0]-Math.min(...pts.map(p=>p[k])))<eps);
  assert.ok(Math.abs(m.bounds[k][1]-Math.max(...pts.map(p=>p[k])))<eps)
 }
 assert.ok(m.faces.every(f=>!f.sideCap),'temporary section closures were removed');
 for(const f of m.faces)for(const p of f.p)assert.ok(Math.abs(dot(sub(p,f.p[0]),f.n))<eps);
 for(const e of m.edges)if(e.a[1]>eps||e.b[1]>eps)assert.equal(Object.keys(e.faceDirections).length,2);
 return m
}
test('overlapping identical domes seat a symmetric continuous shell on transverse sections',()=>{
 for(const depth of [.3,1.5,4,5.75]){
  const m=check(config({depth}));assert.equal(m.joints[0].kind,'overlap');assert.ok(depth===5.75?m.joints[0].mergedShell:m.joints[0].sideBlend);
  const mid=(m.parts[0].x+m.parts[1].x)*.5,edges=m.joints[0].mergedShell?m.edges:m.edges.filter(e=>e.seam),near=(a,b)=>dist(a,b)<eps;
  // Reflection about the vertical bisecting plane preserves the complete joint rail set.
  for(const e of edges){const reflect=p=>[2*mid-p[0],p[1],p[2]],a=reflect(e.a),b=reflect(e.b);
   assert.ok(edges.some(f=>near(a,f.a)&&near(b,f.b)||near(a,f.b)&&near(b,f.a)))
  }
  assert.ok(m.faces.some(f=>f.kind==='hex'&&!f.trimmed));
  if(depth===.3||depth===1.5||depth===4){
   const count=k=>new Set(m.faces.filter(f=>f.kind===k).map(f=>f.faceKey)).size;
   const minimum=depth===.3?28:depth===1.5?22:14;
   assert.ok(count('hex')+count('pent')>=minimum);
   assert.ok(count('cut')<=(depth===.3?8:depth===1.5?6:0));
   if(depth===4){
    assert.equal(m.joints[0].sideBlend.kind,'module-band');
    const area=p=>p.slice(1,-1).reduce((s,a,i)=>s+mag(cross(sub(a,p[0]),sub(p[i+2],p[0])))/2,0);
    const cap=Math.max(...m.parts[0].local.faces.filter(f=>f.kind==='hex').map(f=>area(f.p)));
    const extra=m.faces.filter(f=>f.kind==='transition');assert.equal(extra.length,17);
    const corners=f=>f.p.filter((v,i,p)=>{const a=sub(v,p[(i+p.length-1)%p.length]),b=sub(p[(i+1)%p.length],v);
     return mag(cross(a,b))>eps*mag(a)*mag(b)}).length;
    assert.ok(extra.every(f=>corners(f)>=4&&corners(f)<=6&&area(f.p)<=cap+eps));
    assert.deepEqual([4,5,6].map(k=>extra.filter(f=>corners(f)===k).length),[13,2,2]);
    const copies=m.faces.filter(f=>f.reusedFrom);
    assert.ok(copies.length>=1);
    for(const f of copies){
     const [id,,i]=f.reusedFrom.split('/'),source=m.parts.find(part=>part.id===+id).local.faces[+i];
     assert.equal(f.kind,source.kind);assert.equal(f.p.length,source.p.length);
     for(const [j,p] of f.p.entries())for(const [k,q] of f.p.entries())
      assert.ok(Math.abs(dist(p,q)-dist(source.p[j],source.p[k]))<eps)
    }
   }
  }
  assert.equal(analyzeDrainage(m).counts.problemFaces,0);
  const v=m.rails.validation;assert.deepEqual([v.invalid,v.clashes,v.noContact,v.unsupportedEnds],[0,0,0,0])
 }
});
test('independent section stations seat unequal rotated domes with offset',()=>{
 const m=check(config({depth:3.8,offset:.4,bearing:20,w:4.6,l:5.2,h:2.7})),v=m.rails.validation;
 assert.ok(m.joints[0].sideBlend);assert.equal(analyzeDrainage(m).counts.basins,0);
 assert.deepEqual([v.invalid,v.clashes,v.noContact,v.unsupportedEnds],[0,0,0,0])
});
test('a nested dome, coincident copies and manual panel choice skip the side blend',()=>{
 let m=check(config({depth:6}));assert.equal(m.joints[0].sideBlend,undefined);
 m=check(config({w:1.2,l:1.2,h:.7,depth:3.6}));assert.equal(m.joints[0].kind,'contained');assert.equal(m.joints[0].sideBlend,undefined);
 m=buildFrame(config({depth:1.5,childFace:5}));assert.equal(m.joints[0].sideBlend,undefined)
});
test('a three-dome chain leaves no suspended portal or exposed temporary cap',()=>{
 const c=config({depth:1.5},3);c.nodes[2].depth=1.5;
 const m=check(c);assert.equal(m.joints.length,2);assert.ok(m.joints.every(j=>j.kind==='overlap'));
 assert.ok(m.joints.some(j=>j.sideBlend));
});
