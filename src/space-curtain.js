import * as T from './three-runtime.js';
import {component} from './model-details.js';
import {props} from './site-props.js';
import {curtainSpan} from './space-privacy-plan.js';

// Each patch follows the front face and winding of a Sculta sheet.
// The reverse of the same thin cloth is visible from the pillow.
const patch=(()=>{
 const g=component('stem'),{position:p,normal:n}=g.attributes,face=[];
 for(let i=0;i<p.count;i++)if(n.getZ(i)>.99)face.push((p.getX(i)>0?1:0)+(p.getY(i)>0?2:0));
 g.dispose();
 return face;
})();
const fabrics=[
 [0xded7c7,0xb6ac99,0x958a76],
 [0xd5d4c7,0xa9aea2,0x778477],
 [0xd8cbbc,0xb59f8b,0x947d6c]
];
const cordY=run=>run.hi-.016;
const tau=2*Math.PI;

// The hem, woven chevron, gathered heading and hanging loops are one
// soft surface. Precompute gathered, half and drawn shapes once. The
// middle shape keeps the folds full while the loops travel on the cord.
function linen(run,seed,staticPanel=false){
 const {length,folds,trim,lo}=run,n=folds*8;
 const cord=cordY(run),bottom=lo+.034,top=cord-.028;
 const [cloth,selvedge,thread]=fabrics[Math.abs(seed)%fabrics.length].map(c=>new T.Color(c));
 const hem=[0,.011,.016,.083,.089,.111,.117,.141,.15,.29,.58,.82,.955,.962,.99,1];
 const tones=[1,2,0,1,0,2,0,1,0,0,0,0,1,0,1];
 const colors=[],indices=[],g=new T.BufferGeometry();
 function shape(t,paint){
  const positions=[],normals=[],span=staticPanel?length:curtainSpan(run,t);
  const pitch=length/folds,wide=Math.min(trim-.001,pitch*.276);
  const depth=wide*(1-.09*t-.41*t*t);
  const normal=new T.Vector3(),across=new T.Vector3(),up=new T.Vector3();
  // Share vertices along a pleat, including all of its morph targets.
  // Duplicate only at changes of woven colour or a sharp fold of a tab.
  function vertex(v,color){
   if(v.tone===color&&v.n!==normal)return v.index;
   v.index=positions.length/3;v.tone=color;
   positions.push(...v.p);normals.push(...v.n);
   if(paint)colors.push(color.r*v.shade/cloth.r,color.g*v.shade/cloth.g,color.b*v.shade/cloth.b);
   return v.index;
  }
  function quad(a,b,c,d,color){
   const vertices=[vertex(a,color),vertex(b,color),vertex(c,color),vertex(d,color)];
   if(paint)for(const k of patch)indices.push(vertices[k]);
  }
  // A scalloped lower edge hangs freely. Keep the two end hems straight
  // and taper the folds towards them so perpendicular panels can meet.
  const grid=hem.map((f,j)=>Array.from({length:n+1},(_,i)=>{
   const u=i/n,x=span*u,phase=tau*folds*u;
   const wave=Math.sin(phase+.19*(1-f)*Math.sin(phase*.5+seed));
   const ease=Math.min(1,x/(trim*1.6),(span-x)/(trim*1.6));
   const gather=.95-.17*f**5+.05*Math.sin(phase*.5+f*3);
   const z=depth*wave*ease*gather;
   const mark=j>=5&&j<=8?.023*(Math.abs((i%16)/8-1)-.5):0;
   const fall=(1-f)*(.003*Math.cos(phase)+.002*Math.sin(5*u+seed));
   const y=bottom+(top-bottom)*(f+mark)+fall;
   return {p:new T.Vector3(x,y,z),n:new T.Vector3(),shade:.966+.034*Math.cos(phase+.31)};
  }));
  for(const [j,row] of grid.entries())for(let i=0;i<=n;i++){
   across.subVectors(row[Math.min(i+1,n)].p,row[Math.max(0,i-1)].p);
   up.subVectors(grid[Math.min(j+1,grid.length-1)][i].p,grid[Math.max(0,j-1)][i].p);
   row[i].n.crossVectors(across,up).normalize();
  }
  for(let j=0;j<grid.length-1;j++){
   const row=grid[j],next=grid[j+1];
   for(let i=0;i<n;i++)quad(row[i],row[i+1],next[i],next[i+1],
    i===0||i===n-1?selvedge:[cloth,selvedge,thread][tones[j]]);
  }
  // Woven tabs actually pass over the suspension cord. Their width
  // stays constant as the cloth gathers. Two soft loops form the pull.
  function strap(x,y,w,path,color){
   let last;
   for(const [h,z] of path){
    const pair=[-1,1].map(s=>({p:new T.Vector3(x+s*w/2,y+h,z),n:null,shade:1}));
    if(last){
     up.subVectors(pair[0].p,last[0].p);
     normal.set(0,-up.z,up.y).normalize();
     last[0].n=last[1].n=pair[0].n=pair[1].n=normal;
     quad(...last,...pair,color);
    }
    last=pair;
   }
  }
  const loop=[[-.03,.001],[-.008,.006],[0,.006],[.005,.004],[.006,0],[.005,-.004],[0,-.006],[-.008,-.006],[-.03,-.001]];
  const tabWidth=Math.min(.012,(staticPanel?length:run.packed)/folds*.76);
  for(let i=0;i<folds;i++)strap(span*(i+.5)/folds,cord,tabWidth,loop,cloth);
  if(!staticPanel)for(const s of [-1,1]){
   const y=lo+Math.min(1.03,(run.hi-lo)*.61);
   strap(span-.007,y,.011,[[-.064,0],[-.049,s*.009],[.049,s*.009],[.064,0]],thread);
  }
  return {position:new T.Float32BufferAttribute(positions,3),normal:new T.Float32BufferAttribute(normals,3)};
 }
 const start=shape(staticPanel?1:0,true);
 g.setIndex(indices);
 g.setAttribute('position',start.position);g.setAttribute('normal',start.normal);
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 if(!staticPanel){
  const mid=shape(.5),end=shape(1);
  g.morphAttributes.position=[mid.position,end.position];
  g.morphAttributes.normal=[mid.normal,end.normal];
 }
 g.name='Sculta · stem · folded linen';
 const surface=new T.Mesh(g,new T.MeshStandardMaterial({color:cloth,roughness:.96,vertexColors:true,side:T.DoubleSide}));
 surface.name=staticPanel?'Ткань ширмы':'Складчатая штора';
 surface.userData.finish='FABRIC';surface.userData.skipDensity=!staticPanel;
 surface.castShadow=surface.receiveShadow=true;
 return surface;
}

