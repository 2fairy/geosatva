import {component} from './model-details.js';
import {sub,mul,mean,cross,unit} from './geometry.js';

const inch=.0254,skp=p=>p.map(x=>x/inch);
const data=attributes=>({attributeDictName:'Грань',attributes});
const nominalRadius=.014;

// The tent uses a six-sided Sculta tube. Keep just its end contour and
// join the sides as editable quads, without triangulated display seams.
// A single metre-long component is reused for every member in the file.
function ribProfile(builder){
 const stock=component('floret'),p=stock.attributes.position,ring=new Map();
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=-p.getZ(i);
  if(p.getY(i)>0&&x*x+y*y>.9)ring.set([x,y].join('/'),[x*nominalRadius,y*nominalRadius]);
 }
 stock.dispose();
 const points=[...ring.values()].sort(([x,y],[u,v])=>Math.atan2(y,x)-Math.atan2(v,u));
 const lo=points.map(p=>skp([...p,0])),hi=points.map(p=>skp([...p,1]));
 return builder.addComponentDefinition('Профиль Sculta · 1 м',g=>{
  g.addFace([...lo].reverse());g.addFace(hi);
  lo.forEach((v,i)=>g.addFace([lo.at(i-1),v,hi[i],hi.at(i-1)]));
 },data({source:'Sculta · floret',radiusMM:nominalRadius*1000}));
}

// Coordinates here are metres, already in SketchUp's right-handed Z-up
// frame. Move the visual profile under the fabric without shortening the
// physical member. Original endpoints are kept unshifted on the axes tag.
function placement(a,b,radius,centre,limits){
 const z=sub(b,a),axis=unit(z),scale=radius/nominalRadius;
 const u=unit(cross(Math.abs(axis[2])>.94?[0,1,0]:[0,0,1],axis)),v=cross(axis,u);
 const matrix3x3=[0,1,2].flatMap(i=>[u[i]*scale,v[i]*scale,z[i]]);
 const shift=mul(unit(sub(centre,mean([a,b]))),.022);
 const start=a.map((x,i)=>{
  const clearance=radius*Math.hypot(u[i],v[i]);
  const low=limits[i][0]+clearance-Math.min(x,b[i]);
  const high=limits[i][1]-clearance-Math.max(x,b[i]);
  return x+Math.min(high,Math.max(low,shift[i]));
 });
 return {matrix3x3,translation:skp(start)};
}

export function canopySKP(plan,writer){
 const c=plan.canopy,film=c.cover==='film';
 const world=([x,y,z])=>{const [u,v]=plan.shell.world(x,z);return [u,-v,y]};
 const points=c.panels.concat(c.door).flatMap(f=>f.p.map(world));
 const limits=[0,1,2].map(i=>[Math.min(...points.map(p=>p[i])),Math.max(...points.map(p=>p[i]))]);
 const centre=limits.map(([a,b])=>(a+b)/2),span=Math.max(...limits.map(([a,b])=>b-a));
 const create=writer.createVff??writer.create;
 const b=create(data({type:'tent',cover:c.cover,panelCount:c.panels.length,flapCount:c.door.length,
  barCount:c.bars.length,portalCount:c.bars.filter(r=>r.edge).length,areaM2:c.area,flapAreaM2:c.flap,
  axisLengthMM:c.length*1000,sealLengthMM:c.seal*1000,openingWidthMM:(c.hi-c.lo)*1000,
  openingHeightMM:c.top*1000,geometryStudy:1,profileSource:'Sculta · floret'}));
 if(!writer.createVff)b.setDocumentOptions?.({lengthUnit:2,lengthPrecision:1});
 const cover=b.addMaterial(film?'Плёнка':'Ткань',film?[177,211,211]:[237,224,198],{opacity:film?.32:1});
 const fabric=b.addMaterial('Входной полог',film?[164,204,204]:[221,202,166],{opacity:film?.42:1});
 const alloy=b.addMaterial('Каркас',[70,82,78]),trim=b.addMaterial('Входной кант',[197,103,49]);
 const skin=b.addLayer('Покрытие'),flap=b.addLayer('Входной полог');
 const frame=b.addLayer('Рёбра'),edge=b.addLayer('Проём'),axes=b.addLayer('Оси рёбер',{hidden:true});
 const profile=ribProfile(b);
 // Start on the side of the opening even if the room frame is rotated.
 b.setCamera?.(skp(world([span*.53,centre[2]+span*.58,span*1.72])),skp(centre),{up:[0,0,1],fov:42});
 function surface(parts,material,type,name,layer){
  if(!parts.length)return;
  b.addGroup(g=>{
   for(const [i,{key,p,cut}] of parts.entries()){
    g.addFace(p.map(v=>skp(world(v))),{material,backMaterial:material,autoTriangulate:false,
     ...data({type,faceKey:key,number:i+1,clipped:Number(cut)})});
   }
  },{name,layer,...data({type,count:parts.length})});
 }
 surface(c.panels,cover,'panels','Покрытие тента',skin);
 surface(c.door,fabric,'flap','Входной полог',flap);
 const bars=c.bars.map(({a,b,edge,length},i)=>({a:world(a),b:world(b),portal:!!edge,length,number:i+1}));
 for(const portal of [false,true]){
  const members=bars.filter(r=>r.portal===portal);
  if(!members.length)continue;
  const radius=portal?.019:nominalRadius,type=portal?'portal':'ribs';
  b.addGroup(g=>{
   for(const {a,b,length,number} of members){
    const name=(portal?'Проём ':'Ребро ')+number+' · '+Math.round(length*1000)+' мм';
    g.addInstance(profile,{name,material:portal?trim:alloy,...placement(a,b,radius,centre,limits),
     ...data({type,number,radiusMM:radius*1000,axisLengthMM:length*1000})});
   }
  },{name:portal?'Рёбра проёма':'Рёбра тента',layer:portal?edge:frame,...data({type,count:members.length})});
 }
 b.addGroup(g=>{
  for(const {a,b} of bars)g.addPolyline([skp(a),skp(b)]);
 },{name:'Исходные оси рёбер и проёма',layer:axes,...data({type:'axes',count:bars.length})});
 return b.toBytes();
}
