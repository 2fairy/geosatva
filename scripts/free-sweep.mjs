// node scripts/free-sweep.mjs --out docs/free-experiments.csv
import {writeFileSync} from 'node:fs';
import {exterior,layout} from '../src/composition.js';
import {trialCases,trialConfig,trialId} from '../src/joint-trials.js';
import {defaultBearing} from '../src/docking.js';
import {buildFrame} from '../src/model.js';
import {cross,dist,dot,mul,sub,unit} from '../src/geometry.js';

const eps=1e-7;
const flag=name=>process.argv[process.argv.indexOf(name)+1];
const geometryOnly=process.argv.includes('--geometry-only');
const option=name=>process.argv.includes(name)?flag(name):undefined;
const round=(v,d=8)=>Number.isFinite(v)?+v.toFixed(d):'';
const xyz=p=>[p.x,p.y,p.z];

const pointKey=p=>p.map(x=>Math.round(x/eps)).join('/');
// Intersect the spans on each line to count boundary edges through T junctions.
function lineSpans(paths){
 const lines=new Map();
 for(const [a,b] of paths){
  if(dist(a,b)<=eps)continue;
  let u=unit(sub(b,a));
  if(u.find(x=>Math.abs(x)>eps)<0)u=mul(u,-1);
  const o=sub(a,mul(u,dot(a,u))),key=pointKey(u)+'|'+pointKey(o);
  const line=lines.get(key)??{o,u,spans:[]};
  lines.set(key,line);
  const p=dot(line.u,a),q=dot(line.u,b);
  line.spans.push({lo:Math.min(p,q),hi:Math.max(p,q),sign:Math.sign(q-p)});
 }
 return lines.values()
}

function* intervals(line){
 const spans=line.spans,ends=spans.flatMap(s=>[s.lo,s.hi]).sort((a,b)=>a-b);
 let lo=ends[0];
 for(const hi of ends.slice(1)){
  if(hi-lo<=eps)continue;
  const mid=(lo+hi)/2,active=spans.filter(s=>s.lo<mid&&mid<s.hi);
  if(active.length)yield {lo,hi,count:active.length,winding:active.reduce((a,s)=>a+s.sign,0)};
  lo=hi
 }
}

function signedVolume(faces){
 let volume=0;
 for(const {p} of faces)for(let i=1;i<p.length-1;i++)volume+=dot(p[0],cross(p[i],p[i+1]))/6;
 return volume
}

function inspect(m){
 const surfaces=m.faces.flatMap(f=>f.p.map((p,i)=>[p,f.p[(i+1)%f.p.length]]));
 let groundOpen=0,raisedBaseOpen=0,otherOpen=0,nonmanifold=0,capVolume=0;
 const bases=m.parts.map(p=>p.y);
 for(const line of lineSpans(surfaces))for(const span of intervals(line)){
  if(span.count>2)nonmanifold++;
  if(!span.winding)continue;
  const {o,u}=line,{lo,hi,winding}=span;
  const a=o.map((x,i)=>x+u[i]*lo),b=o.map((x,i)=>x+u[i]*hi);
  const base=bases.find(y=>Math.abs(y-a[1])<=eps&&Math.abs(y-b[1])<=eps);
  if(base==null){otherOpen++;continue}
  if(Math.abs(base)<eps)groundOpen++;else raisedBaseOpen++;
  // The missing horizontal cap has the opposite orientation from the side.
  capVolume+=winding*dot([0,base,0],cross(b,a))/6
 }
 const duplicates=[...lineSpans(m.edges.map(r=>[r.a,r.b]))]
  .reduce((n,line)=>n+[...intervals(line)].filter(s=>s.count>1).length,0);
 const invalidAxes=m.edges.filter(r=>!r.a.concat(r.b).every(Number.isFinite)||dist(r.a,r.b)<=eps).length;
 const volumes=m.parts.map(p=>signedVolume(p.local.faces));
 return {groundOpen,raisedBaseOpen,otherOpen,nonmanifold,duplicates,invalidAxes,
  volumeError:round(Math.abs(signedVolume(m.faces)+capVolume-m.volume),10),
  sourceVolume:round(volumes.reduce((a,b)=>a+b,0)),
  rootVolumeError:round(Math.abs(m.volume-volumes[0]),10)}
}

