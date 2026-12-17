import * as T from './three-runtime.js';
import {props} from './site-props.js';
import {component} from './model-details.js';
import {saunaHook} from './space-sauna-plan.js';

// Fold a single linen square between the hook and its four loose corners.
// The two visible sides share the same hem and the same warp coordinates.
function linen(){
 const geo=component('stem'),p=geo.attributes.position;
 const vertices=[],uv=[],colours=[],natural=new T.Color(0xe4d6b8),stripe=new T.Color(0x918672);
 const face=[];
 for(let i=0;i<p.count;i+=3){
  if([0,1,2].some(j=>p.getZ(i+j)<.49))continue;
  for(let k=i;k<i+3;k++)face.push([p.getX(k)+.5,.5-p.getY(k)]);
 }
 const cuts=[0,.029,.087,.17,.306,.51,.725,.887,.92,.926,.932,.967,.975,.982,.997,1];
 const tau=Math.PI*2;
 for(let row=1;row<cuts.length;row++)for(let j=0;j<40;j++)for(const [a,b] of face){
  const u=(j+a)/20-1,f=cuts[row-1+b],g=Math.pow(f,.69);
  const t=u*tau*2.7+.55*Math.sin(u*3+f*3)+.21*Math.sin(u*11-f*4);
  const corner=1.-.235*Math.abs(u+.12)-.052*Math.sin(6*u)-.015*Math.sin(t);
  const x=(.009+.166*g)*u+.008*Math.sin(f*7)+.0045*g*Math.sin(3*t);
  const y=1.913-1.19*f*corner;
  const z=.059+(.005+.019*g)*(Math.cos(t)+.23*Math.sin(2*t+.45))+.008*Math.sin(f*3.1+u*2);
  vertices.push(x,y,z);
  uv.push((u+1)*.5,f);
  const c=[10,13].includes(row)?stripe:natural;
  colours.push(c.r,c.g,c.b);
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
 geo.deleteAttribute('normal');geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.88}));
 mesh.name='Полотенце на крючке';
 mesh.castShadow=mesh.receiveShadow=true;
 mesh.userData.finish='FABRIC';mesh.userData.skipDensity=true;
 return mesh;
}

export function saunaLinen(s){
 const hook=saunaHook(s);
 if(!hook)return null;
 const propset=props('Ниша у парной'),{part}=propset;
 const brass=0xb88a4a,bronze=0x9b6838;
 const peg=(shape,u,v,d,r,h,tone)=>part(shape,tone,u,v,d,r,h,r,Math.PI/2,0,0,'metal');
 peg('rivet',0,1.926,.004,.024,.021,bronze);
 peg('rivet',0,1.926,.05,.0075,.083,brass);
 peg('barrel',0,1.926,.091,.013,.012,brass);
 for(const side of [-1,1])part('rivet',0xd8c6a9,.004*side,1.923,.061,.002,.031,.002,0,0,.285*side);
 // The body and the handle stay in the 124 mm return of a fixed panel.
 part('bathPitcher',brass,-.017,.109,.068,.052,.218,.052,0,0,0,'metal');
 const h=new T.CubicBezierCurve3(new T.Vector3(.006,.176,.068),new T.Vector3(.089,.223,.068),
  new T.Vector3(.068,.102,.068),new T.Vector3(.032,.068,.068));
 const points=h.getPoints(12);
 for(let i=1;i<points.length;i++){
  const p=points[i-1],q=points[i],mid=p.clone().lerp(q,.5);
  part('rivet',brass,mid.x,mid.y,mid.z,.0039,p.distanceTo(q)+.0023,.0039,0,0,Math.atan2(p.x-q.x,q.y-p.y),'metal');
 }
 part('rivet',bronze,-.017,.009,.068,.032,.006,.032,0,0,0,'metal');
 const group=propset.build();
 group.position.set(hook.x,0,hook.z);group.add(linen());
 return group;
}
