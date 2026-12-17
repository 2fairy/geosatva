import {terraceLayout} from './terrace-layout.js';
import {relief} from "./terrain.js";
import * as T from './three-runtime.js';
import {singleLoop} from './panel-outline.js';

// Display geometry only. The frame stays at y=0, with the ground below it.
export const deckGround=-.89, deckTop=-.003;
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
export function contains(ring,p){
 let inside=false;
 ring.forEach((a,i)=>{
  const b=next(ring,i);
  if((a.y>p.y)!==(b.y>p.y)&&p.x<a.x+(b.x-a.x)*(p.y-a.y)/(b.y-a.y))inside=!inside;
 });
 return inside;
}
export function deckPlan(model,overhang=2.5){
 const width=Number.isFinite(overhang)?Math.max(0,Math.min(5,overhang)):2.5;
 const edges=(model.edges??[]).filter(e=>Math.max(Math.abs(e.a[1]),Math.abs(e.b[1]))<1e-6);
 const rings=outlines(edges);
 return rings.map(ring=>{
  const centres=model.parts.filter(p=>p.dir!=='top').map(p=>new T.Vector2(p.x,p.z)).filter(p=>contains(ring,p));
  const {rim,strips}=terraceLayout(ring,width);
  const support=terraceLayout(ring,Math.max(width*.5,width-.16)).rim;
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
  return {rim,piles,centres,ring,strips,support,width};
 });
}

export function deckMaterials(wood){
 const canvas=document.createElement('canvas');
 canvas.width=1024;canvas.height=1024;
 const ctx=canvas.getContext('2d');
 for(let i=0;i<8;i++){
  const x=i*317%1024,y=i*128;
  for(const dx of [x-1024,x])ctx.drawImage(wood.image,dx,y,1024,128);
  ctx.fillStyle='rgba(52,50,48,'+(.04*(i*5%4))+')';ctx.fillRect(0,y,1024,128);
  ctx.fillStyle='rgba(40,36,32,.6)';ctx.fillRect((i*401+99)%1024,y,2,128);
  ctx.fillStyle='#4a3424';ctx.fillRect(0,y,1024,4);
  ctx.fillStyle='#efc399';ctx.fillRect(0,y+4,1024,1);
 }
 const map=new T.CanvasTexture(canvas);
 map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
 const flecks=new Uint8Array(64*64*4);
 let seed=217;
 for(let i=0;i<flecks.length;i+=4){
  seed=seed*16807%2147483647;
  const tone=223+Math.round(seed/2147483647*23);
  flecks[i]=tone;flecks[i+1]=tone-2;flecks[i+2]=tone-5;flecks[i+3]=255;
 }
 const floorMap=new T.DataTexture(flecks,64,64);
 floorMap.wrapS=floorMap.wrapT=T.RepeatWrapping;
 floorMap.magFilter=floorMap.minFilter=T.LinearFilter;
 floorMap.colorSpace=T.SRGBColorSpace;
 floorMap.needsUpdate=true;
 return {
  terrace:new T.MeshStandardMaterial({map:wood,color:0xe9c89d,vertexColors:true,roughness:.86}),
  boards:new T.MeshStandardMaterial({map,color:0xb6c1cb,roughness:.86,side:T.DoubleSide}),
  beam:new T.MeshStandardMaterial({map:wood,color:0x8c979e,roughness:.86,side:T.DoubleSide}),
  floor:new T.MeshStandardMaterial({map:floorMap,color:0xb4b3ad,roughness:.94,side:T.DoubleSide}),
  cushion:new T.MeshStandardMaterial({color:0xcac1ae,roughness:.96}),
  steel:new T.MeshStandardMaterial({color:0x34383b,metalness:.42,roughness:.6})
 };
}

export function buildDeck(plans,materials,{heatedFloor=true,construction=false}={}){
 const group=new T.Group(),posts=[];
 const batch=()=>({p:[],uv:[]}),boards=batch(),beams=batch();
 const interior=batch();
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
 for(const {rim,piles,centres,ring} of plans){
  if(construction&&ring[0].distanceTo(rim[0])<1e-6)continue;
  const top=deckTop;
  // Continuous world-space UVs keep joints parallel across a shared terrace.
  const points=construction?rim.concat(ring):rim;
  for(const tri of T.ShapeUtils.triangulateShape(rim,construction?[ring]:[]))for(const i of tri){
   const p=points[i];vertex(boards,p,top,p.x/3.6,p.y/(8*.145));
  }
  belt(rim,offset(rim,-.095),top-.001,-.15);
  belt(offset(rim,-.035),offset(rim,-.14),-.155,-.29);
  belt(offset(piles,.065),offset(piles,-.065),-.15,-.31);
  for(const p of piles)posts.push([p,.11,-.31]);
  if(!construction)for(const p of centres)posts.push([p,.375,-.035]);
 }
 if(heatedFloor&&materials.floor)for(const {ring} of plans){
  const top=deckTop+.009,bottom=deckTop-.075;
  for(const tri of T.ShapeUtils.triangulateShape(ring,[]))for(const i of tri){
   const p=ring[i];vertex(interior,p,top,p.x/1.6,p.y/1.6);
  }
  ring.forEach((a,i)=>{
   const b=next(ring,i);
   for(const [p,y] of [[a,top],[b,top],[b,bottom],[a,top],[b,bottom],[a,bottom]])vertex(interior,p,y,p.x/1.6,p.y/1.6);
  });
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
 if(interior.p.length){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(interior.p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(interior.uv,2));
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,materials.floor);
  mesh.name='interiorFloor';mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
 }
 const steel=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,16),materials.steel,posts.length*2);
 const matrix=new T.Matrix4();
 posts.forEach(([p,r,y],i)=>{
  const foot=deckGround+relief(p.x,p.y)-.06,h=y-.03-foot;
  steel.setMatrixAt(2*i,matrix.makeScale(.061,h,.061).setPosition(p.x,foot+h/2,p.y));
  steel.setMatrixAt(2*i+1,matrix.makeScale(r,.03,r).setPosition(p.x,y-.015,p.y));
 });
 steel.castShadow=steel.receiveShadow=true;group.add(steel);
 return group;
}
