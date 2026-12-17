import * as T from './three-runtime.js';
import {component} from './model-details.js';

// A shared, closed Sculta blank. Subdivide its six panels before draping.
// Boundary vertices belong to both panels, including the hem and underside.
const blank=component('stem');
const directions=[];
for(let i=0;i<blank.attributes.normal.count;i+=3){
 const n=new T.Vector3().fromBufferAttribute(blank.attributes.normal,i).toArray();
 const k=n.findIndex(a=>Math.abs(a)>.99);
 if(!directions.some(q=>q.k===k&&q.side===Math.sign(n[k])))
  directions.push({k,side:Math.sign(n[k])});
}
blank.dispose();

function textile(name,color,counts,shape){
 const pos=[],index=[],nodes=new Map();
 function at(ijk){
  const [i,j,k]=ijk;
  const key=i+(counts[0]+1)*(j+k*(counts[1]+1));
  if(!nodes.has(key)){
   nodes.set(key,nodes.size);
   pos.push(...shape(i/counts[0]-.5,j/counts[1]-.5,k/counts[2]-.5));
  }
  return nodes.get(key);
 }
 for(const {k,side} of directions){
  const u=(k+1)%3,v=(k+2)%3;
  function vertex(i,j){
   const q=[0,0,0];q[k]=side>0?counts[k]:0;q[u]=i;q[v]=j;
   return at(q);
  }
  for(let i=0;i<counts[u];i++)for(let j=0;j<counts[v];j++){
   const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i+1,j+1),d=vertex(i,j+1);
   if(side>0)index.push(a,b,d,b,c,d);
   else index.push(a,d,b,b,d,c);
  }
 }
 const g=new T.BufferGeometry();
 g.setIndex(index);
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.computeVertexNormals();g.name='Sculta · '+name;
 const item=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.9}));
 item.castShadow=item.receiveShadow=true;
 item.name=name;item.userData.finish='FABRIC';
 return item;
}

// A slightly pinched seam and a depression where the filling is compressed.
// Dimensions are in metres and the local origin is at the cushion centre.
export function pillow(w,h,d,color,phase=0){
 return textile('Подушка',color,[26,6,16],(x,y,z)=>{
  const u=2*x,v=2*z,s=1-u*u,t=1-v*v,edge=Math.max(Math.abs(u),Math.abs(v));
  const fullness=.16+.84*Math.pow(s*t,.53);
  const wrinkle=Math.sin(23*u+phase+5*v)*Math.sin(7*v-2*u);
  const rim=.025*(1-4*y*y);
  return [x*w*(1-rim-.045*v*v+.013*Math.sin(6*v+phase)),
   h*(y*fullness+.024*wrinkle*edge-.065*Math.exp(-6*(u*u+v*v))),
   z*d*(1-rim-.056*u*u+.035*Math.cos(8*u+phase))];
 });
}

// The quilt and the runner share the same fold field and therefore remain
// nested on either side of the mattress. Leave the nominal bed box intact.
export function bedding(w,d,seed,sideClearance=0){
 const group=new T.Group();
 const a=(seed%181)/29;
 const ripple=(x,z)=>.013*Math.sin(19*x+2*z+a)+.0065*Math.sin(47*x+Math.sin(8*z)-a)
  +.004*Math.cos(86*x-3*z)+.011*Math.sin(6*z+4*x+Math.cos(6*x));
 function cover(name,color,start,end,width,lift,thick,detail){
  const obj=textile(name,color,[64,2,detail?14:38],(u,v,t)=>{
   const x=u*width,z=start+(end-start)*(t+.5)+.011*Math.sin(10*x+4*t+a);
   const roll=Math.pow(Math.abs(2*u),10);
   const foot=Math.pow(Math.max(0,(z-.76)/.23),3);
   const fold=ripple(x,z)+.035*Math.exp(-((z+.36)**2)/.003);
   const rim=Math.max(roll,Math.pow(Math.abs(t*2),12));
   const y=.061+lift+fold-.044*roll-.033*foot+v*thick*(1-.64*rim);
   return [x*(1+.004*Math.sin(12*z)),y,z];
  });
  group.add(obj);
 }
 cover('Стёганое одеяло',0xd6c6b3,-d/2+.5,d/2-.022,w-.018,0,.066,false);
 cover('Отворот',0xf3ebdb,-d/2+.49,-d/2+.685,w-.032,.045,.024,true);
 cover('Вязаный плед',0x776451,d/2-.65,d/2-.018,w-.016,.051,.035,true);
 cover('Шерстяная дорожка',0xb47d4d,d/2-.36,d/2-.09,w-.014,.078,.023,true);
 // A recessed bedside pocket takes a strip away from the head, not the quilt.
 const head=w-2*sideClearance;
 for(const side of w<1.1?[0]:[-1,1]){
  for(let i=0;i<3;i++){
   const cushion=pillow(head*(side===0?(i===2?.52:.79):i===2?.29:.46),[.155,.17,.19][i],[.42,.395,.32][i],
    [0xf3ebe2,0xdfd5c7,side>0?0xb38050:0x8c5f3d][i],a+i+side);
   cushion.position.set(side*head*(i===2?.16:.236),[.095,.185,.207][i],-d/2+[.274,.31,.486][i]);
   cushion.rotation.set([.17,.49,.84][i],side*.064,side*.038);
   group.add(cushion);
  }
 }
 return group;
}
