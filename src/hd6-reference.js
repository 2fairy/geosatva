import {add,cross,dist,dot,mean,mul,sub,unit} from './geometry.js';
import {sphericalGoldberg3} from './modular-shell.js';

const pairs=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
const sides=p=>pairs(p).map(([a,b])=>dist(a,b));
const ringKey=p=>p.map(x=>Math.round(x*1e8)).join('/');
const isRegular=p=>Math.max(...sides(p))-Math.min(...sides(p))<1e-7;
const split=(p,y)=>pairs(p).flatMap(([a,b])=>[
 ...(a[1]>=y?[a]:[]),
 ...((a[1]<y)!==(b[1]<y)?[[a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]),y,a[2]+(b[2]-a[2])*(y-a[1])/(b[1]-a[1])]]:[])
]);

export const hd6Sources=[
 ['Общий вид и слои основания','1–3'],
 ['Сваи, обвязка, лаги и распорки','4–7'],
 ['Черновой пол и карты реза','8–12'],
 ['Стартовый брус, маркировка и нижний ряд кассет','13–18'],
 ['Половинки И, К, Л и их рёбра','19–25'],
 ['Панели А, Б, В, вставки Ж1 и Ж2','26–33'],
 ['Вход Г1/2, Д1/2, Е1/2, М1/2, металл и доски','34–58'],
 ['Козырёк Н, О, П, Р, С и его рёбра','59–69']
];

const subfloorBoards=18;
const boardWidth=.161,gap=.005;
export const hd6Finish=[
 {name:'Пенофол',depth:.002},
 {name:'Пеноплекс',depth:.05},
 {name:'Алюминиевая плёнка',depth:.001},
 {name:'Бетонная стяжка с тёплым полом',depth:.05}
];

export function hd6Reference(){
 const sphere=sphericalGoldberg3();
 const blankB=sphere.find(p=>p.length===6&&isRegular(p));
 const scale=.837/sides(blankB)[0];
 // Scale matches the outer line of Б on page 28. The lower cut is fixed
 // by the 403 mm short side of И, then checked against К and Л.
 const lowerB=sphere.find(p=>p.length===6&&isRegular(p)&&split(p,-.182).filter(q=>q[1]===-.182).length===2);
 const leg=y=>Math.min(...sides(split(lowerB,y)))*scale;
 let lo=-.19,hi=-.17;
 for(let i=0;i<45;i++){const y=(lo+hi)/2;if(leg(y)>.403)lo=y;else hi=y}
 const cut=(lo+hi)/2,c=Math.cos(Math.PI/10),s=Math.sin(Math.PI/10);
 // +Z is the entrance axis of the inside view on page 14.
 const map=([x,y,z])=>[(z*c-x*s)*scale,Math.abs(y-cut)<1e-10?0:(y-cut)*scale,(x*c+z*s)*scale];
 const panels=sphere.flatMap((p,i)=>{
  const raw=split(p,cut);
  if(raw.length<3)return [];
  const ring=raw.map(map).reverse(),centre=mean(ring);
  const family=p.length===5?'А':isRegular(p)?'Б':'В';
  const base=ring.filter(p=>p[1]===0);
  const type=base.length===2&&family==='Б'?'И':family;
  const n=unit(cross(sub(ring[1],ring[0]),sub(ring[2],ring[0])));
  return [{id:i+1,family,type,p:ring,n,base,centre}];
 });
 // К and Л differ by handedness measured along the lower edge.
 for(const panel of panels.filter(p=>p.base.length===2&&p.family==='В')){
  const [a,b]=panel.base,[u]=panel.p.filter(p=>p[1]!==0).sort((a,b)=>a[1]-b[1]);
  const first=dist(a,u)<dist(b,u);
  const aBeforeB=dot(cross(a,b),[0,1,0])>0;
  panel.type=first===aBeforeB?'К':'Л';
 }
 const groundMap=new Map(panels.flatMap(p=>p.base).map(p=>[ringKey(p),p]));
 const rim=[...groundMap.values()].sort((a,b)=>Math.atan2(a[0],a[2])-Math.atan2(b[0],b[2]));
 const sectionHeight=.403;
 const entry=houseEntry(panels,sectionHeight);
 const belt=panels.filter(p=>p.base.length===2&&!entry.removed.has(p)).map(p=>basePanel(p.type+'1',p.base,sectionHeight));
 const inner=1.253,outer=3.0255;
 const pilePlan=[[inner,outer],[outer,inner],[outer,-inner],[inner,-outer],[-inner,-outer],[-outer,-inner],[-outer,inner],[-inner,outer]];
 const piles=pilePlan.map(([x,z])=>({x,z,central:false})).concat({x:0,z:0,central:true});
 const sequences=['Д','А','Б','В','А','Б','В','А','Б','В','А','Б','В','А','Г'];
 // Each trace uses the cut lengths and handed angles from pages 9 and 11.
 const profiles={
  А:[1.405,77.9,77.9],Б:[1.387,77.9,78.2],В:[1.387,78.2,78.0],
  Г:[1.380,76.5,79.6],Д:[1.381,79.6,76.5]
 };
 const fullAngle=sequences.reduce((sum,type)=>sum+180-profiles[type][1]-profiles[type][2],0);
 const slope=a=>1/Math.tan(a*Math.PI/180);
 const radial=a=>[Math.sin(a),0,Math.cos(a)];
 const joists=[];
 let angle=0;
 const subfloor=sequences.flatMap((type,i)=>{
  const [length,angA,angB]=profiles[type];
  // The drawing rounds angles to tenths. Distribute the closure correction.
  const wedge=(180-angA-angB)*360/fullAngle;
  const first=slope(angA),last=slope(180-angA-wedge);
  const apex=length/(first+last);
  const outer=radial(angle*Math.PI/180);
  const inward=mul(radial((angle+90-angA)*Math.PI/180),-1);
  const axis=cross([0,1,0],mul(inward,-1));
  const p=(u,v)=>add(mul(axis,u-first*apex),mul(inward,v-apex));
  const lag=i===0?3.237:type==='Б'?3.269:type==='В'?3.268:3.272;
  joists.push({a:mul(outer,.14),b:mul(outer,.14+lag),length:lag});
  angle+=wedge;
  return Array.from({length:subfloorBoards},(_,row)=>{
   const a=row*(boardWidth+gap),b=a+boardWidth;
   return {type,sector:i+1,row:subfloorBoards-row,p:[
    p(a*first,a),p(length-a*last,a),p(length-b*last,b),p(b*first,b)
   ]};
  });
 });
 return {scale,cut,panels:panels.filter(p=>!entry.removed.has(p)),rim,belt,piles,joists,subfloor,sectionHeight,entry};
}

