import {cross,dist,dot,sub,unit} from './geometry.js';
import {basis} from './sheets.js';
import {foldStudy} from './panel-stock.js';

const turn=([x,y],[a,b],[c,d])=>(a-x)*(d-y)-(b-y)*(c-x);
function chain(points){
 const out=[];
 for(const point of points){
  while(out.length>=2&&turn(out.at(-2),out.at(-1),point)<=0)out.pop();
  out.push(point);
 }
 return out.slice(0,-1);
}

// A minimum enclosing strip has one boundary along a convex hull edge.
// Recompute the hull and the best orientation for the blank with tabs.
function stripWidth(points){
 const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const hull=chain(sorted).concat(chain(sorted.reverse()));
 let width=Infinity;
 for(const [i,b] of hull.entries()){
  const a=hull.at(i-1);
  let extent=0;
  for(const p of hull)extent=Math.max(extent,turn(a,b,p));
  width=Math.min(width,extent/Math.hypot(b[0]-a[0],b[1]-a[1]));
 }
 return width*1000;
}

// Ordered contours in metres. Only the area stays in m². Folded is the
// estimated strip for the 20/30 mm sketch, without bend or cutting allowances.
export function stripStudy(p,n){
 const normal=unit(n),project=basis(normal),toPlane=a=>project(sub(a,p[0]));
 const flat=p.map(toPlane);
 const area=flat.reduce((sum,b,i)=>sum+turn(flat[0],flat.at(i-1),b),0)/2;
 if(!(Math.abs(area)>1e-12)||flat.some(q=>Math.abs(q[2])>1e-7))
  throw new RangeError('Для замера полосы нужен плоский контур ненулевой площади');
 const ring=area<0?p.slice().reverse():p;
 let span=0;
 const edges=ring.map((a,i)=>{
  for(let j=0;j<i;j++)span=Math.max(span,dist(a,ring[j]));
  const b=ring[(i+1)%ring.length],u=sub(a,ring.at(i-1)),v=sub(b,a);
  const angle=180-Math.atan2(dot(cross(u,v),normal),dot(u,v))*180/Math.PI;
  return {a,b,angle};
 });
 const tabs=foldStudy({edges,n:normal});
 return {width:stripWidth(flat),folded:tabs?stripWidth(tabs.flat().map(toPlane)):null,span:span*1000,area:Math.abs(area)};
}

// Caller selects the metal pieces. Compare before rounding for display.
export function stockSummary(panels){
 const scenarios=[1200,1250,1300].map(width=>({width,over:0,overFolded:0}));
 let maxWidth=0,maxFolded=null,unknown=0;
 for(const {p,n} of panels){
  const {width,folded}=stripStudy(p,n);
  maxWidth=Math.max(maxWidth,width);
  if(folded===null)unknown++;
  else maxFolded=Math.max(maxFolded??0,folded);
  for(const scenario of scenarios){
   if(width>scenario.width+1e-7)scenario.over++;
   if(folded!==null&&folded>scenario.width+1e-7)scenario.overFolded++;
  }
 }
 return {count:panels.length,maxWidth,maxFolded,unknown,scenarios};
}
