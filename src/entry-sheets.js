import {cross,dist,dot,mag,sub,unit} from './geometry.js';
import {singleLoop} from './panel-outline.js';

const eps=1e-7;
const normal=([a,b,c])=>unit(cross(sub(b,a),sub(c,a)));
const edgesOf=ring=>ring.map((a,i)=>{
 const b=ring[(i+1)%ring.length];
 return {a,b,length:dist(a,b)};
});

export function sheet(kind,ring){
 const triangles=[];
 let area=0;
 for(let i=2;i<ring.length;i++){
  const points=[ring[0],ring[i-1],ring[i]];
  area+=mag(cross(sub(points[1],points[0]),sub(points[2],points[0])))/2;
  triangles.push({points});
 }
 return {kind,edges:edgesOf(ring),triangles,area};
}

// Split a twisted return at its actual fold. A flat quad stays one blank.
export function flatRings(ring){
 if(ring.length===3||Math.abs(dot(normal(ring),sub(ring[3],ring[0])))<eps)return [ring];
 return [ring.slice(0,3),[ring[0],ring[2],ring[3]]];
}

// The two halves of a clipped sheet can have different stations on the
// same diagonal. Split at every station before cancelling shared segments.
export function fittedSheets(panel){
 const vertices=[];
 function id(p){
  const found=vertices.findIndex(q=>dist(p,q)<eps);
  if(found>=0)return found;
  return vertices.push(p)-1;
 }
 const faces=panel.triangles.map(t=>t.points.map(id));
 const segments=new Map(),parent=faces.map((_,i)=>i);
 const root=i=>parent[i]===i?i:(parent[i]=root(parent[i]));
 for(const [i,face] of faces.entries())for(let j=0;j<3;j++){
  const a=vertices[face[j]],b=vertices[face[(j+1)%3]],d=sub(b,a),length=mag(d);
  if(length<eps)continue;
  const axis=unit(d),stations=[];
  vertices.forEach((v,k)=>{
   const q=sub(v,a),t=dot(q,axis);
   if(t>=-eps&&t<=length+eps&&mag(cross(q,axis))<eps)stations.push({t,k});
  });
  stations.sort((x,y)=>x.t-y.t);
  for(let k=1;k<stations.length;k++){
   const u=stations[k-1].k,v=stations[k].k,key=u<v?u+'/'+v:v+'/'+u;
   if(segments.has(key)){
    parent[root(i)]=root(segments.get(key).i);
    segments.delete(key);
   }else segments.set(key,{a:vertices[u],b:vertices[v],i});
  }
 }
 const groups=new Map();
 panel.triangles.forEach((t,i)=>{
  const k=root(i);
  if(!groups.has(k))groups.set(k,[]);
  groups.get(k).push(t);
 });
 const pieces=[];
 for(const [k,triangles] of groups){
  const boundary=[...segments.values()].filter(e=>root(e.i)===k);
  const ring=singleLoop(boundary,normal(triangles[0].points));
  // Retain a complex cut as separate facets if no simple loop exists.
  if(!ring){for(const t of triangles)pieces.push(sheet(panel.kind,t.points));continue}
  for(let i=ring.length-1;i>=0&&ring.length>3;i--){
   const a=ring.at(i-1),b=ring[i],c=ring[(i+1)%ring.length];
   if(mag(cross(sub(b,a),sub(c,a)))<eps*dist(a,c))ring.splice(i,1);
  }
  // Preserve the measured area for one continuous part. Re-summing
  // with another norm can put a full sheet one ulp above its blank.
  const area=groups.size===1&&panel.area!=null?panel.area:triangles.reduce((s,{points:[a,b,c]})=>s+mag(cross(sub(b,a),sub(c,a)))/2,0);
  pieces.push({kind:panel.kind,edges:edgesOf(ring),area,triangles});
 }
 pieces.sort((a,b)=>b.area-a.area);
 return pieces.map((p,i)=>({...p,module:panel.kind,kind:i?p.kind+' · '+(i+1):p.kind}));
}
