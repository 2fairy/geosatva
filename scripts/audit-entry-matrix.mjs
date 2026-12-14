import {skinCrossings} from './skin-crossings.mjs';
import {collection,catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {buildEntry} from '../src/entry-preview.js';
import {deckPlan} from '../src/deck.js';
import {withOpening} from '../src/opening-model.js';
import {frameAudit} from '../src/frame-audit.js';
import {otherRailIntersections} from '../src/rail-intersections.js';
import {cross,sub,unit,dot,mag} from '../src/geometry.js';
import {constructionBase} from '../src/construction-base.js';
import {MeshBasicMaterial,ShapeUtils,Vector2,Vector3} from 'three';
const materials=Object.fromEntries(['steel','glass','trim','beam','boards','floor','skin','lining'].map(k=>[k,new MeshBasicMaterial()]));
function convex(surfaces){
 const pts=surfaces.flat();
 return surfaces.every(([a,b,c])=>{
  const n=cross(sub(b,a),sub(c,a));if(mag(n)<1e-10)return true;
  const ts=pts.map(p=>dot(unit(n),sub(p,a)));
  return Math.min(...ts)>=-1e-6||Math.max(...ts)<=1e-6;
 });
}
for(const system of ['hexa','tria','zome']){
 for(const [id] of collection(system)){
  if(process.env.AUDIT_MODEL && process.env.AUDIT_MODEL!==id)continue;
  const c=catalogDesign(id,system);
  if(process.env.AUDIT_SKIRT_HEIGHT)Object.assign(c,{firstFloor:false,skirtHeight:Number(process.env.AUDIT_SKIRT_HEIGHT),autoSkirt:false});
  if(process.env.AUDIT_FLOOR_HEIGHT)Object.assign(c,{firstFloor:true,skirtHeight:Number(process.env.AUDIT_FLOOR_HEIGHT),autoSkirt:false});
  const model=buildFrame(c);
  for(const vestibule of [false,true]){
   const entry=buildEntry(deckPlan(model),{...c.accessories,entry:'door',...(process.env.AUDIT_LEAF?{leaf:process.env.AUDIT_LEAF}:{}),canopy:true,position:0,vestibule,...(process.env.AUDIT_OPENING?{opening:process.env.AUDIT_OPENING}:{})},materials,model.faces,model);
   if(!entry){console.log(JSON.stringify({system,id,vestibule,unavailable:true}));continue}
   const m=withOpening(model,entry),o=m.opening;
   const structural=frameAudit(m);
   const bodies=[],skipped=[];
   function add(label,surfaces,pieces,fill=false){
    if(!pieces?.length&&!convex(surfaces)){skipped.push(label);return}
    bodies.push({label,fill,valid:true,surfaces,pieces:pieces?.length?pieces:[surfaces]});
   }
   for(const r of m.rails.rails)if(r.solid.valid)add('Рейка '+(r.index+1),r.solid.surfaces,r.solid.pieces);
   for(const q of o.members)add(q.name,q.surfaces,q.pieces);
   for(const q of o.fillings)add(q.name,q.surfaces,q.pieces,true);
   const skins=o.skins.map((tris,i)=>({name:i===o.skins.length-1?'Обшивка козырька':'Откос',tris}));
   for(const p of o.lining.parts)skins.push({name:'Изнутри · '+p.kind,tris:p.triangles.map(t=>
    t.points.map(v=>new Vector3(...v).applyMatrix4(o.lining.matrix).toArray()))});
   const skin=skinCrossings(skins,bodies);
   const facade=m.faces.filter(f=>!f.bottom).flatMap(f=>f.p.slice(2).map((p,i)=>[f.p[0],f.p[i+1],p]));
   const facadeFillings=skinCrossings([{name:'Фасад',tris:facade}],bodies.filter(q=>q.fill));
   const foundation=constructionBase(m,c.accessories);
   for(const part of foundation.parts){
    let pieces=part.pieces??[part.surfaces];
    if(!part.pieces&&!convex(part.surfaces)){
     pieces=ShapeUtils.triangulateShape(part.p.map(([x,,z])=>new Vector2(x,z)),[]).map(ids=>{
      const top=ids.map(i=>part.p[i]),bottom=top.map(([x,,z])=>[x,part.bottom,z]);
      return [top,bottom,...top.map((p,i)=>[p,top[(i+1)%3],bottom[(i+1)%3],bottom[i]])];
     });
    }
    bodies.push({label:part.id,kind:part.kind,base:true,valid:true,surfaces:part.surfaces,pieces});
   }
   const pairs=otherRailIntersections([],bodies);
   const baseHits=pairs.filter(([a,b])=>bodies[a].base||bodies[b].base).map(pair=>pair.map(i=>bodies[i].label));
   const hits=pairs.filter(([a,b])=>bodies[a].fill||bodies[b].fill).map(pair=>pair.map(i=>bodies[i].label));
   console.log(JSON.stringify({system,id,vestibule,firstFloor:!!model.firstFloor,bodies:bodies.length,structural:structural.rows.filter(r=>r.issues.length).map(r=>[r.name,r.issues]),fillings:hits,skin,facadeFillings,base:baseHits,skipped}));
  }
 }
}
