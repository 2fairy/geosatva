import * as T from './three-runtime.js';
import {component} from './model-details.js';
import {props} from './site-props.js';
import {capsule,paper,ash,reed,ink,enamel,vermillion} from './space-capsule.js';
import {spanAt} from './space-contours.js';
import {counterTop} from './space-zones.js';
import {teaPlan,boardStations} from './space-tea-plan.js';
export {teaPlan};

// Scribe a Sculta blank station by station. Keep the original cap
// triangles only at the two exposed ends to avoid internal seam faces.
function boardMesh(stock,board,color){
 const {shape,lo,hi}=board,zs=boardStations(shape.map(p=>p[1]));
 const a=stock.attributes.position,points=[],uv=[];
 for(let i=1;i<zs.length;i++){
  const ends=[zs[i-1],zs[i]],limits=ends.map(z=>spanAt(shape,1,z));
  for(let j=0;j<a.count;j+=3){
   const z=a.getZ(j);
   if(z===a.getZ(j+1)&&z===a.getZ(j+2)&&(z<0?i>1:i<zs.length-1))continue;
   for(let k=j;k<j+3;k++){
    const end=Number(a.getZ(k)>0),x=limits[end][Number(a.getX(k)>0)];
    points.push(x,a.getY(k)>0?hi:lo,ends[end]);
    uv.push(x,ends[end]);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.computeVertexNormals();g.name='Sculta · stem · scribed';
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.63}));
 mesh.castShadow=mesh.receiveShadow=true;
 mesh.name=hi===counterTop?'Чайная столешница':'Полка чайной секции';
 mesh.userData.finish=hi===counterTop?'STONE':'WOOD';
 return mesh;
}

// A side-handled pot, a cup of tea, a tea scoop and a saucer on a
// removable wood tray. Its footprint is checked as a single unit.
function service(kit,s,x,z,y,w){
 const clay=0x465755,ivory=0xeee1c8,tea=0x774017,walnut=0x77482d;
 const round=(color,u,v,h,r,d,rx=0,rz=0)=>kit.part('barrel',color,s*(x+u),y+h,z+v,r,d,r,rx,0,s*rz);
 const strip=(color,u,v,h,b,d,t)=>kit.part('stock',color,s*(x+u),y+h,z+v,b,d,t);
 strip(walnut,0,0,.006,w,.012,.40);
 for(const side of [-1,1])strip(reed,side*(w/2-.004),0,.017,.008,.01,.40);
 const pot=(color,h,r,d)=>round(color,-.018,-.078,h,r,d);
 pot(ink,.017,.041,.010);
 pot(clay,.028,.052,.012);
 pot(clay,.066,.059,.064);
 pot(clay,.105,.052,.014);
 pot(ink,.115,.046,.006);
 pot(clay,.121,.043,.006);
 pot(reed,.131,.011,.014);
 round(walnut,.057,-.078,.076,.013,.067,0,-1.34);
 round(clay,-.018,-.15,.079,.014,.078,-.86);
 round(ink,-.018,-.18,.105,.009,.002,-.86);
 // The inner glaze and the drink sit inside the visible cream rim.
 round(reed,-.02,.083,.018,.062,.012);
 round(ivory,-.02,.083,.029,.029,.01);
 round(ivory,-.02,.083,.063,.042,.058);
 round(tea,-.02,.083,.0926,.036,.0012);
 strip(ash,.056,.084,.015,.008,.006,.136);
 round(ash,.056,.146,.021,.014,.006);
}

export function spaceTea(plan){
 const root=new T.Group(),q=teaPlan(plan);
 root.name='Чайная секция у ската';
 if(!q)return root;
 const {s,boards,inner,a,b,mid,depth}=q;
 const modern=capsule(plan),oak=modern?ash:0xb38358,edge=modern?reed:0x935e38;
 const top=modern?paper:0xe9d8bd,stock=component('stem');
 for(const board of boards)root.add(boardMesh(stock,board,board.hi===counterTop?top:oak));
 stock.dispose();
 const kit=props('Чай и посуда');
 const x=inner+.037,w=depth-.037,u=x+w/2;
 const plank=(color,at,y,z,width,h,d)=>kit.part('stem',color,s*at,y,z,width,h,d);
 // Side panels are interrupted at each board, and rest on recessed feet.
 for(const z of [a+.11,b-.162]){
  let y=0;
  for(const {lo,hi} of boards){
   plank(y?edge:ink,u,(y+lo)/2,z,y?w:w-.04,lo-y,.018);
   y=hi;
  }
 }
 // Narrow edge lipping under the stone follows the same two mitres.
 const rail=[[inner+.064,a],[inner,a+.064],[inner,b-.132],[inner+.132,b]];
 for(let i=1;i<rail.length;i++){
  const [x0,z0]=rail[i-1],[x1,z1]=rail[i],angle=Math.atan2(s*(x1-x0),z1-z0);
  kit.part('stock',edge,s*((x0+x1)/2+.012),.862,(z0+z1)/2,
   .006,.012,Math.hypot(x1-x0,z1-z0)-.006,0,angle);
 }
 const length=b-a-.296;
 plank(ink,x+.008,.848,mid-.026,.016,.04,length);
 kit.part('stem',0xffd69f,s*(x+.021),.85,mid-.026,.008,.006,length-.018,0,0,0,'glow');
 // Sled basket on the bottom shelf, folded cloths and two labelled tins.
 const center=mid-.026;
 plank(0x75634c,u,.204,center,w-.031,.202,length-.034);
 for(let i=0;i<8;i++)plank(i%2?edge:oak,x+.009,.116+i*.025,center,.013,.021,length-.024);
 plank(ink,x+.001,.268,center,.004,.016,.105);
 for(let i=0;i<3;i++)kit.part('upholstery',[enamel,0xeee1c7,0xb59c78][i],
  s*u,.419+i*.066,center+(i-1)*.005,w-.016,.066,Math.min(length-.04,.32));
 for(const side of [-1,1]){
  const h=side<0?.132:.161,z=center+side*.074;
  kit.part('barrel',side<0?enamel:vermillion,s*u,.656+h/2,z,.05,h,.05);
  kit.part('barrel',ink,s*u,.666+h,z,.052,.020,.052);
  plank(paper,u-.05,.656+h*.57,z,.003,.043,.034);
 }
 const trayWidth=Math.min(.274,w);
 service(kit,s,x+trayWidth/2,mid,counterTop,trayWidth);
 root.add(kit.build());
 root.userData.area=q.area;
 root.updateMatrixWorld(true);
 return root;
}
