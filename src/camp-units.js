import {BufferGeometry,Color,DoubleSide,Float32BufferAttribute,Group,InstancedMesh,Matrix4,MeshStandardMaterial,ShapeUtils,Vector3} from 'three';
import {deckGround,deckPlan,deckTop} from './deck.js';
import {finishes} from './facade-finish.js';
import {component} from './model-details.js';
import {distantMembrane} from './space-tent.js';

export function paintCamp(group,finish){
 const material=group.getObjectByName('campShell')?.material;
 if(!material)return;
 const coat=finishes[finish]??finishes.silver;
 material.color.setHex(coat.color);
 material.metalness=coat.metalness;
 material.roughness=coat.roughness;
 material.envMapIntensity=coat.reflection;
}

// Project the outward face of the same Sculta hexagonal rod used on the
// full tent. Only the zip needs both shoulders at this viewing distance.
function bindings(c,cloth){
 const rod=component('floret'),{position:p,normal:n}=rod.attributes,profile=[];
 for(let i=0;i<p.count;i++)if(n.getZ(i)>.1)
  profile.push({x:p.getX(i),end:p.getY(i)>0,z:p.getZ(i),centre:n.getZ(i)>.99});
 rod.dispose();
 const pos=[],colors=[],tint=new Color(),along=new Vector3(),across=new Vector3(),front=new Vector3(),point=new Vector3();
 for(const {a,b,edge} of c.bars){
  const foot=a[1]<.001&&b[1]<.001;
  along.fromArray(b).sub(point.fromArray(a)).normalize();
  front.fromArray(cloth.normalAt(a)).add(point.fromArray(cloth.normalAt(b)));
  across.crossVectors(along,front).normalize();
  front.crossVectors(across,along);
  const width=edge?.027:foot?.033:.022;
  for(const {x,end,z,centre} of profile){
   if(!edge&&!centre)continue;
   point.fromArray(end?b:a);
   if(foot)point.y=.017;
   point.addScaledVector(across,x*width).addScaledVector(front,z*(edge?.018:.007));
   pos.push(point.x,Math.max(0,point.y),point.z);
   tint.setHex(edge?(centre?cloth.zip:cloth.metal):foot?cloth.binding:c.cover==='film'?cloth.metal:0xbba888);
   colors.push(tint.r,tint.g,tint.b);
  }
 }
 const geometry=new BufferGeometry();
 geometry.name='Sculta · floret';
 geometry.setAttribute('position',new Float32BufferAttribute(pos,3));
 geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
 geometry.computeVertexNormals();
 return geometry;
}

function tents(group,{canopy:c,shell},placements,night){
 const film=c.cover==='film',cloth=distantMembrane(c);
 const material=new MeshStandardMaterial({
  color:cloth.color,vertexColors:true,side:DoubleSide,roughness:film?.125:.88,
  transparent:film,opacity:film?.32:1,depthWrite:!film,envMapIntensity:film?1.45:1,
  emissive:night?0xffab5d:0,emissiveIntensity:film?.43:.19
 });
 material.forceSinglePass=true;
 const skin=new InstancedMesh(cloth.geometry,material,placements.length);
 const seams=new InstancedMesh(bindings(c,cloth),new MeshStandardMaterial({
  vertexColors:true,side:DoubleSide,roughness:.79
 }),placements.length);
 skin.name='campTent';skin.castShadow=skin.receiveShadow=!film;
 seams.name='campSeams';seams.receiveShadow=true;
 // Match pavilion's local entrance basis. The land below each plot is
 // already flattened to y, in the same parent as these instances.
 const [ox,oz]=shell.world(0,0),[u,v]=shell.world(1,0);
 const local=new Matrix4().makeRotationY(Math.atan2(oz-v,u-ox)).setPosition(ox,0,oz);
 const pose=new Matrix4();
 placements.forEach(({x,y,z,yaw=0},i)=>{
  pose.makeRotationY(yaw).setPosition(x,y,z).multiply(local);
  skin.setMatrixAt(i,pose);seams.setMatrixAt(i,pose);
 });
 group.add(skin,seams);
 return group;
}

