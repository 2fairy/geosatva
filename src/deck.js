import * as T from 'three';
import {singleLoop} from './panel-outline.js';

// Display geometry only. The frame stays at y=0, with the ground below it.
export const deckGround=-.89;
const pointKey=p=>p.map(n=>Math.round(n*1e6)).join('/');
const next=(ring,i)=>ring[(i+1)%ring.length];
function outlines(edges){
 const byPoint=new Map();
 for(const edge of edges)for(const p of [edge.a,edge.b]){
  const k=pointKey(p);
  if(!byPoint.has(k))byPoint.set(k,[]);
  byPoint.get(k).push(edge);
 }
 const remaining=new Set(edges),loops=[];
 for(const first of remaining){
  const group=new Set([first]);
  for(const edge of group){
   remaining.delete(edge);
   for(const p of [edge.a,edge.b])for(const other of byPoint.get(pointKey(p)))group.add(other);
  }
  const ring=singleLoop([...group],[0,-1,0]);
  if(ring?.length>=3)loops.push(ring.map(([x,,z])=>new T.Vector2(x,z)));
 }
 return loops;
}
function offset(ring,width){
 const normals=ring.map((p,i)=>{
  const d=next(ring,i).clone().sub(p).normalize();
  return new T.Vector2(d.y,-d.x);
 });
 return ring.map((p,i)=>{
  const a=normals[(i+ring.length-1)%ring.length],b=normals[i];
  return p.clone().addScaledVector(a.clone().add(b),width/Math.max(.5,1+a.dot(b)));
 });
}
function contains(ring,p){
 let inside=false;
 ring.forEach((a,i)=>{
  const b=next(ring,i);
  if((a.y>p.y)!==(b.y>p.y)&&p.x<a.x+(b.x-a.x)*(p.y-a.y)/(b.y-a.y))inside=!inside;
 });
 return inside;
}
export function deckPlan(model){
 const edges=(model.edges??[]).filter(e=>Math.max(Math.abs(e.a[1]),Math.abs(e.b[1]))<1e-6);
 const rings=outlines(edges);
 return rings.map(ring=>{
  const centres=model.parts.filter(p=>p.dir!=='top').map(p=>new T.Vector2(p.x,p.z)).filter(p=>contains(ring,p));
  const width=2.5;
  const rim=offset(ring,width);
  const support=offset(ring,width-.22);
  const length=support.map((p,i)=>p.distanceTo(next(support,i)));
  const perimeter=length.reduce((a,b)=>a+b,0);
  const count=Math.min(256,Math.max(8,Math.ceil(perimeter/2.5)));
  const piles=[];
  let edge=0,start=0;
  for(let i=0;i<count;i++){
   const s=perimeter*(i+.5)/count;
   while(edge<support.length-1&&start+length[edge]<s)start+=length[edge++];
   piles.push(support[edge].clone().lerp(next(support,edge),(s-start)/length[edge]));
  }
  return {rim,piles,centres,ring};
 });
}

export function deckMaterials(wood){
 const canvas=document.createElement('canvas');
 canvas.width=1024;canvas.height=1024;
 const ctx=canvas.getContext('2d');
 for(let i=0;i<8;i++){
  const x=i*317%1024,y=i*128;
  for(const dx of [x-1024,x])ctx.drawImage(wood.image,dx,y,1024,128);
  ctx.fillStyle='rgba(60,30,12,'+(.05*(i*5%4))+')';ctx.fillRect(0,y,1024,128);
  ctx.fillStyle='#4a3424';ctx.fillRect(0,y,1024,4);
  ctx.fillStyle='#efc399';ctx.fillRect(0,y+4,1024,1);
 }
 const map=new T.CanvasTexture(canvas);
 map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
 return {
  boards:new T.MeshStandardMaterial({map,color:0xe9c9a4,roughness:.86,side:T.DoubleSide}),
  beam:new T.MeshStandardMaterial({map:wood,color:0xb29070,roughness:.86,side:T.DoubleSide}),
  steel:new T.MeshStandardMaterial({color:0x34383b,metalness:.42,roughness:.6})
 };
}

export function buildDeck(plans,materials){
 const group=new T.Group(),posts=[];
 const batch=()=>({p:[],uv:[]}),boards=batch(),beams=batch();
 const vertex=(b,p,y,u,v)=>{b.p.push(p.x,y,p.y);b.uv.push(u,v)};
 function quad(b,a,c,d,e,top,bottom){
  const w=a.distanceTo(c)/1.6;
  for(const [p,y,u,v] of [[a,top,0,0],[c,top,w,0],[d,bottom,w,1],[a,top,0,0],[d,bottom,w,1],[e,bottom,0,1]])vertex(b,p,y,u,v);
 }
 function belt(outer,inner,top,bottom){
  outer.forEach((a,i)=>{
   const b=next(outer,i),c=next(inner,i),d=inner[i];
   quad(beams,a,b,b,a,top,bottom);quad(beams,d,c,c,d,top,bottom);
   quad(beams,a,b,c,d,top,top);quad(beams,a,b,c,d,bottom,bottom);
  });
 }
 for(const {rim,piles,centres} of plans){
  const top=-.003;
  const centre=centres.length===1?centres[0]:null;
  // Fan-shaped floor sectors on a single dome, continuous boards across a shared deck.
  const fan=centre&&rim.every((p,i)=>next(rim,i).clone().sub(p).cross(centre.clone().sub(p))>0);
  if(fan)rim.forEach((a,i)=>{
   const b=next(rim,i),axis=b.clone().sub(a).normalize();
   for(const p of [a,b,centre]){
    const d=p.clone().sub(centre);
    vertex(boards,p,top,d.dot(axis)/1.7,d.cross(axis)/(8*.166));
   }
  });
  else for(const tri of T.ShapeUtils.triangulateShape(rim,[]))for(const i of tri){
   const p=rim[i];vertex(boards,p,top,p.x/1.7,p.y/(8*.166));
  }
  belt(rim,offset(rim,-.095),top-.001,-.15);
  belt(offset(rim,-.035),offset(rim,-.14),-.155,-.29);
  belt(offset(piles,.065),offset(piles,-.065),-.15,-.31);
  for(const p of piles)posts.push([p,.11,-.31]);
  for(const p of centres)posts.push([p,.375,-.035]);
 }
 function add(geometry,material){
  const mesh=new T.Mesh(geometry,material);
  mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
 }
 for(const [b,material] of [[boards,materials.boards],[beams,materials.beam]]){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
  geo.computeVertexNormals();add(geo,material);
 }
 const steel=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,16),materials.steel,posts.length*2);
 const matrix=new T.Matrix4();
 posts.forEach(([p,r,y],i)=>{
  const h=y-.03-deckGround;
  steel.setMatrixAt(2*i,matrix.makeScale(.061,h,.061).setPosition(p.x,deckGround+h/2,p.y));
  steel.setMatrixAt(2*i+1,matrix.makeScale(r,.03,r).setPosition(p.x,y-.015,p.y));
 });
 steel.castShadow=steel.receiveShadow=true;group.add(steel);
 return group;
}