const towards=(a,b,length)=>add(a,mul(unit(sub(b,a)),length));
const basePanel=(type,p,depth)=>({type,p:[...p,...p.toReversed().map(q=>[q[0],q[1]-depth,q[2]])]});

function houseEntry(panels,depth){
 const removed=new Set([panels.find(p=>p.family==='Б'&&!p.base.length&&p.centre[2]>3.2)]);
 const modules=[],hinges=[],threshold=[];
 let crest;
 for(const sign of [-1,1]){
  const suffix=sign<0?'1':'2';
  const onSide=f=>sign*f.centre[0]>0;
  const g=panels.find(f=>onSide(f)&&f.family==='В'&&!f.base.length&&Math.abs(f.centre[0])<1&&f.centre[2]>2.6&&f.centre[1]>2);
  const j=panels.find(f=>onSide(f)&&f.family==='В'&&!f.base.length&&Math.abs(f.centre[0])>1&&Math.abs(f.centre[0])<1.6&&f.centre[2]>2.9);
  const e=panels.find(f=>onSide(f)&&f.base.length===2&&Math.abs(f.centre[0])<1&&f.centre[2]>3.1);
  [g,j,e].forEach(f=>removed.add(f));
  const clipped=g.p.reduce((a,b)=>a[1]<b[1]?a:b);
  const gFace=g.p.filter(p=>p!==clipped);
  const jFace=j.p.filter(p=>Math.abs(p[0])>1);
  const top=jFace.reduce((a,b)=>a[1]>b[1]?a:b);
  const low=jFace.reduce((a,b)=>a[1]<b[1]?a:b);
  const [gBottom,gTop]=gFace.filter(p=>Math.abs(p[0])<.001).sort((a,b)=>a[1]-b[1]);
  const topJamb=towards(top,gBottom,.543);
  const dNormal=unit(cross(sub(topJamb,top),sub(low,top)));
  const dDiagonal=dist(topJamb,low),along=(.702**2+dDiagonal**2-1.569**2)/(2*dDiagonal);
  const dAxis=unit(sub(topJamb,low)),dOrtho=cross(dNormal,dAxis);
  const lowJamb=add(low,add(mul(dAxis,along),mul(dOrtho,-sign*Math.sign(dOrtho[0])*Math.sqrt(.702**2-along**2))));
  const outerFoot=e.base.reduce((a,b)=>Math.abs(a[0])>Math.abs(b[0])?a:b);
  const eNormal=cross(sub(lowJamb,low),sub(outerFoot,low));
  const eBase=unit(cross(eNormal,[0,1,0]));
  const innerFoot=add(outerFoot,mul(eBase,-sign*Math.sign(eBase[0])*.652));
  modules.push({type:'Г'+suffix,p:gFace},{type:'Ж'+suffix,p:jFace},
   {type:'Д'+suffix,p:[top,topJamb,lowJamb,low]},{type:'Е'+suffix,p:[low,lowJamb,innerFoot,outerFoot]},
   basePanel('М'+suffix,[outerFoot,innerFoot],depth));
  crest=gTop;
  hinges.push({top:gFace.find(p=>Math.abs(p[0]-top[0])<1e-6&&p[1]>top[1]+.5),low:jFace.filter(p=>p[1]>1.45&&p!==top)[0]});
  threshold.push({top:topJamb,foot:innerFoot});
 }
 const x=.8525,r=1.648,shoulder=hinges[1].top;
 // Intersection of the two dimensioned diagonal spheres with the front corner plane.
 const circle=(p)=>[p[1],p[2],Math.sqrt(r*r-(x-p[0])**2)];
 const [a,b]=[circle(crest),circle(shoulder)];
 const dy=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dy,dz);
 const along=(d*d+a[2]**2-b[2]**2)/(2*d),height=Math.sqrt(a[2]**2-along**2);
 const candidates=[-1,1].map(s=>[x,a[0]+(along*dy-s*height*dz)/d,a[1]+(along*dz+s*height*dy)/d]);
 const right=candidates.sort((a,b)=>b[2]-a[2])[0],left=[-right[0],right[1],right[2]];
 const [l,h]=hinges;
 const canopy=[
  {type:'Н',p:[l.low,l.top,left]},{type:'О',p:[l.top,crest,left]},
  {type:'П',p:[crest,left,right]},{type:'Р',p:[crest,h.top,right]},{type:'С',p:[h.top,h.low,right]}
 ];
 return {removed,modules,canopy,threshold};
}

