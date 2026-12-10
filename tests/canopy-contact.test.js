import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {frameAudit} from '../src/frame-audit.js';
import {collection,catalogDesign} from '../src/house-catalog.js';
import {designs,makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {buildEntry} from '../src/entry-preview.js';
import {deckPlan} from '../src/deck.js';
import {withOpening} from '../src/opening-model.js';

// Independent projected polygon intersection. Check the edges as well as
// the corners, since a spar can bridge a fold with both ends outside.
function penetration(polys,wall){
 let worst=0;
 for(const poly of polys)for(const {p,n} of wall){
  if(['x','y'].some(k=>Math.min(...poly.map(v=>v[k]))>Math.max(...p.map(v=>v[k]))||
    Math.max(...poly.map(v=>v[k]))<Math.min(...p.map(v=>v[k]))))continue;
  let q=poly;
  for(const [i,a] of p.entries()){
   const b=p[(i+1)%3],f=v=>(b.x-a.x)*(v.y-a.y)-(b.y-a.y)*(v.x-a.x);
   q=q.flatMap((v,k)=>{
    const w=q[(k+1)%q.length],x=f(v),y=f(w);
    return [...(x>=-1e-9?[v]:[]),...(x*y<0?[v.clone().lerp(w,x/(x-y))]:[])];
   });
   if(!q.length)break;
  }
  for(const v of q)worst=Math.max(worst,n.dot(p[0].clone().sub(v)));
 }
 return worst*1000;
}
const variants=[
 ...['hexa','tria','zome'].flatMap(sys=>collection(sys).flatMap(([id])=>[false,true].map(porch=>[id,sys,0,true,porch]))),
 ...designs.map(([id])=>[id,'hexa']),
 ...['tria','zome'].flatMap(sys=>['family68','satva'].map(id=>[id,sys])),
 ...['hexa','tria','zome'].flatMap(sys=>[13,25].map(pos=>['satva',sys,pos]))
];
for(const [id,sys,pos=0,production=false,porch=false] of variants)test((production?'catalog '+(porch?'porch ':''):'')+id+' '+sys+' '+pos+' canopy stays outside the cut shell',()=>{
 const c=(production?catalogDesign:makeDesign)(id,sys),m=buildFrame(pos?{...c,skirtHeight:.7}:c);
 const options={entry:'door',...c.accessories,canopy:true,position:pos,vestibule:porch,
  ...(pos?{canopyWidth:2.1,canopyRun:1.15,vestibule:pos===25}:{})};
 const e=buildEntry(deckPlan(m),options,{},m.faces,m);
 assert.ok(e?.userData.roof);
 const r=withOpening(m,e),o=r.opening,local=q=>new Vector3(...o.cut.local(q));
 const wall=r.faces.flatMap(f=>f.p.slice(2).map((v,i)=>{
  const p=[f.p[0],f.p[i+1],v].map(local);
  return {p,n:p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize()};
 })).filter(({n,p})=>n.z>1e-5&&p.some(v=>v.z>-3)&&p.some(v=>v.y>1.3));
 const check=polys=>penetration(polys.map(p=>p.map(local)),wall);
 assert.ok(check(o.skins.at(-1))<.01,'roof penetrates by '+check(o.skins.at(-1))+' mm');
 // The opening is absent from the wall mesh. Check the soffit against
 // the full clear width, including crossings between triangle vertices.
 if(!e.userData.reference){
  const half=o.dimensions.assemblyWidth/2;
  for(const tri of o.skins.at(-1)){
   const points=tri.map(local);
   for(const [i,a] of points.entries()){
    const b=points[(i+1)%3];
    if(Math.abs(a.x)<=half)assert.ok(a.y>=o.cut.top-1e-6,'soffit inside opening');
    for(const x of [-half,half])if((a.x-x)*(b.x-x)<0){
     const y=a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x);
     assert.ok(y>=o.cut.top-1e-6,'wing crosses jamb at '+y);
    }
   }
  }
 }
 const roof=e.userData.shellMeshes.at(-1);
 for(const seam of roof.children){
  seam.updateMatrix();
  const {index,attributes:{position}}=seam.geometry;
  const tris=[];
  for(let i=0;i<(index?.count??position.count);i+=3)tris.push([0,1,2].map(j=>
   new Vector3().fromBufferAttribute(position,index?index.getX(i+j):i+j).applyMatrix4(seam.matrix)));
  assert.ok(penetration(tris,wall)<.01,'seam enters shell');
 }
 const members=o.members.filter(q=>q.name.startsWith('Козыр'));
 assert.ok(members.length>5);
 const rows=frameAudit(r).rows.filter(q=>q.name.startsWith('Козыр'));
 assert.ok(rows.some(q=>q.contacts.some(i=>!rows.some(v=>v.index===i))),'no frame contact');
 assert.deepEqual(rows.flatMap(q=>q.issues),[]);
 for(const q of members){
  assert.ok(q.volume>0);
  const d=check(q.surfaces);
  assert.ok(d<.01,q.name+' enters wall by '+d+' mm');
 }
});
