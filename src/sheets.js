// Planar panel outlines for the report. The member list uses exactly the edges drawn in 3D.
import {sub,dot,cross,unit,dist,mean} from './geometry.js';
const key=p=>p.map(x=>Math.round(x*1e6)).join('/');
function singleLoop(edges,n){
 const graph=new Map();for(const e of edges)for(const [a,b] of [[e.a,e.b],[e.b,e.a]]){const k=key(a);if(!graph.has(k))graph.set(k,[]);graph.get(k).push(b)}
 if(!edges.length||[...graph.values()].some(list=>list.length!==2))return;
 const pts=[edges[0].a];let prev=null,next=edges[0].a;
 do{const k=key(next),choices=graph.get(k);next=choices.find(p=>key(p)!==prev);prev=k;if(!next||pts.length>edges.length)return;if(key(next)!==key(pts[0]))pts.push(next)}while(key(next)!==key(pts[0]));
 if(pts.length!==edges.length)return;
 const sum=pts.reduce((a,p,i)=>a+dot(cross(sub(p,pts[0]),sub(pts[(i+1)%pts.length],pts[0])),n),0);
 if(sum<0)pts.reverse();return pts
}
export function catalogue(m){
 const items=new Map();for(const f of m.faces){if(f.bottom)continue;let p=items.get(f.faceKey);if(!p){p={owner:f.id,kind:f.kind,n:f.n,fragments:[],edges:[]};items.set(f.faceKey,p)}p.fragments.push(f.p)}
 for(const e of m.edges)for(const id of e.signature.split(','))items.get(id)?.edges.push(e);
 const groups=new Map();
 for(const [id,p] of items){
 const ring=p.fragments.length===1?p.fragments[0]:singleLoop(p.edges,p.n);let sig='unique/'+id;
 if(ring){const tokens=ring.map((v,i)=>{const a=sub(ring[(i+ring.length-1)%ring.length],v),b=sub(ring[(i+1)%ring.length],v);
 return Math.round(dist(v,ring[(i+1)%ring.length])*1e6)+':'+Math.round(Math.atan2(dot(cross(a,b),p.n),dot(a,b))*1e7)});
 const cycle=tokens.map((_,i)=>tokens.slice(i).concat(tokens.slice(0,i)).join('|'));sig=p.kind+'/'+cycle.sort()[0];
 p.edges=ring.map((a,i)=>{const b=ring[(i+1)%ring.length],u=sub(a,ring[(i+ring.length-1)%ring.length]),v=sub(b,a);return {a,b,angle:180-Math.atan2(dot(cross(u,v),p.n),dot(u,v))*180/Math.PI}})
 }
 let g=groups.get(sig);if(!g){g={label:'М'+String(groups.size+1).padStart(2,'0'),sample:p,items:[]};groups.set(sig,g)}p.group=g.label;g.items.push(p)
 }
 return {items:[...items.values()],groups:[...groups.values()]}
}
export function basis(dir){
 const n=unit(dir),r=unit(cross(Math.abs(n[1])>.999?[0,0,-1]:[0,1,0],n)),u=cross(n,r);
 return p=>[dot(p,r),dot(p,u),dot(p,n)]
}
// Orthographic occlusion: clip a segment against the projected convex polygon
// and its supporting plane. All PDF linework is derived from the exported contours.
export function projection(m,dir){
 const to=basis(dir),n=unit(dir);
 const faces=m.faces.filter(f=>dot(f.n,n)>1e-8).map(f=>{const q=f.p.map(to),X=q.map(p=>p[0]),Y=q.map(p=>p[1]);return {...f,q,x0:Math.min(...X),x1:Math.max(...X),y0:Math.min(...Y),y1:Math.max(...Y)}});
 function shadow(a,b,A,B,f){if(Math.max(A[0],B[0])<f.x0-1e-8||Math.min(A[0],B[0])>f.x1+1e-8||Math.max(A[1],B[1])<f.y0-1e-8||Math.min(A[1],B[1])>f.y1+1e-8)return;let lo=0,hi=1;
 const clip=(s,t)=>{if(s<0&&t<0)return false;if(s<0)lo=Math.max(lo,s/(s-t));if(t<0)hi=Math.min(hi,s/(s-t));return lo<=hi};
 if(!clip(-dot(f.n,sub(a,f.p[0]))-1e-7,-dot(f.n,sub(b,f.p[0]))-1e-7))return;
 for(let i=0;i<f.q.length;i++){const p=f.q[i],q=f.q[(i+1)%f.q.length],dx=q[0]-p[0],dy=q[1]-p[1],side=v=>dx*(v[1]-p[1])-dy*(v[0]-p[0]);if(!clip(side(A)+1e-9,side(B)+1e-9))return}
 return [lo,hi]
 }
 const lines=[];for(const e of m.edges){const A=to(e.a),B=to(e.b),blocks=[];
 for(const f of faces){const t=shadow(e.a,e.b,A,B,f);if(t)blocks.push(t)}
 const at=t=>A.map((v,i)=>v+(B[i]-v)*t);let u=0;
 for(const [lo,hi] of blocks.sort((a,b)=>a[0]-b[0])){if(lo>u+1e-7)lines.push([at(u),at(lo)]);u=Math.max(u,hi)}
 if(u<1-1e-7)lines.push([at(u),B])
 }
 const visible=p=>{const P=to(p);return !faces.some(f=>shadow(p,p,P,P,f))};
 return {faces:faces.sort((a,b)=>mean(a.q)[2]-mean(b.q)[2]),lines,to,visible}
}
