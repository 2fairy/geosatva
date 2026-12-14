import * as T from 'three';
import {component} from './model-details.js';

function grain(){
 const w=256,h=64,pixels=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x*Math.PI*2/w,v=y*Math.PI*2/h;
  const phase=v+.07*Math.sin(u+2*Math.sin(v))+.04*Math.sin(3*u+v);
  const c=234+10*Math.sin(4*phase)+6*Math.cos(23*phase)-25*(.5+.5*Math.sin(13*phase))**8;
  pixels.set([c,c,c,255],4*(y*w+x));
 }
 const map=new T.DataTexture(pixels,w,h);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
 map.userData.garden=true;
 return map;
}

// One draw per finish, regardless of board count. Stock and upholstery are
// baked Sculta components. Regenerate the full assembly with scripts/sculta-seats.mjs.
export function gardenSeats(){
 const group=new T.Group();
 group.name='Садовая группа';
 const finishes={
  teak:{map:grain(),roughness:.62},
  linen:{roughness:.94,side:T.DoubleSide},
  glaze:{roughness:.25,metalness:.1},
  bottle:{roughness:.14,metalness:.29}
 };
 const batches=new Map();
 let frame=new T.Matrix4(),phase=0;
 function add(finish,tint,g,x,y,z,rx=0,ry=0,rz=0){
  if(g.index){const flat=g.toNonIndexed();g.dispose();g=flat}
  const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
  g.applyMatrix4(matrix.setPosition(x,y,z).premultiply(frame));
  if(!batches.has(finish))batches.set(finish,{position:[],color:[],normal:[],uv:[]});
  const b=batches.get(finish),a=g.attributes,c=new T.Color(tint);
  b.position.push(...a.position.array);b.normal.push(...a.normal.array);
  phase+=.237;
  for(let i=0;i<a.position.count;i++){
   b.color.push(c.r,c.g,c.b);
   if(finish==='teak')b.uv.push(a.uv.getX(i),a.uv.getY(i)+phase);
  }
  g.dispose();
 }
 const board=(x,y,z,w,h,d,angle=0,tint=0xb47c4b)=>add('teak',tint,component('stock',w,h,d,.004),x,y,z,angle);
 const pad=(x,y,z,w,h,d,angle,tint)=>add('linen',tint,component('upholstery',w,h,d),x,y,z,angle);
 // Two slatted lounge chairs, splayed toward the table. The forward side is +Z.
 for(const side of [-1,1]){
  frame.makeRotationY(-side*.36).setPosition(side*.84,0,-.12);
  for(const x of [-.316,.316]){
   for(const z of [-.262,.251])board(x,.28,z,.049,.56,.05);
   board(x,.295,0,.048,.077,.62,-.09);
   board(x,.581,-.036,.084,.042,.729);
   board(x,.619,-.34,.042,.64,.04,-.31);
   for(const z of [-.262,.251])add('glaze',0x594531,new T.CylinderGeometry(.008,.008,.004,10),x+Math.sign(x)*.025,.301,z,0,0,Math.PI/2);
  }
  for(const z of [-.261,.25])board(0,.29+.09*z,z,.596,.059,.046);
  for(let i=0;i<9;i++){
   const z=(i-4)*.068;
   board(0,.332+z*.09,z,.594,.021,.061,-.09,i%2?0xa6693e:0xbe844e);
  }
  for(let i=0;i<8;i++)board(0,.421+.07*i,-.277-.0224*i,.602,.062,.025,-.31,i%2?0xbf8750:0xb67c48);
  pad(0,.393,.019,.566,.106,.552,-.09,0xdac9aa);
  pad(0,.655,-.265,.549,.512,.119,-.31,0xe3d5bd);
  pad(side*.038,.544,-.125,.395,.22,.111,-.42,side>0?0x8e9b71:0xb45832);
 }
 frame.identity();
 const top=.49;
 for(const x of [-.241,.241])for(const z of [.11,.51])board(x,.225,z,.037,.45,.037);
 for(const z of [.11,.51])board(0,.432,z,.55,.055,.041);
 for(const x of [-.24,.24])board(x,.431,.31,.041,.055,.36);
 for(let i=0;i<8;i++)board(0,top-.016,.31+(i-3.5)*.069,.625,.032,.064,0,i%3?0xb88253:0xc5905e);

 function lathe(finish,tint,x,y,z,profile){
  const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),24);
  // Omit the zero-area half of each quad where a cap reaches the axis.
  const indices=g.index.array,faces=[];
  for(let i=0;i<indices.length;i+=3){
   const tri=indices.slice(i,i+3);
   if(tri.filter(j=>!profile[j%profile.length][0]).length<2)faces.push(...tri);
  }
  g.setIndex(faces);g.normalizeNormals();
  add(finish,tint,g,x,y,z);
 }
 lathe('bottle',0x20533d,-.125,top,.26,[[0,0],[.035,0],[.039,.007],[.039,.185],[.038,.194],[.032,.209],[.021,.224],[.014,.234],[.014,.293],[.016,.296],[.016,.305],[.012,.308],[0,.308]]);
 lathe('glaze',0xcaa565,-.125,top+.289,.26,[[0,0],[.017,0],[.017,.02],[0,.02]]);
 lathe('linen',0xf3e7cf,-.125,top+.055,.26,[[.0395,0],[.0395,.076]]);
 lathe('glaze',0x395457,.115,top,.365,[[0,0],[.035,0],[.04,.005],[.045,.086],[.044,.089],[.04,.089],[.036,.012],[0,.012]]);
 lathe('glaze',0x34251c,.115,top+.071,.365,[[.039,0],[0,0]]);
 add('glaze',0x395457,new T.TorusGeometry(.026,.0055,7,18),.159,top+.045,.365,0,-.28);

 // Folded lance-shaped leaves on the terracotta planter.
 const px=1.316,pz=.31;
 lathe('linen',0xb35e43,px,0,pz,[[0,0],[.114,0],[.158,.23],[.17,.23],[.17,.268],[.152,.268],[.151,.23],[0,.23]]);
 lathe('linen',0x382820,px,.246,pz,[[.153,0],[0,0]]);
 for(let i=0;i<25;i++){
  const a=i*2.39996,u=i/25,h=.19+.288*u,reach=.263-.18*u,positions=[];
  let prev;
  for(let j=0;j<=7;j++){
   const t=j/7,z=.024+reach*t,y=h*(1.9*t-.9*t*t)-.107*(1-u)*t*t;
   const w=.001+.031*Math.sin(Math.PI*t)**.77;
   const row=[[-w,y,z],[0,y+w*.39,z],[w,y,z]];
   if(prev)for(const k of [0,1])positions.push(...prev[k],...row[k],...row[k+1],...prev[k],...row[k+1],...prev[k+1]);
   prev=row;
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.computeVertexNormals();
  add('linen',[0x637b34,0x839043,0x496a32,0x8b9b48][i%4],g,px,.24,pz,0,a);
 }
 const bounds=new T.Box3();
 for(const [name,b] of batches){
  const g=new T.BufferGeometry();
  for(const [key,arr] of Object.entries(b))if(arr.length)g.setAttribute(key,new T.Float32BufferAttribute(arr,key==='uv'?2:3));
  g.computeBoundingBox();bounds.union(g.boundingBox);
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,...finishes[name]}));
  mesh.name=name;mesh.receiveShadow=mesh.castShadow=true;group.add(mesh);
 }
 const center=bounds.getCenter(new T.Vector3());
 for(const mesh of group.children)mesh.geometry.translate(-center.x,0,-center.z);
 return group;
}