export function bedCurtain(axis,run,seed){
 const {part,build}=props('Шнур и подвесы'),y=cordY(run);
 const cord=0x897761,brass=0x927c61;
 part('rivet',cord,run.length/2,y,0,.003,run.length,.003,0,0,Math.PI/2);
 for(const {u,top} of run.drops){
  part('rivet',cord,u,(top+y)/2,0,.0025,top-y,.0025);
  part('rivet',brass,u,top-.006,0,.009,.012,.009,0,0,0,'metal');
  part('rivet',brass,u,y,0,.006,.02,.006,0,0,0,'metal');
 }
 const parts=build(),fabric=linen(run,seed);
 for(const o of parts.children)if(o.material.metalness<.4)o.userData.finish='FABRIC';
 axis.add(parts,fabric);
 const weights=fabric.morphTargetInfluences;
 return t=>{
  weights[0]=1-Math.abs(2*t-1);
  weights[1]=Math.max(0,2*t-1);
 };
}

// Three hinged poles and a fabric hanging on each rail. The feet of
// adjacent frames share a pivot and stay inside the planned folded strip.
export function fabricDivider(q){
 const {part,at,build}=props('Складная ширма из льна');
 const w=(q.w-.052)/3,rise=q.d-.071,a=Math.atan2(rise,w);
 const span=Math.hypot(w,rise),length=span-.048;
 const h=q.h-.022,wood=0xb99974,seed=(q.index??0)+(q.seed??0);
 const panels=[];
 for(let i=-1;i<=1;i++){
  const yaw=i===0?a:-a;
  at(i*w,0,0,yaw,()=>{
   for(const x of [-1,1]){
    part('rivet',wood,x*(span-.026)/2,h/2+.011,0,.011,h-.022,.011);
    part('rivet',0x5c5144,x*(span-.026)/2,.011,0,.012,.022,.012);
   }
   part('rivet',wood,0,h-.016,0,.0045,length,.0045,0,0,Math.PI/2);
  });
  const cloth=linen({length,lo:.038,hi:h,trim:.024,folds:Math.max(3,Math.round(length/.112))},seed,true);
  cloth.rotation.y=yaw;
  cloth.position.set(i*w-Math.cos(yaw)*length/2,0,Math.sin(yaw)*length/2);
  panels.push(cloth);
 }
 for(const s of [-1,1])for(const y of [.15,h-.15])
  part('rivet',0x867159,s*w/2,y,-s*rise/2,.006,.062,.006,0,0,0,'metal');
 const root=build();
 root.add(...panels);
 return root;
}
