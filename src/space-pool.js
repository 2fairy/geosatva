import * as T from 'three';
import {component} from './model-details.js';
import {props} from './site-props.js';
import {ash,reed,ink,paper} from './space-capsule.js';
import {plunge} from './space-pool-plan.js';
import {ceramic,nicheHeight,nicheWidth,poolFittings} from './space-pool-ceramic.js';

const pi=Math.PI,sqrt3=Math.sqrt(3),zinc=0xa7b0aa,ply=0xe0c196;
const fabrics=[0x4c746d,0xc96a49,0x446482,0xd39844];

// Mitre a flat Sculta sheet in the radial plane. The inner and outer
// edges end at the same six rays for every layer, including the coping.
// Batch the six separate sheets by material, keeping their flat normals.
function panels(name,finish,zc,layers){
 const g=component('stem'),blank=g.attributes.position,vertices=[],colors=[];
 for(const [inner,outer,lo,hi,tint,gap=0,count=1,cut=0] of layers){
  const shades=(Array.isArray(tint)?tint:[tint]).map(c=>new T.Color(c));
  for(let j=0;j<6;j++){
   const yaw=j*pi/3,c=Math.cos(yaw),s=Math.sin(yaw);
   const opening=j%2&&cut;
   for(let board=0;board<(opening?2:count);board++)for(let i=0;i<blank.count;i++){
    const color=shades[(board*3+j)%shades.length];
    const d=inner+(outer-inner)*(blank.getZ(i)+.5);
    const x=blank.getX(i);
    const u=opening?(board?1:-1)*((board?x:-x)>0?d/sqrt3:cut/2):
     (2*(board+.5+x)/count-1)*d/sqrt3-2*x*gap;
    vertices.push(c*u+s*d,lo+(hi-lo)*(blank.getY(i)+.5),zc+c*d-s*u);
    colors.push(color.r,color.g,color.b);
   }
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.deleteAttribute('normal');g.deleteAttribute('uv');g.computeVertexNormals();
 // Each mitred blank is closed. Welding adjacent end caps in an OBJ
 // would create a non-manifold edge, unlike this single WebGL draw.
 g.userData.scultaCuts=Array.from({length:vertices.length/(3*blank.count)},(_,i)=>(i+1)*blank.count);
 g.name='Sculta · stem · '+name;
 const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.65}));
 m.name=name;m.userData.finish=finish;m.castShadow=m.receiveShadow=true;
 return m;
}

