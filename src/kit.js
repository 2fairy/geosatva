// Fixed demo templates in mm. Each new bay is a translated copy of the same stock contours.
import {build,defaults,frame,mean,dist,sub,dot} from './geometry.js';
export const kitDefaults={count:1,scale:100,breadth:95,thick:45,linkStock:false,cut:0,widthM:null,heightM:null};
const HALF=1400,EPS=1e-6,key=p=>p.map(x=>Math.round(x/EPS)).join('/');
export function clipZ(poly,z,sign){
 const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ina=(a[2]-z)*sign>=0,inb=(b[2]-z)*sign>=0;
 if(ina)out.push(a);if(ina!==inb){const t=(z-a[2])/(b[2]-a[2]);out.push(a.map((x,j)=>j===2?z:x+t*(b[j]-x)))}}
 return out.filter((p,i)=>dist(p,out[(i+1)%out.length])>EPS);
}
let lastCut=null,library;
function templates(cut){
 if(lastCut===cut)return library;
 // The base dome is dimensioned once. Moving the experimental ground plane changes bottom templates only.
 const base=build(defaults);
 const ground=cut*10; // centimetres above the initial floor at 100%
 // Clip against ground in world coordinates without re-stretching the frame.
 const atGround=f=>f.p.map(([x,y,z])=>[x,z,y]);
 if(ground<0)throw RangeError('Отсечение ниже исходного не поддерживается.');
 const lib=[];
 for(const f of base.panels){
 const p=ground===0?f.p:clipZ(atGround(f),ground,1).map(([x,z,y])=>[x,y-ground,z]);
 if(p.length<3)continue;
 const pcs=[clipZ(p,-HALF,-1),clipZ(clipZ(p,-HALF,1),HALF,-1),clipZ(p,HALF,1)];
 pcs.forEach((v,zone)=>{if(v.length>2)lib.push({p:v,zone,source:f.id,origin:f.origin,clipped:p.some(q=>Math.abs(q[1])<EPS)})});
 }
 lastCut=cut;library=lib;return lib;
}
export function assemble(s){
 if(!Number.isInteger(s.count)||s.count<1||s.count>5||!Number.isFinite(s.scale)||s.scale<75||s.scale>150)throw RangeError('Сборка вне диапазона');
 const k=s.scale/100,stock={breadth:s.breadth*(s.linkStock?k:1),thick:s.thick*(s.linkStock?k:1)};
 const panels=[],boards=[],edges=new Map(),groundEdges=[],extra=(s.count-1)*HALF;
 const lib=templates(s.cut),pts0=lib.flatMap(t=>t.p),span0=i=>Math.max(...pts0.map(p=>p[i]))-Math.min(...pts0.map(p=>p[i]));
 for(const v of [s.widthM,s.heightM])if(v!=null&&(!Number.isFinite(v)||v<=0))throw RangeError('Размер должен быть положительным');
 const sx=s.widthM==null?k:s.widthM*1000/span0(0),sy=s.heightM==null?k:s.heightM*1000/span0(1);
 for(const t of lib){
 for(let i=0;i<(t.zone===1?s.count:1);i++){
 const dz=t.zone===0?-extra:t.zone===2?extra:i*HALF*2-extra;
 const p=t.p.map(([x,y,z])=>[x*sx,y*sy,(z+dz)*k]),f=frame(p,stock.breadth,stock.thick);
 const zone=t.zone===1?'С'+(i+1):t.zone===0?'Л':'П';f.id=zone+'-'+t.source;f.course=t.zone===1?i+1:0;f.origin=t.origin;f.clipped=t.clipped;f.center=mean(p);panels.push(f);
 f.boards.forEach((b,j)=>{const a=p[j],v=p[(j+1)%p.length],ends=[key(a),key(v)].sort().join('|');b.id=f.id+'·'+String(j+1).padStart(2,'0');b.index=j;b.face=f;b.center=mean(b.verts);b.ground=Math.abs(a[1])<EPS&&Math.abs(v[1])<EPS;
 if(b.ground)groundEdges.push([a,v]);if(!edges.has(ends))edges.set(ends,[]);edges.get(ends).push(b);if(f.valid)boards.push(b)});
 }}
 let loose=0,gap=0,reentrant=0;for(const bs of edges.values()){
 if(bs.length===2){const [a,b]=bs;a.peer=b;b.peer=a;gap=Math.max(gap,dist(a.verts[0],b.verts[1]),dist(a.verts[1],b.verts[0]));
 a.reentrant=b.reentrant=dot(sub(b.face.center,a.verts[0]),a.face.n)>EPS;if(a.reentrant)reentrant++;
 }else if(bs.length!==1||!bs[0].ground)loose++;
 }
 // Traverse the actual perimeter; a repeated bulging section need not have a convex footprint.
 const next=new Map(groundEdges.map(([a,b])=>[key(a),b])),floor=[];let p=groundEdges[0]?.[0];while(p&&next.has(key(p))){floor.push(p);const id=key(p);p=next.get(id);next.delete(id)}if(next.size||!p||key(p)!==key(floor[0]))loose++;
 const area=Math.abs(floor.reduce((v,p,i)=>{const q=floor[(i+1)%floor.length];return v+p[0]*q[2]-p[2]*q[0]},0))/2e6;
 const pts=panels.flatMap(f=>f.p),span=i=>(Math.max(...pts.map(p=>p[i]))-Math.min(...pts.map(p=>p[i])))/1000;
 return {dim:{w:span(0),h:span(1),l:span(2)},stock,panels,boards,floor,area,loose,reentrant,flat:Math.max(...panels.map(f=>f.flat)),gap:Math.max(gap,...panels.map(f=>f.gap)),invalid:panels.filter(f=>!f.valid).length};
}
