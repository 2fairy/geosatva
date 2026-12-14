import * as T from 'three';
import {component} from './model-details.js';
import {props} from './site-props.js';
import {deckOutline,section} from './room-envelope.js';

// Trim a batch of Sculta blanks against the lining. Each mapper transforms
// the unit stock in [0,1] coordinates, retaining the shared surface finish.
function scribed(name,color,maps){
 const blank=component('stock',1,1,1,0),attr=blank.attributes.position,positions=[];
 for(const map of maps)for(let i=0;i<attr.count;i++){
  positions.push(...map(attr.getX(i)+.5,attr.getY(i)+.5,attr.getZ(i)+.5));
 }
 blank.dispose();
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.79,side:T.DoubleSide}));
 mesh.name=name;mesh.receiveShadow=mesh.castShadow=true;
 return mesh;
}
const mix=(a,b,t)=>a+(b-a)*t;
export function joinery({shell,ladder:z,side,back,sofaX,ladderX}){
 const {part,build}=props('Встроенная гостиная');
 const box=(...a)=>part('stock',...a),pad=(...a)=>part('upholstery',...a);
 const walnut=0x47342c,oak=0x926746,iron=0x302929;
 const deck=deckOutline(shell,2.17,z,side),maps=[];
 for(let i=0;i<deck.length;i++){
  const [x,,a]=deck[i],[r,,b]=deck[(i+1)%deck.length];
  if(a===b&&a===z||x===r&&x===side)continue;
  maps.push((u,v,w)=>[mix(side,mix(x,r,u),w),2.05+.12*v,mix(z,mix(a,b,u),w)]);
 }
 const edge=section(shell.triangles,2,z).filter(([x,y])=>x<0&&y<=2.05)
  .sort((a,b)=>a[1]-b[1]);
 edge.push([Math.min(...deckOutline(shell,2.05,z,side).map(p=>p[0])),2.05]);
 const returns=[];
 for(let i=1;i<edge.length;i++){
  const [l,h]=edge[i-1],[r,k]=edge[i];
  if(k-h>1e-7)returns.push((u,v,w)=>[mix(mix(l,r,v),-1.54,u),mix(h,k,v),z-.045*(1-w)]);
 }
 // Flush side panels, a recessed shelf and acoustic end grain above the sofa.
 box(walnut,-1.32,1.025,back-.032,.44,2.05,.045);
 for(const x of [-1.527,-1.113,.798])box(oak,x,1.025,back+.075,.026,2.05,.19);
 for(let i=0;i<=5;i++)box(oak,-1.32,.035+i*.343,back+.075,.393,.026,.186);
 for(let i=0;i<7;i++)box(i%2?iron:0xc2aa88,-1.457+i*.044,.467,back+.083,.04,.15+.019*(i%3),.115);
 part('barrel',0xc6ad8c,-1.36,.82,back+.083,.068,.157,.068);
 box(0xc3966f,sofaX,1.025,back-.02,1.9,2.05,.04);
 box(iron,sofaX,1.27,back+.008,1.81,.765,.015);
 for(let i=0;i<30;i++)for(let j=0;j<13;j++){
  const n=(17*i+31*j+i*j*7)%23,d=.022+.003*n;
  box([0x6a4834,0xa36c42,0xc49163,0x513728,0x845431][n%5],sofaX+(i-14.5)*.059,1.27+(j-6)*.058,back+.016+d/2,.055,.055,d);
 }
 for(let i=0;i<4;i++)box(walnut,-1.247+i*.583,1.884,z-.092,.579,.328,.183);
 box(0xffdea6,sofaX,1.713,z-.049,1.72,.009,.014,0,0,0,'glow');
 box(oak,1.13,1.025,back-.016,.64,2.05,.032);
 for(const x of [.831,side-.022])box(oak,x,1.025,back+.08,.042,2.05,.16);
 for(const x of [.847,side-.022])box(oak,x,1.07,z+.018,.044,2.159,.326,-.128);
 for(let i=1;i<=8;i++)box(oak,ladderX-.012,i*.26,z+.168-i*.029,.556,.045,.147);
 // Black mesh rail with the stair opening on the right.
 const railLeft=Math.min(...deckOutline(shell,2.61,z,side).map(p=>p[0]));
 const width=.804-railLeft,mid=railLeft+width/2;
 for(const x of [railLeft+.02,.804])box(iron,x,2.385,z,.035,.43,.037);
 for(const y of [2.18,2.59])box(iron,mid,y,z,width,.035,.039);
 for(let i=0;i<155;i++)box(iron,railLeft+(i+.5)*width/155,2.385,z,.004,.377,.006);
 for(let i=0;i<16;i++)box(iron,mid,2.207+i*.024,z,width,.004,.005);
 // Upholstered head return follows the individual roof facets at pillow height.
 const head=deckOutline(shell,2.64,z,side),fill=[];
 for(let i=0;i<head.length;i++){
  const [x,,a]=head[i],[r,,b]=head[(i+1)%head.length];
  if(r<=x||r<=-1.35||x>=1.35)continue;
  const l=Math.max(-1.35,x),h=Math.min(1.35,r);
  fill.push((u,v,w)=>{
   const px=mix(l,h,u);
   return [px,2.17+.47*v,mix(mix(a,b,(px-x)/(r-x)),z-2.1,w)];
  });
 }
 for(const s of [-1,1]){
  box(oak,s*1.145,2.26,z-1.82,.41,.18,.56);
  part('barrel',iron,s*1.14,2.478,z-1.82,.018,.256,.018);
  part('barrel',0xffda90,s*1.14,2.632,z-1.82,.109,.173,.109,0,0,0,'glow');
  pad(0x865f48,s*.36,2.553,z-1.55,.642,.142,.338,.41);
 }
 const group=build();
 group.add(scribed('Настил по панелям',0x997456,maps),scribed('Боковина по скату',walnut,returns),scribed('Изголовье по скату',0xaa8569,fill));
 return group;
}
