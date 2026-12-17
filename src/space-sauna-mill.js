import * as T from './three-runtime.js';
import {component} from './model-details.js';

// Each bent slat is a series of Sculta stem blanks with common mitre
// planes. Keep the two end caps only at the ends of the run. The same
// vertex order works for a flat bench, a cove or a rising arch.
const colours=new Map();
function rgb(tint){
 if(!colours.has(tint))colours.set(tint,new T.Color(tint));
 return colours.get(tint);
}
const plus=(p,d,k=1)=>p.map((v,i)=>v+d[i]*k);
function mix(a,b,t){return a.map((v,i)=>v+(b[i]-v)*t)}
const vector=(a,b)=>a.map((v,i)=>b[i]-v);
const norm=v=>Math.hypot(...v);
const unit=v=>{const n=norm(v)||1;return v.map(t=>t/n)};
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const up=[0,1,0];
const glazing={color:0xc18a58,roughness:.116,metalness:.072,transparent:true,
 opacity:.222,depthWrite:false,envMapIntensity:1.55};
export function bronzeGlass(){
 const material=new T.MeshStandardMaterial({...glazing,side:T.DoubleSide});
 material.forceSinglePass=true;
 return material;
}

export function mill(name,finish){
 const geometry=component('stem'),p=geometry.attributes.position;
 const pos=[],col=[],grain=finish==='WOOD'?[]:null;
 // Each complete rail includes all its curved segments. Leave visual
 // patches and runs with open ends batched as before.
 const cuts=[];
 function mark(start){
  if(start===(cuts.at(-1)??0)&&pos.length/3>start)cuts.push(pos.length/3);
 }
 const index=Array.from({length:p.count},(_,i)=>(p.getX(i)>0?4:0)+(p.getY(i)>0?2:0)+(p.getZ(i)>0?1:0));
 function triangle(a,b,c,tint,cut){
  const n=cross(vector(a,b),vector(a,c));
  if(norm(n)<1e-10)return;
  if(grain){
   if(cut)for(const st of cut)grain.push(...st);
   else{
    // Vertical staves and the horizontal ceiling have straight grain.
    const [x,y,z]=n.map(Math.abs),horizontal=y>Math.max(x,z);
    for(const v of [a,b,c])grain.push(horizontal?v[2]:x>z?v[2]:v[0],horizontal?v[0]:v[1]);
   }
  }
  pos.push(...a,...b,...c);
  for(let i=0;i<3;i++){
   const {r,g,b:blue}=rgb(Array.isArray(tint)?tint[i]:tint);
   col.push(r,g,blue);
  }
 }
 function blank(a,b,tint,first,last,cut){
  const corners=a.concat(b);
  const wide=norm(vector(a[0],a[2]))>1e-9?a:b;
  const normal=cross(vector(wide[0],wide[2]),vector(wide[0],wide[1]));
  const flip=dot(normal,vector(a[0],b[0]))<0;
  for(let i=0;i<index.length;i+=3){
   const l=index[i],m=index[i+1],n=index[i+2];
   if(!first&&Math.max(l,m,n)<4||!last&&Math.min(l,m,n)>=4)continue;
   const j=flip?n:m,k=flip?m:n;
   triangle(corners[l],corners[j],corners[k],tint,cut&&[cut[l],cut[j],cut[k]]);
  }
 }
 function run(rows,tint,first=true,last=true,along=false){
  // Develop each rail once, including all its mitres. The long axis
  // is arclength along its centre. Unwrap the section at the back edge.
  const centre=r=>mix(r[0],r[3],.5);
  const u=pos.length*.02317%1,start=pos.length/3;
  let v=u*.57;
  function mapping(r){
   const w=norm(vector(r[0],r[1])),h=norm(vector(r[0],r[2]));
   return [[u,v],[u+w,v],[u-h,v],[u+w-h,v]];
  }
  let end=grain&&along&&rows.length?mapping(rows[0]):null;
  for(let i=1;i<rows.length;i++){
   const a=rows[i-1],b=rows[i];
   let cut;
   if(end){
    v+=norm(vector(centre(a),centre(b)));
    const next=mapping(b);
    cut=end.concat(next);end=next;
   }
   blank(a,b,tint,first&&i===1,last&&i===rows.length-1,cut);
  }
  if(first&&last)mark(start);
 }
 function rail(path,w,d,tint,normal=up){
  const rows=path.map((p,i)=>{
   const dir=unit(vector(path[Math.max(0,i-1)],path[Math.min(i+1,path.length-1)]));
   const axis=Math.abs(dot(normal,dir))>.996?[1,0,0]:normal;
   const u=unit(cross(axis,dir)),v=unit(cross(dir,u));
   return [-1,1].flatMap(a=>[-1,1].map(b=>plus(plus(p,v,a*w/2),u,b*d/2)));
  });
  run(rows,tint,true,true,true);
 }
 function board(rows,lo,hi,start,end,tint){
  run(rows.map(({a,b})=>[lo,hi].flatMap(y=>[start,end].map(t=>{
   const [x,z]=mix(a,b,t);return [x,y,z];
  }))),tint,true,true,true);
 }
 function wash(path,fall,tint){
  for(let i=1;i<path.length;i++){
   triangle(path[i-1],path[i],fall[i],[tint,tint,0]);
   triangle(fall[i],fall[i-1],path[i-1],[0,0,tint]);
  }
 }
 function slab(shape,lo,hi,tint){
  const start=pos.length/3,p=shape.map(([x,z])=>new T.Vector2(x,z));
  const v=(i,y)=>[p[i].x,y,p[i].y];
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(p,[])){
   triangle(v(a,hi),v(c,hi),v(b,hi),tint);
   triangle(v(a,lo),v(b,lo),v(c,lo),tint);
  }
  const reverse=T.ShapeUtils.isClockWise(p);
  for(let i=0;i<p.length;i++){
   const j=(i+1)%p.length,[a,b]=reverse?[j,i]:[i,j];
   triangle(v(a,lo),v(a,hi),v(b,lo),tint);triangle(v(b,lo),v(a,hi),v(b,hi),tint);
  }
  mark(start);
 }
 // A panel clipped against the measured dome is still one blank.
 // Keep the cuts separate when batching so Sculta won't weld two boards.
 function fitted(g,tint){
  const pos0=pos.length/3,attr=g.attributes.position;
  const point=i=>[attr.getX(i),attr.getY(i),attr.getZ(i)];
  for(let i=0;i<attr.count;i+=3)triangle(point(i),point(i+1),point(i+2),tint);
  mark(pos0);
 }
 function build(root){
  if(!pos.length){geometry.dispose();return}
  const glass=finish==='GLASS',glow=finish==='GLOW',wash=finish==='WASH';
  const material=glass?bronzeGlass():wash?new T.MeshBasicMaterial({
   vertexColors:true,transparent:true,opacity:.34,blending:T.AdditiveBlending,side:T.DoubleSide,
   depthWrite:false,toneMapped:false,forceSinglePass:true
  }):new T.MeshStandardMaterial({
   vertexColors:true,side:T.DoubleSide,roughness:finish==='METAL'?.35:finish==='WOOD'?.68:.53,
   metalness:finish==='METAL'?.57:0,emissive:glow?0xffad59:0,emissiveIntensity:glow?1.82:0
  });
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  if(!glass)geometry.setAttribute('color',new T.Float32BufferAttribute(col,3));
  geometry.deleteAttribute('normal');geometry.computeVertexNormals();
  if(grain){
   geometry.setAttribute('uv',new T.Float32BufferAttribute(grain,2));
   geometry.userData.grainUV=true;
  }else geometry.deleteAttribute('uv');
  if(cuts.length>1&&cuts.at(-1)===pos.length/3)geometry.userData.scultaCuts=cuts;
  geometry.name='Sculta · stem · '+name;
  const mesh=new T.Mesh(geometry,material);
  mesh.name=name;mesh.userData.finish=finish;mesh.userData.skipDensity=true;
  mesh.castShadow=!glass&&!glow&&!wash;mesh.receiveShadow=!glass&&!wash;
  if(glass)mesh.renderOrder=1;
  root.add(mesh);return mesh;
 }
 return {triangle,rail,run,board,slab,wash,fitted,build};
}
