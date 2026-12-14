import * as T from 'three';
import {component} from './model-details.js';

// Vehicle space is Y up, nose along +Z. One batch per optical finish.
// The same lofts and Sculta stock feed scripts/sculta-car.mjs offline.
const sage=0x9ca994,black=0x191f21,rubber=0x25282b,alloy=0xc6cbcd;
const sides=[-1,1],axles=[-1.4,1.4],pi=Math.PI;
const v=a=>new T.Vector3(...a);
const formats={
 enamel:{metalness:.48,roughness:.27,envMapIntensity:1.55},
 rubber:{roughness:.88},
 metal:{metalness:.72,roughness:.33,envMapIntensity:1.45},
 lens:{roughness:.19,metalness:.18},
 glazing:{roughness:.095,metalness:.25,transparent:true,opacity:.59,depthWrite:false,envMapIntensity:1.8}
};

export function gardenCar(){
 const car=new T.Group();
 car.name='Универсал';
 const buffers=new Map();
 function add(finish,color,g){
  let b=buffers.get(finish);
  if(!b)buffers.set(finish,b={positions:[],normals:[],colors:[]});
  const c=new T.Color(color);
  if(!g.attributes.normal)g.computeVertexNormals();
  const {position,normal}=g.attributes;
  for(let i=0;i<(g.index?.count??position.count);i++){
   const j=g.index?g.index.getX(i):i;
   b.positions.push(position.getX(j),position.getY(j),position.getZ(j));
   b.normals.push(normal.getX(j),normal.getY(j),normal.getZ(j));
   b.colors.push(c.r,c.g,c.b);
  }
  g.dispose();
 }
 function box(finish,color,p,size,angle=[0,0,0],profile){
  const g=profile?component(profile,...size):new T.BoxGeometry(...size);
  g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...angle)));
  add(finish,color,g.translate(...p));
 }
 function rod(finish,color,a,b,r){
  const dir=v(b).sub(v(a)),mid=v(a).lerp(v(b),.5);
  const g=new T.CylinderGeometry(r,r,dir.length(),6,1,true);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
  add(finish,color,g.translate(...mid.toArray()));
 }
 function sheet(finish,color,rows,flip=false){
  const g=new T.BufferGeometry(),indices=[],n=rows[0].length;
  g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3));
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<n-1;j++){
   const a=i*n+j,b=a+n;
   indices.push(a,a+1,b,b,a+1,b+1);
  }
  g.setIndex(flip?indices.reverse():indices);
  add(finish,color,g);
 }
 // Shell sections follow the tyre recesses, narrow at both ends and
 // taper down to the grille. Leave the wheel wells physically open.
 const sections=[-2.31,-2.27,-2.18,-2,-.68,0,.65,1.98,2.14,2.25,2.31];
 const arc=Array.from({length:15},(_,i)=>pi*i/14);
 for(const z of axles)for(const a of arc)sections.push(z+.418*Math.cos(a));
 sections.sort((a,b)=>a-b);
 const width=z=>.932-.17*Math.max(0,Math.abs(z)-1.96)**1.4-.14*Math.max(0,Math.abs(z)-2.15);
 const belt=z=>1.067-.045*z-.13*Math.max(0,z-1.8);
 const shell=sections.map(z=>{
  const x=width(z),h=belt(z),d=Math.abs(Math.abs(z)-1.4);
  const low=d>.419?.275:.355+Math.sqrt(Math.max(0,.418**2-d*d));
  const edge=[[x-.035,low,z],[x,low+.036,z],[x,h-.109,z],[x-.014,h-.043,z],[x-.058,h,z],[x-.22,h+.016,z]];
  return [...edge,[0,h+.029,z],...edge.slice().reverse().map(([x,y,z])=>[-x,y,z])];
 });
 sheet('enamel',sage,shell);
 for(const sign of sides){
  const z=sign*2.31,h=belt(z);
  box('enamel',sage,[0,(h+.27)/2,z-sign*.047],[1.73,h-.27,.101],[],'stock');
  box('rubber',black,[0,.36,2.205*sign],[1.815,.256,.268],[],'stock');
  box('metal',0x737b7b,[0,.273,2.295*sign],[1.28,.101,.105],[],'stock');
  box('rubber',0x0d1113,[0,.412,2.34*sign],[1.16,.11,.015]);
  box('metal',0xdfdfd9,[0,.574,sign*2.338],[.482,.104,.019]);
  box('lens',0x284977,[sign*-.22,.574,sign*2.348],[.034,.095,.002]);
  for(const x of [-.187,.187])box('rubber',black,[x,.608,sign*2.348],[.009,.009,.002]);
  box('rubber',black,[sign*.92,.332,0],[.094,.157,1.98],[],'stock');
  box('metal',0x68706d,[sign*.967,.314,0],[.012,.045,1.86]);
  for(const z of axles){
   const lip=arc.map(t=>[.383,.394,.435,.47].map((r,i)=>[sign*[.691,.957,.957,.929][i],.355+r*Math.sin(t),z+r*Math.cos(t)]));
   sheet('rubber',rubber,lip,sign<0);
   for(const side of sides){
    box('rubber',rubber,[sign*.921,.329,z+side*.43],[.075,.114,.079]);
   }
   wheel(sign,z);
  }
 }
 box('rubber',black,[0,.726,2.318],[1.018,.307,.037],[],'stock');
 for(let i=-2;i<=2;i++)box('metal',0x474e51,[0,.726+i*.048,2.339],[.944,.011,.007]);
 box('metal',alloy,[0,.885,2.326],[1.504,.014,.014]);
 box('rubber',black,[0,.858,-2.32],[1.585,.115,.019]);
 box('lens',0x971f20,[0,.875,-2.332],[1.57,.026,.008]);
 for(const s of sides){
  box('lens',0x445159,[s*.683,.786,2.319],[.341,.143,.044],[],'stock');
  box('lens',0xf3f6e8,[s*.68,.837,2.345],[.309,.022,.009]);
  for(const dx of [-.055,.046])box('metal',alloy,[s*(.68+dx),.772,2.344],[.074,.058,.01]);
  box('lens',0xba2321,[s*.751,.91,-2.32],[.184,.312,.046],[],'stock');
  box('lens',0xffd8ab,[s*.751,.901,-2.344],[.148,.033,.011]);
  box('lens',0xd38438,[s*.844,.787,2.326],[.017,.082,.035]);
 }
 box('rubber',black,[0,.372,0],[1.35,.312,4.43]);
 box('rubber',0x292d2e,[0,1.089,-.58],[1.75,.066,2.94]);
 // A continuous wrap of tinted glazing. The A and D pillars terminate
 // exactly on the same roof and belt points as their adjacent panes.
 const xAt=t=>.878-.155*t;
 const yAt=(z,t)=>T.MathUtils.lerp(belt(z)+.017,1.595,t);
 const stations=[[-2.15,-1.827],[-1.152,-1.262],[-.186,-.246],[1.114,.324]];
 const windowPoint=(s,k,t)=>{const z=T.MathUtils.lerp(...stations[k],t);return [s*xAt(t),yAt(z,t),z]};
 for(const s of sides){
  const base=stations.map((_,k)=>windowPoint(s,k,0)),top=stations.map((_,k)=>windowPoint(s,k,1));
  sheet('glazing',0x344c55,[base,top],s>0);
  for(let k=0;k<4;k++){
   const end=k===0||k===3;
   rod(end?'enamel':'rubber',end?sage:black,base[k],top[k],end?.045:.037);
   if(k<3){
    rod('rubber',black,base[k],base[k+1],.023);
    rod('metal',alloy,top[k],top[k+1],.018);
   }
  }
  for(const z of [-1.124,-.194,.986]){
   const y=Math.abs(z)>.8?.825:.375;
   rod('rubber',black,[s*.933,y,z],[s*.934,belt(z)-.087,z],.005);
  }
  for(const z of [-.928,.068]){
   box('rubber',black,[s*.933,belt(z)-.111,z],[.021,.04,.183],[],'stock');
   box('enamel',sage,[s*.95,belt(z)-.102,z],[.022,.028,.157],[],'stock');
  }
  rod('rubber',black,[s*.845,1.062,.817],[s*1.006,1.173,.805],.021);
  box('enamel',sage,[s*1.001,1.172,.811],[.19,.102,.107],[],'upholstery');
  box('metal',0x94a2a3,[s*1.001,1.172,.756],[.146,.074,.009]);
  for(const z of [-.094,-.919]){
   const p=s*.413;
   box('rubber',0x473d35,[p,1.234,z],[.573,.407,.151],[-.165,0,0],'upholstery');
   box('rubber',0x675341,[p,1.477,z-.033],[.286,.162,.126],[],'upholstery');
  }
 }
 for(const k of [0,3]){
  const ends=[-1,1].map(s=>[windowPoint(s,k,0),windowPoint(s,k,1)]);
  sheet('glazing',0x3f555b,ends,k===3);
  rod('rubber',black,ends[0][0],ends[1][0],.017);
 }
 // Wipers follow the raked windscreen rather than the horizontal hood.
 for(const x of [-.43,.25]){
  rod('rubber',black,[x-.221,1.058,1.095],[x+.138,1.087,1.054],.009);
  rod('rubber',black,[x-.261,1.085,1.053],[x+.312,1.102,1.03],.009);
 }
 box('rubber',black,[0,1.51,.371],[.233,.074,.042],[],'stock');
 box('rubber',black,[0,1.113,.78],[1.582,.128,.402],[],'upholstery');
 add('rubber',black,new T.TorusGeometry(.164,.019,6,24).rotateX(-.436).translate(-.401,1.242,.479));
 box('enamel',sage,[0,1.611,-.747],[1.525,.101,2.328],[],'upholstery');
 box('rubber',black,[0,1.553,-1.882],[1.346,.033,.181],[],'stock');
 box('lens',0xa01816,[0,1.554,-1.976],[.563,.017,.007]);
 // Roof rails, recessed feet, two crossbars and a slim luggage basket.
 for(const s of sides){
  for(const z of [-1.482,.024])box('rubber',black,[s*.597,1.691,z],[.078,.075,.167],[],'stock');
  box('metal',0x525b60,[s*.597,1.729,-.723],[.047,.048,1.887],[],'stock');
  for(const y of [1.804,1.91])rod('rubber',black,[s*.507,y,-1.524],[s*.507,y,.033],.014);
  for(const z of [-1.524,-.752,.033])rod('rubber',black,[s*.507,1.804,z],[s*.507,1.91,z],.013);
 }
 for(const z of [-1.524,.033])rod('rubber',black,[-.507,1.91,z],[.507,1.91,z],.014);
 for(const z of [-1.32,-.188])box('rubber',black,[0,1.765,z],[1.355,.036,.059]);
 for(let i=-4;i<=4;i++)box('rubber',black,[i*.115,1.805,-.744],[.035,.023,1.54]);
 function wheel(s,z){
  const hub=.355;
  const rings=[[.692,.227],[.692,.309],[.713,.345],[.745,.355],[.88,.355],[.909,.345],[.929,.309],[.935,.236],[.916,.22]];
  const tyre=Array.from({length:33},(_,i)=>rings.map(([x,r])=>[s*x,hub+r*Math.cos(i*pi/16),z+r*Math.sin(i*pi/16)]));
  sheet('rubber',rubber,tyre,s<0);
  const disc=(color,x,r,length)=>add('metal',color,new T.CylinderGeometry(r,r,length,24).rotateZ(pi/2).translate(s*x,hub,z));
  disc(0x393e41,.822,.236,.191);
  disc(0x7d8384,.918,.174,.008);
  disc(0x282e2f,.942,.058,.039);
  for(const [x,r,thickness,color] of [[.941,.226,.011,alloy],[.934,.291,.004,0x35383a]]){
   add('metal',color,new T.TorusGeometry(r,thickness,5,28).rotateY(pi/2).translate(s*x,hub,z));
  }
  for(let i=0;i<6;i++)for(const offset of [-.12,.12]){
   const t=i*pi/3+offset;
   box('metal',alloy,[s*.941,hub+.136*Math.cos(t),z+.136*Math.sin(t)],[.016,.181,.022],[t+offset*.59,0,0]);
  }
 }
 for(const [name,b] of buffers){
  const g=new T.BufferGeometry();
  for(const [key,data] of [['position',b.positions],['normal',b.normals],['color',b.colors]])g.setAttribute(key,new T.Float32BufferAttribute(data,3));
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,...formats[name]});
  const mesh=new T.Mesh(g,material);
  mesh.name='wagon-'+name;mesh.castShadow=!material.transparent;mesh.receiveShadow=true;
  car.add(mesh);
 }
 return car;
}
