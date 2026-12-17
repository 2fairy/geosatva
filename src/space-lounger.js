import * as T from './three-runtime.js';
import {component} from './model-details.js';
import {props} from './site-props.js';
import {loungerBoards,relaxAt} from './space-lounger-plan.js';

// Two plywood cheeks cut from the same profile. Copy the full Sculta
// section between each pair of stations, reusing the matching joint.
function cheeks(slats,width){
 const geometry=component('stem'),positions=[],uv=[],p=geometry.attributes.position;
 for(const z of [-.102,-width+.102])for(const [j,slat] of slats.entries()){
  const {x,step,left,right}=slat;
  for(let i=0;i<p.count;i++){
   // Adjacent stations share one section of the same plywood side.
   // Keep the outside caps only, never two hidden walls at each slat.
   const end=geometry.attributes.normal.getX(i);
   if(end<-.99&&j>0||end>.99&&j<slats.length-1)continue;
   const k=p.getX(i)+.5,u=x+(k-.5)*step,h=p.getY(i)<0?.093:(k?right:left)-.031;
   positions.push(u,h,z+p.getZ(i)*.025);
   uv.push(u,h);
  }
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.deleteAttribute('normal');geometry.computeVertexNormals();
 geometry.name='Sculta · stem · plywood cheeks';
 const panel=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0x9a663f,roughness:.7}));
 panel.castShadow=panel.receiveShadow=true;
 panel.name='Фигурные боковины';panel.userData.skipDensity=true;
 return panel;
}

export function loungerModule(seat){
 const table=loungerBoards(seat),{width:w,centre,front,nx,nz}=seat;
 const group=new T.Group();
 group.name='Лежак у воды';
 group.rotation.y=Math.atan2(-nx,-nz);
 group.position.set(nx*front,0,nz*front);
 group.userData.kind='lounger';
 group.userData.purpose='pool';
 group.userData.centre=centre;
 const geo=component('stock',.055,.031,1,.002);
 // Each board spans the seat in its own local Z direction. Keep the
 // fibres on the wood when this unit rotates to a different free bay.
 const p=geo.attributes.position,grain=[];
 for(let i=0;i<p.count;i++)grain.push(p.getX(i)-p.getY(i),p.getZ(i));
 geo.setAttribute('uv',new T.Float32BufferAttribute(grain,2));
 geo.userData.grainUV=true;
 const boards=new T.InstancedMesh(geo,new T.MeshStandardMaterial({roughness:.76}),table.length);
 const matrix=new T.Matrix4(),vec=new T.Vector3(),palette=[0xe9c28a,0xd7ae76,0xe2bb80,0xe0b476,0xe9bc7a];
 boards.name='Рейки по контуру купола';
 boards.castShadow=boards.receiveShadow=true;boards.userData.finish='WOOD';
 table.forEach(({x,left,right,angle,start,end},i)=>{
  const length=end-start;
  // Rotate about the top arris. A constant shadow joint remains between
  // adjacent slats where the inclination changes at the backrest.
  matrix.makeRotationZ(angle).scale(vec.set(1/Math.cos(angle),1,length));
  matrix.setPosition(x+.0155*Math.sin(angle),(left+right)*.5-.0155*Math.cos(angle),-(start+end)/2);
  boards.setMatrixAt(i,matrix);
  boards.setColorAt(i,new T.Color(palette[i*7%5]));
 });
 group.add(boards,cheeks(table,w));
 const k=props('Нижняя рама и подголовник');
 for(const x of [-.805,.04,.805]){
  k.part('stem',0x342d23,x,.0465,-w/2,.095,.093,w-.134);
  k.part('stock',0x714931,x,.128,-w/2,.061,.07,w-.226);
 }
 k.part('stem',0x62412a,0,.123,-.141,1.81,.036,.052);
 k.part('stem',0xffd69a,0,.104,-.141,1.788,.005,.012,0,0,0,'glow');
 const x=.792,slope=Math.atan((relaxAt(x+.104)-relaxAt(x-.104))/.208);
 // A removable textile bolster on two narrow straps, clear at both ends.
 const y=relaxAt(x),px=x-.05*Math.sin(slope),py=y+.05*Math.cos(slope);
 k.part('upholstery',0xe8ddbe,px,py,-w/2,.227,.098,.492,0,0,slope);
 for(const side of [-1,1]){
  const z=-w/2+side*.159;
  k.part('upholstery',0x8c4a26,px,py,z,.231,.102,.026,0,0,slope);
  k.part('upholstery',0xc08c4f,px,py,z,.234,.104,.005,0,0,slope);
 }
 const base=k.build();
 for(const child of base.children){
  if(child.geometry.name.endsWith('upholstery')){
   child.userData.finish='FABRIC';child.name='Съёмный подголовник';
  }
 }
 group.add(base);
 return group;
}