// A single outer skin per composition. All rows reuse the same buffers.
// The frame, inner cladding, hinges, furniture and fasteners are omitted.
export function campUnits(model,placements,finish='silver',night=false){
 const group=new Group();
 group.name='Кемпинг';
 if(!placements.length)return group;
 if(model?.canopy)return tents(group,model,placements,night);
 if(!model?.faces?.length)return group;
 const buffers={campShell:[],campGlass:[],campDeck:[]};
 const shellColors=[],colors=[],tint=new Color(),a=new Vector3(),b=new Vector3(),c=new Vector3();
 function triangle(target,u,v,w,color){
  a.fromArray(u);b.fromArray(v).sub(a);c.fromArray(w).sub(a);
  if(b.cross(c).lengthSq()<1e-14)return;
  buffers[target].push(...u,...v,...w);
  if(target==='campShell'){
   const value=color??1;
   for(let i=0;i<9;i++)shellColors.push(value);
  }
  if(target==='campDeck'){
   tint.setHex(color);
   for(let i=0;i<3;i++)colors.push(tint.r,tint.g,tint.b);
  }
 }
 function polygon(target,p,color){
  if(target==='campShell'&&p.length>=3){
   // A narrow recessed-looking joint around each polygon, never across fan diagonals.
   const centre=[0,1,2].map(k=>p.reduce((sum,v)=>sum+v[k],0)/p.length);
   const inner=p.map(v=>v.map((q,k)=>q+(centre[k]-q)*.015));
   for(let i=0;i<p.length;i++){
    const j=(i+1)%p.length;
    triangle(target,p[i],p[j],inner[j],.21);
    triangle(target,p[i],inner[j],inner[i],.21);
   }
   p=inner;
  }
  for(let i=2;i<p.length;i++)triangle(target,p[0],p[i-1],p[i],color);
 }
 const opening=model.opening,excluded=new Set(opening?.excludedCells);
 for(const face of model.faces){
  if(face.bottom)continue;
  const glass=!excluded.has(face.faceKey)&&(model.glassCells?.has(face.faceKey)??face.referenceWindow);
  const wood=model.system==='zome'&&(face.skirt||face.kind==='triangle');
  polygon(glass?'campGlass':wood?'campDeck':'campShell',face.p,wood?0x99714f:undefined);
 }
 if(opening){
  for(const skin of opening.skins)for(const p of skin)polygon('campShell',p);
  const {dimensions:d,seat,thresholdSpan,lining,leaf}=opening;
  const width=d.assemblyWidth??d.width;
  const [left,right]=thresholdSpan??[-width/2,width/2];
  const split=right-(d.sidelightWidth??0);
  const pane=(l,r,y,h,depth,target,color)=>{
   if(r<=l||h<=y)return;
   const p=[[l,y],[r,y],[r,h],[l,h]].map(([x,v])=>new Vector3(x,v,seat+depth).applyMatrix4(lining.matrix).toArray());
   polygon(target,p,color);
  };
  pane(left,right,0,d.height,0,'campDeck',0x2d2926);
  pane(left+.055,split-.055,.035,d.height-.055,.012,leaf==='glass'?'campGlass':'campDeck',leaf==='open'?0x181616:0x9a5d32);
  pane(split+.025,right-.045,.055,d.height-.055,.012,'campGlass');
  if(leaf!=='open')pane(split-.14,split-.105,.65,1.43,.025,'campDeck',0x212120);
  for(const f of opening.fillings)if(f.material==='glass'&&f.name.includes('Фрамуга'))
   for(const p of f.surfaces)polygon('campGlass',p);
 }
 const plans=model.plans??(model.parts?deckPlan(model,1.25):[]);
 for(const {rim,ring} of plans){
  if(rim.length<3)continue;
  const top=rim.map(p=>[p.x,deckTop,p.y]);
  for(const [i,j,k] of ShapeUtils.triangulateShape(rim.slice(),[]))
   triangle('campDeck',top[i],top[k],top[j],0xc09a70);
  for(const [loop,hi,lo,color] of [[rim,deckTop,deckTop-.18,0x805435],[ring??rim,deckTop-.18,deckGround-.08,0x372d27]]){
   for(let i=0;i<loop.length;i++){
    const u=loop[i],v=loop[(i+1)%loop.length];
    polygon('campDeck',[[u.x,hi,u.y],[v.x,hi,v.y],[v.x,lo,v.y],[u.x,lo,u.y]],color);
   }
  }
 }
 const matrix=new Matrix4();
 for(const [name,positions] of Object.entries(buffers)){
  if(!positions.length)continue;
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.computeVertexNormals();
  const deck=name==='campDeck',glass=name==='campGlass';
  if(!glass)geometry.setAttribute('color',new Float32BufferAttribute(deck?colors:shellColors,3));
  const material=new MeshStandardMaterial({
   side:DoubleSide,vertexColors:!glass,color:glass?0x28414c:0xffffff,
   metalness:glass?.48:0,roughness:glass?.11:.82,
   emissive:glass&&night?0xffa254:0,emissiveIntensity:1.55
  });
  if(deck)material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 campLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncampLocal=position;');
   shader.fragmentShader='varying vec3 campLocal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float plank=campLocal.z*6.4+campLocal.x*1.8;
    float footprint=fwidth(plank);
    if(abs(campLocal.y+0.003)<.001){
     float joint=abs(fract(plank+.5)-.5);
     float variation=fract(sin(floor(plank)*23.91)*437.5);
     float gap=1.-smoothstep(.012,.036+footprint*.5,joint);
     diffuseColor.rgb*=mix(.76,.64+.24*variation-.36*gap,1.-smoothstep(.24,1.,footprint));
    }
   `);
  };
  const mesh=new InstancedMesh(geometry,material,placements.length);
  mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=!glass;
  placements.forEach(({x,y,z,yaw=0},i)=>mesh.setMatrixAt(i,matrix.makeRotationY(yaw).setPosition(x,y-deckGround,z)));
  group.add(mesh);
 }
 paintCamp(group,finish);
 return group;
}
