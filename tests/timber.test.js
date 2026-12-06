import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign,designs} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {autoTower} from '../src/rebuild.js';
import {cross,sub,unit,dot,mag} from '../src/geometry.js';
import {frameStudy} from '../src/frame-study.js';
import {boardEdge,solidMeasure,timberStudy,woodDensity} from '../src/timber.js';
const near=(x,y,tol=1e-7)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y);
test('translated triangular prism with a sloped cut has the expected volume and centroid',()=>{
 const a=[[3,4,1],[5,4,1],[3,5,1]],b=a.map(([x,y])=>[x,y,4]);
 const q=solidMeasure([a,b,...a.map((p,i)=>[p,a[(i+1)%3],b[(i+1)%3],b[i]])]);
 near(q.volume,3);[3+2/3,4+1/3,2.5].forEach((x,i)=>near(q.center[i],x));
 near(woodDensity({species:'pine',from:12}),550);
 near(woodDensity({density:500,from:20,kw:0,kt:0,kl:0}),500*120/112);
});
test('edge angles follow the face, not the tilt of the end normal',()=>{
 const edge=boardEdge([[[0,0,0],[2,0,0],[1,1,0],[0,1,0]]],[1,0,0]);
 near(edge.a,90);near(edge.b,45);near(edge.length,2);
});
test('finished volumes, end planes and profile angles agree with all gallery solids',()=>{
 for(const [id] of designs){
  const m=buildFrame(autoTower(makeDesign(id))),s=timberStudy(m,{species:'pine'});
  assert.equal(s.missing,0);near(s.mass,s.volume*550);
  near(frameStudy(m).mass,s.volume*500);
  let signedVolume=0;
  for(const r of m.rails.rails){
   for(const face of r.solid.pieces.flat())for(let j=2;j<face.length;j++)
    signedVolume+=dot(face[0],cross(face[j-1],face[j]))/6;
   const {u,side,n}=r.frame;
   const measured=s.rails[r.index];
   assert.ok(measured.volume>0&&measured.volume<=r.width*r.depth*r.stockLength/1e9+1e-9);
   if(r.section.length===5){
    const [x,y]=r.section[2];near(Math.atan2(Math.abs(y),Math.abs(x))*180/Math.PI,r.bevel);
   }
   for(const [sign,caps] of [[-1,r.solid.endAPlanes],[1,r.solid.endBPlanes]])for(const cap of caps){
    const rad=Math.PI/180,a=cap.miter*rad,b=cap.tilt*rad;
    const reconstructed=u.map((v,i)=>sign*v*Math.cos(a)*Math.cos(b)+side[i]*Math.sin(a)*Math.cos(b)+n[i]*Math.sin(b));
    for(const poly of cap.polygons){
     const normals=poly.slice(2).map(p=>cross(sub(poly[1],poly[0]),sub(p,poly[0])));
     const normal=unit(normals.sort((a,b)=>mag(b)-mag(a))[0]);
     near(Math.abs(dot(normal,reconstructed)),1);
     near(Math.abs(dot(normal,u)),Math.cos(cap.cut*rad));
    }
   }
  }
  near(signedVolume*550,s.mass-s.postMass);
 }
});