function evaluate(trial){
 const c=trialConfig(trial),m=geometryOnly?exterior(layout(c)):buildFrame(c);
 if(!m.freePlacement)throw Error('Свободное размещение не применилось');
 const links=m.parts.filter(p=>p.link),byKind=kind=>m.joints.filter(j=>j.kind===kind).length;
 if(links.length!==c.nodes.length-1)throw Error('Не все купола получили свободное соединение');
 const base=layout({...c,nodes:c.nodes.map(n=>({...n,depth:0,offset:0}))});
 let errorDepth=0,errorOffset=0,errorOrthogonal=0,errorNominal=0,travelError=0,maxTravel=0;
 for(const p of links){
  const n=c.nodes.find(n=>n.id===p.id),parent=m.parts.find(parent=>parent.id===p.parent);
  const zero=base.find(z=>z.id===p.id),zeroParent=base.find(z=>z.id===p.parent);
  const nominalFromParent=sub(xyz(zero),xyz(zeroParent));
  const d=sub(sub(xyz(p),xyz(parent)),nominalFromParent);
  const theta=(n.bearing??defaultBearing[n.dir]??0)*Math.PI/180;
  const direction=[Math.cos(theta),0,Math.sin(theta)],top=n.dir==='top';
  const normal=top?[0,1,0]:direction,tangent=top?direction:[-direction[2],0,direction[0]];
  const applied=top?Math.min(n.depth,parent.y+nominalFromParent[1]):n.depth;
  const length=Math.hypot(...d);
  errorDepth=Math.max(errorDepth,Math.abs(applied+dot(d,normal)));
  errorOffset=Math.max(errorOffset,Math.abs(n.offset-dot(d,tangent)));
  errorOrthogonal=Math.max(errorOrthogonal,Math.abs(dot(d,cross(normal,tangent))));
  errorNominal=Math.max(errorNominal,dist(sub(p.link.nominal,xyz(parent)),nominalFromParent));
  travelError=Math.max(travelError,Math.abs(length-Math.hypot(applied,n.offset)));
  maxTravel=Math.max(maxTravel,length)
 }
 const faces=m.faces,stock=faces.filter(f=>['hex','pent','half'].includes(f.kind));
 const cuts=faces.filter(f=>f.kind==='cut'),transitions=faces.filter(f=>f.kind==='transition');
 const maxPlanarity=Math.max(0,...faces.flatMap(f=>f.p.map(p=>Math.abs(dot(f.n,sub(p,f.p[0]))))));
 const v=m.rails?.validation;
 return {firstDepth:round(c.nodes[1].depth),firstOffset:round(c.nodes[1].offset),
  links:links.length,bridges:byKind('bridge'),overlaps:byKind('overlap'),touches:byKind('touch'),
  contained:byKind('contained'),openLinks:byKind('open'),
  manualLinks:links.filter(p=>p.link.manual).length,
  floorLimited:links.filter(p=>p.link.floorLimited).length,
  stock:stock.length,cut:cuts.length,cutModules:new Set(cuts.map(f=>f.faceKey)).size,transition:transitions.length,
  transitionPanels:new Set(transitions.map(f=>f.faceKey)).size,
  beltPanels:new Set(transitions.filter(f=>f.faceKey.includes('/belt-')).map(f=>f.faceKey)).size,
  badStock:stock.filter(f=>f.p.length!==(f.kind==='hex'?6:5)).length,
  nonfinite:faces.filter(f=>!f.n.concat(...f.p).every(Number.isFinite)).length,
  maxPlanarity,maxTravel:round(maxTravel),errorDepth,errorOffset,errorOrthogonal,errorNominal,travelError,
  ...inspect(m),volume:round(m.volume),footprint:round(m.footprint),
  rails:m.edges.length,invalidRails:v?.invalid,clashes:v?.clashes,noContactFaces:v?.noContact,
  unsupportedEnds:v?.unsupportedEnds,affectedSeams:v?.affectedSeams}
}

const rows=[];
for(const trial of trialCases()){
 const {family,type,count,depth,offset,bearing,size}=trial;
 if(option('--family')&&family!==option('--family'))continue;
 if(option('--limit')&&rows.length>=Number(option('--limit')))break;
 const id=trialId(trial),editor='https://2fairy.github.io/geosatva/?trial='+encodeURIComponent(id)+'#jointSettings';
 const row={id,editor,family,type,count,depth,offset,bearing,size};
 try{Object.assign(row,evaluate(trial))}catch(e){row.error=String(e)}
 rows.push(row)
}
const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))],quote=x=>'"'+String(x??'').replaceAll('"','""')+'"';
const csv=[keys.join(','),...rows.map(r=>keys.map(k=>quote(r[k])).join(','))].join('\n')+'\n';
if(option('--out'))writeFileSync(option('--out'),csv);else process.stdout.write(csv);
for(const key of ['error','badStock','nonfinite','otherOpen','nonmanifold','duplicates','invalidAxes',
 'openLinks','invalidRails','clashes','unsupportedEnds'])
 console.error(key,rows.filter(r=>r[key]).length+'/'+rows.length);
if(rows.some(r=>r.error||r.badStock||r.nonfinite||r.otherOpen||r.nonmanifold||r.duplicates||r.invalidAxes
 ||r.links!==r.bridges+r.overlaps+r.touches+r.contained+r.openLinks
 ||r.volume<=0||r.volumeError>eps||r.maxPlanarity>eps||r.errorDepth>eps||r.errorOffset>eps||r.errorOrthogonal>eps
 ||r.errorNominal>eps||r.travelError>eps
 ||(r.family==='nested'&&(r.contained!==1||r.rootVolumeError>eps))))process.exitCode=1;
