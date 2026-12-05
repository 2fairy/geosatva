import {cross,dot,sub,mag} from './geometry.js';
const key=p=>p.map(x=>Math.round(x*1e6)).join('/');
export function singleLoop(edges,n){
 const graph=new Map();for(const e of edges)for(const [a,b] of [[e.a,e.b],[e.b,e.a]]){const k=key(a);if(!graph.has(k))graph.set(k,[]);graph.get(k).push(b)}
 if(!edges.length||[...graph.values()].some(list=>list.length!==2))return;
 const pts=[edges[0].a];let prev=null,next=edges[0].a;
 do{const k=key(next),choices=graph.get(k);next=choices.find(p=>key(p)!==prev);prev=k;if(!next||pts.length>edges.length)return;if(key(next)!==key(pts[0]))pts.push(next)}while(key(next)!==key(pts[0]));
 if(pts.length!==edges.length)return;
 const sum=pts.reduce((a,p,i)=>a+dot(cross(sub(p,pts[0]),sub(pts[(i+1)%pts.length],pts[0])),n),0);
 if(sum<0)pts.reverse();return pts
}

// Count turns in one closed, convex, planar outline. Contacts half-way along
// an edge and Boolean fragments are not extra corners of the physical panel.
export function cornerFamily(ring,n){
 if(!ring||ring.length<5||ring.some(p=>Math.abs(dot(n,sub(p,ring[0])))>1e-6))return 'other';
 let sense=0,corners=0;
 for(let i=0;i<ring.length;i++){
  const p=ring[i],a=sub(p,ring[(i+ring.length-1)%ring.length]),b=sub(ring[(i+1)%ring.length],p);
  const scale=mag(a)*mag(b);if(scale<=1e-14)return 'other';
  const bend=dot(cross(a,b),n)/scale;
  if(Math.abs(bend)<1e-6){if(dot(a,b)<=0)return 'other';continue}
  if(sense&&Math.sign(bend)!==sense)return 'other';
  sense=Math.sign(bend);corners++
 }
 return corners===6?'hex':corners===5?'pent':'other'
}
const counts=()=>({hex:0,pent:0,other:0});
export function transitionInventory(m){
 const byKey=new Map(),byJoint=new Map(),total=counts();
 for(const f of m.faces)if(f.kind==='transition'&&!f.bottom){
  if(!byKey.has(f.faceKey))byKey.set(f.faceKey,{n:f.n,owners:f.owners??[],polys:[],edges:[]});
  byKey.get(f.faceKey).polys.push(f.p)
 }
 for(const e of m.edges)for(const id of e.signature.split(',')){
  const panel=byKey.get(id);if(panel?.polys.length>1)panel.edges.push(e)
 }
 const shapes=new Map();
 for(const [id,p] of byKey){
  const family=cornerFamily(p.polys.length===1?p.polys[0]:singleLoop(p.edges,p.n),p.n);
  shapes.set(id,family);total[family]++;
  if(p.owners.length===2){
   const key=p.owners.slice().sort((a,b)=>a-b).join('/');
   if(!byJoint.has(key))byJoint.set(key,counts());byJoint.get(key)[family]++
  }
 }
 return {shapes,total,byJoint}
}