// Preserve the exact waterline, even along the corners. Only the normals
// undulate. The room's existing environment probe lights the reflections.
function waterSurface(pool,zc,phase){
 const g=component('floret'),p=g.attributes.position,r=pool.innerRadius;
 const pos=[],norm=[],colors=[],n=r>1.3?34:22;
 function vertex(i,j,a,b,c){
  const u=i/n,v=j/n;
  const x=r*(a[0]*(1-u-v)+b[0]*u+c[0]*v),z=r*(a[1]*(1-u-v)+b[1]*u+c[1]*v);
  const scale=Math.min(1,1.4/r);
  const a1=Math.cos((19*x+9*z)*scale+phase),a2=Math.sin((29*z-12*x)*scale),a3=Math.sin((47*x+31*z)*scale-phase);
  const dx=.042*a1-.028*a2+.016*a3,dz=.02*a1+.057*a2+.012*a3;
  const f=1/Math.hypot(dx,1,dz);
  const edge=Math.min(1,Math.max(Math.abs(z),Math.abs(z)*.5+Math.abs(x)*sqrt3/2)/(r*sqrt3/2));
  pos.push(x,pool.waterY,zc+z);norm.push(dx*f,f,dz*f);
  colors.push(.016+.062*edge**3,.145+.106*edge**3,.168+.097*edge**3);
 }
 for(let i=0;i<p.count;i+=3){
  if(p.getY(i)<.49||p.getY(i+1)<.49||p.getY(i+2)<.49)continue;
  const tri=[i,i+1,i+2].map(j=>[p.getX(j),p.getZ(j)]);
  for(let j=0;j<n;j++)for(let k=0;k<n-j;k++){
   vertex(j,k,...tri);vertex(j+1,k,...tri);vertex(j,k+1,...tri);
   if(j+k<n-1){
    vertex(j+1,k,...tri);vertex(j+1,k+1,...tri);vertex(j,k+1,...tri);
   }
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.deleteAttribute('uv');
 g.name='Sculta · floret · waterline';
 const surface=new T.Mesh(g,new T.MeshPhysicalMaterial({
  transparent:true,opacity:.57,depthWrite:false,vertexColors:true,roughness:.118,
  ior:1.333,envMapIntensity:1.46,clearcoat:.77,clearcoatRoughness:.103
 }));
 surface.name='Ватерлиния';surface.renderOrder=1;
 surface.userData.skipDensity=true;surface.userData.polished=true;surface.userData.poolWater=true;
 return surface;
}

function grip(k,from,to,r,tint){
 const [x,y,z]=from,[u,v,w]=to,dx=u-x,dy=v-y,dz=w-z;
 k.part('rivet',tint,(x+u)/2,(y+v)/2,(z+w)/2,r,Math.hypot(dx,dy,dz),r,
  Math.atan2(Math.hypot(dx,dz),dy),Math.atan2(dx,dz),0,'metal');
}

function stairs(k,q){
 const {pool}=q,steps=pool.parts.steps;
 for(const [i,t] of steps.entries()){
  const z=t.z-q.z,y=t.top;
  for(const sign of [-1,1]){
   const low=sign===-q.side&&i>=2?steps[2].top-.024:0;
   if(y-.024>low)k.part('stem',reed,sign*(t.w/2-.022),(y-.024+low)/2,z,
    .018,y-.024-low,t.d-.002);
  }
  const riser=y-i*pool.top/steps.length-.024;
  k.part('stem',ply,0,y-.024-riser/2,z+t.d/2-.024,t.w-.064,riser,.018);
  k.part('stem',ash,0,y-.012,z,t.w,.024,t.d-.002);
  for(const off of [.054,.067])
   k.part('stem',ink,0,y+.0005,z+t.d/2-off,t.w-.147,.001,.005);
 }
 for(const side of steps.length>4?[-1,1]:[q.side]){
  const X=side*(pool.parts.stairs.w/2-.043),joints=[];
  for(const [i,t] of steps.entries()){
   if(i%2&&i!==steps.length-1)continue;
   const y=t.top,z=t.z-q.z,point=[X,y+.802,z];
   joints.push(point);
   k.part('rivet',ink,X,y+.006,z,.039,.012,.039,0,0,0,'metal');
   k.part('rivet',zinc,X,y+.032,z,.025,.041,.025,0,0,0,'metal');
   grip(k,[X,y+.05,z],point,.016,zinc);
  }
  const high=joints.at(-1),end=[X,high[1],pool.center[1]-q.z+pool.across/2-.055];
  joints.push(end);
  for(let i=1;i<joints.length;i++)grip(k,joints[i-1],joints[i],.023,ink);
  for(const p of [joints[0],high,end])k.part('stock',ink,...p,.047,.048,.047,0,0,0,'metal');
  grip(k,[X,pool.top,end[2]],end,.016,zinc);
  k.part('rivet',ink,X,pool.top+.006,end[2],.03,.012,.03,0,0,0,'metal');
 }
}

// A two-level linen locker occupies the void under the last two treads.
// The open face is opposite the handrail and does not project into the
// swept route or change the reservation of the stair in the plan.
function stairLinen(q){
 const k=props('Бельевая полка под ступенями');
 const [a,b]=q.pool.parts.steps.slice(-2),s=-q.side;
 const x=s*(a.w/2-.17),z=(a.z+b.z)/2-q.z-.014,d=a.d+b.d-.048;
 const h=a.top-.024;
 k.part('stem',0x584332,x-s*.159,h/2,z,.018,h,d);
 for(const side of [-1,1])k.part('stem',reed,x,h/2,z+side*(d-.018)/2,.3,h,.018);
 for(const y of [.088,.294,h-.018])k.part('stem',ash,x,y+.009,z,.3,.018,d-.036);
 // Three rolled lengths on the lower shelf, with the spiral ends out.
 for(let i=-1;i<=1;i++){
  const u=z+i*.144,color=i===0?0x608c86:0xe9e0ca;
  k.part('rivet',color,x,.172,u,.066,.288,.066,0,0,pi/2);
  k.part('rivet',0xc08d60,x+s*.096,.172,u,.0667,.019,.0667,0,0,pi/2);
  for(const [radius,offset,tint] of [[.039,.145,0x92755b],[.032,.147,color],[.011,.149,0x584836]])
   k.part('rivet',tint,x+s*offset,.172,u,radius,.002,radius,0,0,pi/2);
 }
 for(let i=0;i<3;i++){
  const y=.339+i*.054,u=z+.009*(i-1);
  k.part('upholstery',i===1?0x678e87:paper,x,y,u,.283,.054,.363);
  for(const side of [-1,1])k.part('stem',i===1?paper:0xad653e,x+s*.142,y,u+side*.122,.002,.04,.008);
 }
 const root=k.build();
 for(const m of root.children)m.userData.finish=m.geometry.name.endsWith('stem')?'WOOD':'FABRIC';
 return root;
}

function wetParts(q,zc){
 const k=props('Лавки и внутренние ступени'),{pool}=q;
 const large=pool.sunken,r=pool.innerRadius*(large?.35:1);
 k.part('floret',large?0x95d3c8:0x71aaa3,0,pool.base-.009,zc,r,.018,r);
 for(const m of [...pool.parts.benches,...pool.parts.inside]){
  const h=m.top-pool.base;
  k.at(m.x-q.x,pool.base,m.z-q.z,m.yaw,()=>{
   k.part('stem',large?0x347881:0x779f99,0,(h-.02)/2,0,m.w,h-.02,m.d);
   // Flush contrasting strips leave the water displacement unchanged.
   const seams=large?[0,.019,.064,.073,.088,m.d]:[0,.021,.025,.031,.035,m.d];
   for(let i=1;i<seams.length;i++){
    const a=seams[i-1],b=seams[i];
    const tint=large?[0,0xfff0cc,0x0b4352,0xcda468,0xf5ebca,0xadd7cb][i]:(i%2?0xc6d9c8:0x527f7f);
    k.part('stem',tint,0,h-.01,(a+b-m.d)/2,m.w,.02,b-a);
   }
  });
 }
 const group=k.build();
 for(const mesh of group.children)mesh.userData.finish=large?'STONE':'LAMINATE';
 if(large){
  const a=pool.innerRadius*sqrt3/2,y=pool.base,bands=[.35,.65,.68,.82,.842,.918,.943,1];
  const palette=[0x85c9c4,0x67aca9,0x76bab5,0xd1e8d2,0x266471,0xbcdfcf,0x418793];
  group.add(panels('Секции дна','STONE',zc,palette.map((color,i)=>
   [a*bands[i],a*bands[i+1],y-.018,y,color])));
  for(const mesh of group.children)ceramic(mesh,pool,zc);
 }
 return group;
}

function towels(k,q,zc,a,color){
 const z=zc-a+.063,x=-q.side*.166;
 for(let j=0;j<3;j++){
  const y=q.pool.top+.022+j*.044;
  k.part('upholstery',j===1?paper:color,x,y,z,.314,.044,.107);
  for(const sign of [-1,1])k.part('stem',j===1?color:paper,x+sign*.109,y,z+.053,.005,.033,.002);
 }
 const u=-x;
 k.part('barrel',paper,u,q.pool.top+.09,z,.037,.18,.037);
 k.part('rivet',ink,u,q.pool.top+.192,z,.027,.024,.027);
 k.part('rivet',color,u,q.pool.top+.057,z,.0373,.051,.0373);
}

// A world-scale mineral grain across the six mitred slabs. The polished
// finish uses the same scene probe as the water, without a second mirror.
function soapstone(m){
 m.userData.polished=true;
 Object.assign(m.material,{roughness:.245,metalness:.055,envMapIntensity:1.28});
 m.material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 stonePoint;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n stonePoint=position;');
  shader.fragmentShader='varying vec3 stonePoint;\n'+shader.fragmentShader.replace(
   '#include <color_fragment>',`#include <color_fragment>
    vec2 p=stonePoint.xz+stonePoint.y*vec2(.8,.5);
    float fold=dot(p,vec2(8.7,4.2))+.9*sin(dot(p,vec2(7.4,-9.6)));
    float vein=fold+.38*sin(dot(p,vec2(-18.5,26.8))+fold)
      +.10*sin(dot(p,vec2(57.,-48.5))+3.*fold)+.036*sin(dot(p,vec2(105.,89.)));
    float band=abs(sin(vein));
    float width=max(.028,fwidth(vein));
    float thread=(1.-smoothstep(.0,width,band))*.028/width;
    diffuseColor.rgb*=.99+.055*sin(2.4*fold)+.09*cos(2.*vein);
    diffuseColor.rgb+=vec3(.113,.128,.097)*thread;
   `);
 };
 return m;
}

function linen(q,zc,a){
 const k=props('Сложенные полотенца'),{top}=q.pool;
 const cloth=[0xc0cec2,0x89aaa3,0xb6b8a4][(q.seed>>>0)%3];
 k.at(0,0,zc,-q.side*pi/3,()=>{
  for(let i=0;i<3;i++){
   const y=top+.021+i*.042,x=.008*(i-1),w=.445-.012*i,d=.201-.004*i;
   const tint=i===1?cloth:0xefe9d9;
   k.at(x,y,a-.125,(i-1)*.018,()=>{
    k.part('upholstery',tint,0,0,0,w,.042,d);
    // The fold faces the room. Continue the narrow woven bands over it.
    for(const sign of [-1,1])for(const offset of [.041,.052]){
     const u=sign*(w/2-offset),tone=i===1?0xede9dc:0x6a8d83;
     k.part('stem',tone,u,0,d/2+.0002,.004,.03,.001);
     if(i===2)k.part('stem',tone,u,.0212,0,.004,.001,d-.022);
    }
   });
  }
 });
 const group=k.build();
 for(const m of group.children)m.userData.finish='FABRIC';
 return group;
}

function recessedPool(q){
 const {pool:p}=q,a=p.across/2,b=a-p.rim,zc=p.center[1]-q.z;
 const n=Math.max(2,Math.ceil(p.diameter/2/1.04)),{top,base,bottom}=p;
 const body=props('Заглублённая чаша');
 const r=(a-.012)*2/sqrt3;
 body.part('floret',0x234d4b,0,(bottom+base-.018)/2,zc,r,base-.018-bottom,r);
 const root=body.build();
 for(const part of root.children)part.userData.finish='STONE';
 // The wall stops short of the floor cut. The broad dry stone bridges
 // its outer seam. The drainage slot is recessed, not a painted line.
 const crown=soapstone(panels('Полированный змеевик','STONE',zc,[
  [b,b+.058,.014,top,0x485752,.0007,n],
  [b+.114,a-.012,.014,top,0x393e3d,.0007,n],
  [a-.012,a,.014,top-.003,0x666051,.0007,n]
 ]));
 const mid=p.waterY-.32,lo=mid-nicheHeight/2,hi=mid+nicheHeight/2;
 const lining=ceramic(panels('Стенки чаши','STONE',zc,[
  [b+.019,a-.012,base-.018,.002,0x234d4b],
  [b,b+.019,base-.018,base+.058,0x266471],
  [b,b+.019,base+.058,lo,0x5ba5a4],
  [b,b+.019,lo,hi,0x6ab8b5,0,1,nicheWidth],
  [b,b+.019,hi,p.waterY-.113,0x6ab8b5],
  [b,b+.019,p.waterY-.113,p.waterY-.094,0xd6e8d4],
  [b,b+.019,p.waterY-.094,p.waterY+.006,0x164956],
  [b,b+.019,p.waterY+.006,p.waterY+.023,0xd4e5cf],
  [b,b+.019,p.waterY+.023,.002,0x3c878c],
  [b,a,.002,.009,0x2d4944],[b,a,.009,.014,0x453e30]
 ]),p,zc);
 const slot=panels('Водосливная щель','METAL',zc,[
  [b+.058,b+.114,.014,.017,0x162423],
  [b+.058,b+.066,.017,top-.0004,0xecc17b],
  [b+.111,b+.114,.017,top-.002,0x8a7858]
 ]);
 slot.material.metalness=.53;slot.material.roughness=.29;
 root.add(lining,crown,slot,wetParts(q,zc),linen(q,zc,a),waterSurface(p,zc,(q.seed%17)*.37));
 poolFittings(root,p,zc);
 root.userData.litres=p.litres;root.updateMatrixWorld(true);
 return root;
}

// World placement stays on the parent. This module is centred on the
// envelope of the bowl plus its stairs, with the bottom tread at +Z.
export function poolModule(q){
 if(q.pool.sunken)return recessedPool(q);
 const {pool}=q,k=props('Купель · две лавки');
 const a=pool.across/2,b=a-(pool.rim??plunge.rim),count=Math.ceil(pool.diameter/2/1.12);
 const zc=pool.center[1]-q.z,top=pool.top,color=fabrics[(q.seed>>>0)%fabrics.length];
 const wood=q.style==='timber'?reed:ash,skin=q.style==='capsule'?paper:
  [0xc28454,0xcf945f,0xb97846,0xd39865,0xbb8254];
 const r=(a-.019)*2/sqrt3;
 k.part('floret',ink,0,.039,zc,r,.078,r);
 for(let j=0;j<6;j++)k.at(0,0,zc,j*pi/3,()=>{
  const length=pool.diameter/2;
  for(let i=0;i<=count;i++){
   const x=(i/count-.5)*(length-.13);
   for(const y of [.137,top-.099])
    k.part('rivet',zinc,x,y,a-.008,.007,.007,.007,pi/2,0,0,'metal');
   k.part('stem',reed,x,(top+.052)/2,a-.011,.021,top-.182,.006);
  }
  for(const y of [.137,top-.099]){
   k.part('stem',ink,0,y,a-.01,length-.034,.04,.006,0,0,0,'metal');
   k.part('stem',0xc29967,0,y+.012,a-.0065,length-.036,.003,.001,0,0,0,'metal');
  }
 });
 stairs(k,q);
 towels(k,q,zc,a,color);
 const root=k.build();
 for(const mesh of root.children)mesh.userData.finish=mesh.material.metalness>.3?'METAL':
  mesh.geometry.name.endsWith('upholstery')?'FABRIC':'WOOD';
 root.add(
  panels('Наружные панели','WOOD',zc,[
   [a-.034,a-.015,.078,top-.033,skin,.0016,Math.ceil(pool.diameter/2/.096)],
   [b,a,top-.033,top-.026,reed],[b,a,top-.026,top,wood,.001,3]
  ]),
  panels('Борт и вкладыш','LAMINATE',zc,[
   [b+.014,a-.034,.078,top-.033,ink],[b,b+.014,.078,.102,0x87b7af],
   [b,b+.014,.102,.115,0x557c78],[b,b+.014,.115,pool.waterY+.018,0x87b7af],
   [b,b+.014,pool.waterY+.018,pool.waterY+.022,paper],[b,b+.014,pool.waterY+.022,top-.033,0x87b7af]
  ]),
  stairLinen(q),wetParts(q,zc),waterSurface(pool,zc,(q.seed%17)*.37)
 );
 root.userData.litres=pool.litres;
 root.updateMatrixWorld(true);
 return root;
}
