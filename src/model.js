// Shared by scene, inspector and PDF. All use the same set of exterior contours.
import {layout,exterior} from './composition.js';
import {buildRails} from './rails.js';
import {buildRailSolids} from './rail-ends.js';
import {otherRailIntersections} from './rail-intersections.js';
import {dot,sub} from './geometry.js';
export function buildFrame(config){
 const m=exterior(layout(config)),study=buildRails(m,config.stock||{}),rails=study.rails;
 const floors=new Map(m.parts.map(p=>[p.id,p.y]));
 for(const r of rails)r.floorY=Math.min(...r.owners.map(id=>floors.get(id)));
 const solids=buildRailSolids(rails);
 rails.forEach((r,i)=>{r.solid=solids[i];r.clashes=[];r.stockLength=null;r.noContact=0;
  if(!r.solid.valid)return;
  const {u,side,n}=r.frame;
  const xs=r.solid.surfaces.flat().map(p=>dot(u,sub(p,r.a)));
  r.stockLength=(Math.max(...xs)-Math.min(...xs))*1000;
  for(const [sign,planes] of [[-1,r.solid.endAPlanes],[1,r.solid.endBPlanes]])for(const pl of planes){
   const x=sign*dot(pl.normal,u),y=dot(pl.normal,side),z=dot(pl.normal,n);
   pl.miter=Math.atan2(y,x)*180/Math.PI;pl.tilt=Math.atan2(z,Math.hypot(x,y))*180/Math.PI;
   if(pl.neighbour!=null&&pl.contactArea<=1e-6)r.noContact++;
  }
 });
 const pairs=otherRailIntersections(rails,solids);
 for(const [i,j] of pairs){rails[i].clashes.push(j);rails[j].clashes.push(i)}
 study.validation={invalid:solids.filter(s=>!s.valid).length,clashes:pairs.length,groundCuts:solids.filter(s=>s.groundCut).length,
 noContact:rails.reduce((s,r)=>s+r.noContact,0),affectedSeams:rails.filter(r=>r.seam&&(!r.fit||!r.solid.valid||r.clashes.length||r.noContact)).length};
 m.rails=study;return m
}
