import {normStations,stressStations,uniqueStations} from './structural-extrema.js';
import {prepareFrame} from './structural-solver.js';
import {structuralSettings} from './structural-settings.js';
const norm=a=>Math.hypot(...a),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
export function rectangle(b,h){
 const a=Math.max(b,h),t=Math.min(b,h);
 return {A:b*h,Iy:b*h**3/12,Iz:h*b**3/12,J:a*t**3*(1/3-.21*(t/a)*(1-t**4/(12*a**4))),Wy:b*h*h/6,Wz:h*b*b/6};
}
export function analyseStructure(model,input,depth=model.stock.depth){
 const s=structuralSettings(input);
 if(model.issues.length)return {ok:false,issues:model.issues};
 const delta=depth-model.stock.depth;
 const members=model.members.map(r=>{
  const b=(r.width+(r.edgewise?delta*r.scale:0))/1000,h=(r.depth+(!r.edgewise?delta*r.scale:0))/1000;
  const grossB=(r.width+(r.edgewise?delta*r.scale:0))/1000,grossH=(r.blankDepth+(!r.edgewise?delta*r.scale:0))/1000;
  return {...r,...rectangle(b,h),Ay:5*b*h/6,Az:5*b*h/6,bSize:b,hSize:h,E:s.E*1e6,G:s.G*1e6,grossA:grossB*grossH};
 });
 if(members.some(r=>!(r.bSize>0&&r.hSize>0)))return {ok:false,issues:['section']};
 // Each is an explicit design envelope. No automatic claim of SP/EC combinations.
 const prepared=prepareFrame({nodes:model.nodes,members,supports:model.supports});
 if(!prepared.ok)return {ok:false,issues:[prepared.error??'solver']};
 const cases=[['gravity',1,0,0,0],['half-snow',1,0,0,1],['wind-x',0,1,0,0],['wind-minus-x',0,-1,0,0],['wind-z',0,0,1,0],['wind-minus-z',0,0,-1,0],['uplift',0,0,0,-1]];
 let utilisation=0,worst=null,maxDisplacement=0,maxLocalDeflection=0,maxMoment=0,maxUplift=0,maxResidual=0,maxEuler=0;
 const loadsSummary=[];
 for(const [name,snow,wx,wz,mode] of cases){
  const loaded=members.map(r=>{
   const a=model.nodes[r.a],b=model.nodes[r.b],L=norm(a.map((x,i)=>x-b[i]));
   const half=mode===1&&a[0]+b[0]<0?0:1;
   const dead=s.dead*1000*r.surface/L+s.density*9.81*r.grossA;
   const q=[wx*s.wind*1000*r.windX/L,
    mode===-1?s.wind*1000*r.projected/L:-(dead+snow*half*s.snow*1000*r.projected/L),wz*s.wind*1000*r.windZ/L];
   return {...r,q};
  });
  const solution=prepared.solve({memberLoads:loaded.map(r=>r.q)});
  if(!solution.ok)return {ok:false,issues:[solution.error??'solver']};
  maxResidual=Math.max(maxResidual,solution.residual);
  const total=[0,0,0];loaded.forEach((r,i)=>r.q.forEach((q,k)=>total[k]+=q*solution.memberForces[i].length));
  loadsSummary.push({name,total});
  maxDisplacement=Math.max(maxDisplacement,...solution.displacements.map(d=>norm(d.slice(0,3))));
  maxUplift=Math.max(maxUplift,...solution.reactions.map(r=>-r[1]));
  for(const [i,r] of loaded.entries()){
   const f=solution.memberForces[i],L=f.length,end=f.local,d=f.localDisplacements,q=f.localLoad;
   const critical=Math.PI**2*s.E05*1e6*Math.min(r.Iy,r.Iz)/L**2;
   // Locate stationary points of polynomial fields instead of sampling nine
   // stations: stress is piecewise quadratic and squared displacement degree 8.
   const nPolynomial=[-end[0],-q[0]*L];
   const myPolynomial=[end[4],end[2]*L,q[2]*L*L/2];
   const mzPolynomial=[end[5],-end[1]*L,-q[1]*L*L/2];
   const uxPolynomial=[d[0],-end[0]*L/(r.E*r.A),-q[0]*L*L/(2*r.E*r.A)];
   const uyPolynomial=[d[1],d[5]*L-end[1]*L/(r.G*r.Ay),
    -end[5]*L*L/(2*r.E*r.Iz)-q[1]*L*L/(2*r.G*r.Ay),end[1]*L**3/(6*r.E*r.Iz),q[1]*L**4/(24*r.E*r.Iz)];
   const uzPolynomial=[d[2],-d[4]*L-end[2]*L/(r.G*r.Az),
    end[4]*L*L/(2*r.E*r.Iy)-q[2]*L*L/(2*r.G*r.Az),end[2]*L**3/(6*r.E*r.Iy),q[2]*L**4/(24*r.E*r.Iy)];
   const relativeY=[0,uyPolynomial[1]-d[7]+d[1],...uyPolynomial.slice(2)];
   const relativeZ=[0,uzPolynomial[1]-d[8]+d[2],...uzPolynomial.slice(2)];
   const stations=uniqueStations([0,1,
    ...stressStations(nPolynomial,myPolynomial,mzPolynomial,{...r,fc:s.fc,ft:s.ft,fm:s.fm}),
    ...normStations([myPolynomial,mzPolynomial]),
    ...normStations([uxPolynomial,uyPolynomial,uzPolynomial]),
    ...normStations([relativeY,relativeZ])]);
   // Axial/Euler and transverse-shear norms attain maxima at an endpoint.
   for(const t of stations){
    const x=L*t;
    const N=-(end[0]+q[0]*x),Vy=end[1]+q[1]*x,Vz=end[2]+q[2]*x;
    const My=end[4]+end[2]*x+q[2]*x*x/2,Mz=end[5]-end[1]*x-q[1]*x*x/2;
    const compression=Math.max(0,-N),euler=compression/critical;
    const axial=Math.abs(N)/(r.A*(N<0?s.fc:s.ft)*1e6);
    // Euler member check is a screening bound, not a global buckling solve.
    const bend=(Math.abs(My)/r.Wy+Math.abs(Mz)/r.Wz)/(s.fm*1e6);
    const torsion=4.8*Math.abs(end[3])/(Math.max(r.bSize,r.hSize)*Math.min(r.bSize,r.hSize)**2);
    const shear=(1.5*Math.hypot(Vy,Vz)/r.A+torsion)/(s.fv*1e6);
    // Integrate the exact prismatic Timoshenko fields under constant q.
    const uy=d[1]+d[5]*x+(-end[5]*x*x/2+end[1]*x**3/6+q[1]*x**4/24)/(r.E*r.Iz)-(end[1]*x+q[1]*x*x/2)/(r.G*r.Ay);
    const uz=d[2]-d[4]*x+(end[4]*x*x/2+end[2]*x**3/6+q[2]*x**4/24)/(r.E*r.Iy)-(end[2]*x+q[2]*x*x/2)/(r.G*r.Az);
    const ux=d[0]-(end[0]*x+q[0]*x*x/2)/(r.E*r.A);
    maxDisplacement=Math.max(maxDisplacement,norm([ux,uy,uz]));
    const local=norm([uy-(d[1]*(1-t)+d[7]*t),uz-(d[2]*(1-t)+d[8]*t)]);
    maxLocalDeflection=Math.max(maxLocalDeflection,local);maxMoment=Math.max(maxMoment,Math.hypot(My,Mz));maxEuler=Math.max(maxEuler,euler);
    const ratios={stress:axial+bend,shear,euler,deflection:local/(L/s.limit)};
    for(const [kind,value] of Object.entries(ratios))if(value>utilisation){utilisation=value;worst={index:r.index,case:name,kind,value}}
   }
  }
 }
 const drift=maxDisplacement/(Math.max(model.height,1)/s.limit);
 if(drift>utilisation){utilisation=drift;worst={case:'envelope',kind:'drift',value:drift}}
 return {ok:true,width:model.stock.width,depth,utilisation,worst,maxDisplacement,maxLocalDeflection,maxMoment,maxUplift,maxResidual,maxEuler,loadsSummary,
  scope:'rigid-shell-linear',extras:model.extras};
}
export function sizeStructure(model,settings){
 const current=analyseStructure(model,settings);
 if(!current.ok)return {current,recommended:null};
 if(current.utilisation<=1)return {current,recommended:current};
 // Only increase the depth requested by the user; never silently thin a frame.
 const choices=[60,75,95,120,145,170,195,220,245,270,300].filter(x=>x>model.stock.depth);
 let lo=0,hi=choices.length-1,best=null,attempts=0;
 // A coarse-to-fine discrete search keeps the worker bounded. Each accepted
 // candidate is explicitly reanalysed; this is not a scaling-only estimate.
 while(lo<=hi&&attempts++<5){
  const mid=(lo+hi)>>1,result=analyseStructure(model,settings,choices[mid]);
  if(result.ok&&result.utilisation<=1){best=result;hi=mid-1}else lo=mid+1;
 }
 return {current,recommended:best};
}
