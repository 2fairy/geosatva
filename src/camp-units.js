import {BufferGeometry,Color,DoubleSide,Float32BufferAttribute,Group,InstancedMesh,Matrix4,MeshStandardMaterial,ShapeUtils,Vector3} from 'three';
import {deckGround,deckPlan,deckTop} from './deck.js';
import {finishes} from './facade-finish.js';

export function paintCamp(group,finish){
 const material=group.getObjectByName('campShell')?.material;
 if(!material)return;
 const coat=finishes[finish]??finishes.silver;
 material.color.setHex(coat.color);
 material.metalness=coat.metalness;
 material.roughness=coat.roughness;
 material.envMapIntensity=coat.reflection;
}

// A single outer skin per composition. All rows reuse the same buffers.
// The frame, inner cladding, hinges, furniture and fasteners are omitted.
export function campUnits(model,placements,finish='silver',night=false){
 const group=new Group();
 group.name='Кемпинг';
 if(!placements.length||!model?.faces?.length)return group;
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
