// Linear small-displacement 3D frame elements. Euler-Bernoulli by default;
// optional Ay/Az effective shear areas enable Timoshenko shear flexibility. SI:
// coordinates m, E/G Pa, A m², I/J m⁴, nodal forces N/Nm, UDL N/m.
// Joints share all six DOFs (ideal rigid joints). Supports prescribe zero DOFs.
// No releases, P-Delta, material failure or artificial regularization.
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
function fail(code,error){throw Object.assign(new Error(error),{code});}
function element(m,nodes){
 if(!Number.isInteger(m.a)||!Number.isInteger(m.b)||m.a<0||m.b<0||m.a>=nodes.length||m.b>=nodes.length||m.a===m.b)
  fail('input','Invalid member connectivity');
 for(const name of ['E','G','A','Iy','Iz','J'])if(!(Number.isFinite(m[name])&&m[name]>0))fail('input','Invalid positive section property: '+name);
 for(const name of ['Ay','Az'])if(m[name]!=null&&!(Number.isFinite(m[name])&&m[name]>0))fail('input','Invalid effective shear area: '+name);
 const v=nodes[m.b].map((x,i)=>x-nodes[m.a][i]),L=Math.hypot(...v);
 if(!(L>1e-9))fail('input','Member length must exceed 1e-9 m');
 if(!vec(m.side,3))fail('input','Member side axis must be a finite three-vector');
 const x=v.map(v=>v/L),projection=dot(m.side,x),raw=m.side.map((v,i)=>v-projection*x[i]),norm=Math.hypot(...raw);
 if(!(norm>1e-10*Math.max(1,Math.hypot(...m.side))))fail('input','Member side axis is parallel to its length');
 const y=raw.map(v=>v/norm),z=cross(x,y),basis=[x,y,z];
 const k=new Float64Array(144),f=new Float64Array(12),T=new Float64Array(144);
 const pair=(i,j,c)=>{k[i*12+i]+=c;k[j*12+j]+=c;k[i*12+j]-=c;k[j*12+i]-=c;};
 pair(0,6,m.E*m.A/L);pair(3,9,m.G*m.J/L);
 const bend=(ids,EI,sign,shearArea)=>{
  const phi=shearArea==null?0:12*EI/(m.G*shearArea*L**2),factor=1/(1+phi);
  const a=12*EI/L**3*factor,b=sign*6*EI/L**2*factor,c=(4+phi)*EI/L*factor,d=(2-phi)*EI/L*factor;
  const values=[[a,b,-a,b],[b,c,-b,d],[-a,-b,a,-b],[b,d,-b,c]];
  ids.forEach((r,i)=>ids.forEach((s,j)=>{k[r*12+s]+=values[i][j];}));
 };
 bend([1,5,7,11],m.E*m.Iz,1,m.Ay);bend([2,4,8,10],m.E*m.Iy,-1,m.Az);
 for(let block=0;block<4;block++)for(let i=0;i<3;i++)for(let j=0;j<3;j++)T[(block*3+i)*12+block*3+j]=basis[i][j];
 const globalLoad=m.q??[0,0,0];if(!vec(globalLoad,3))fail('input','Invalid distributed load');
 const q=basis.map(axis=>dot(axis,globalLoad));
 for(let i=0;i<3;i++)f[i]=f[i+6]=q[i]*L/2;
 f[5]=q[1]*L*L/12;f[11]=-f[5];f[4]=-q[2]*L*L/12;f[10]=-f[4];
 const temp=new Float64Array(144),globalK=new Float64Array(144),globalF=new Float64Array(12);
 for(let i=0;i<12;i++)for(let j=0;j<12;j++){
  let s=0;for(let p=0;p<12;p++)s+=k[i*12+p]*T[p*12+j];temp[i*12+j]=s;
 }
 for(let i=0;i<12;i++){
  for(let p=0;p<12;p++)globalF[i]+=T[p*12+i]*f[p];
  for(let j=0;j<12;j++){let s=0;for(let p=0;p<12;p++)s+=T[p*12+i]*temp[p*12+j];globalK[i*12+j]=s;}
 }
 const ids=Array.from({length:12},(_,i)=>(i<6?m.a:m.b)*6+i%6);
 return {k,f,T,globalK,globalF,ids,length:L,basis,localLoad:q};
}

// Diagonally scaled Cholesky deliberately rejects near-singular matrices.
// It never patches a mechanism with small springs or suppressed DOFs.
function cholesky(K,free,size){
 const n=free.length,scale=new Float64Array(n),matrix=new Float64Array(n*n);
 for(let i=0;i<n;i++){
  const diag=K[free[i]*size+free[i]];
  if(!(diag>0&&Number.isFinite(diag)))fail('unstable','Unrestrained or disconnected degree of freedom');
  scale[i]=Math.sqrt(diag);
 }
 for(let i=0;i<n;i++)for(let j=0;j<=i;j++)matrix[i*n+j]=K[free[i]*size+free[j]]/(scale[i]*scale[j]);
 let smallestPivot=1;
 for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
  let s=matrix[i*n+j];
  const ir=i*n,jr=j*n;
  for(let p=0;p<j;p++)s-=matrix[ir+p]*matrix[jr+p];
  if(i===j){
   if(!(s>1e-10&&Number.isFinite(s)))fail('unstable','Singular or ill-conditioned stiffness: restraint or connectivity must be reviewed');
   smallestPivot=Math.min(smallestPivot,s);matrix[ir+j]=Math.sqrt(s);
  }else matrix[ir+j]=s/matrix[jr+j];
 }
 return {matrix,scale,smallestPivot};
}
function substitute({matrix,scale},F,free){
 const n=free.length,solution=new Float64Array(n);
 for(let i=0;i<n;i++){let s=F[free[i]]/scale[i];for(let j=0;j<i;j++)s-=matrix[i*n+j]*solution[j];solution[i]=s/matrix[i*n+i];}
 for(let i=n-1;i>=0;i--){let s=solution[i];for(let j=i+1;j<n;j++)s-=matrix[j*n+i]*solution[j];solution[i]=s/matrix[i*n+i];}
 for(let i=0;i<n;i++)solution[i]/=scale[i];
 return solution;
}
function failure(error){return {ok:false,code:error.code??'input',error:error.message};}

// The returned object owns one factorization. It can solve multiple load cases
// without retaining anything in global state. Member UDL overrides are global.
export function prepareFrame({nodes,members,supports=[]}={}){
 try{
  if(!Array.isArray(nodes)||!nodes.length||!nodes.every(p=>vec(p,3))||!Array.isArray(members)||!members.length)
   fail('input','Finite nodes and at least one member are required');
  if(!Array.isArray(supports)||supports.length>nodes.length)fail('input','Supports must be indexed by node');
  const size=nodes.length*6;
  if(size>2400)fail('limit','Frame exceeds 2400 total degrees of freedom');
  const constrained=new Uint8Array(size),free=[];
  for(let i=0;i<nodes.length;i++){
   if(supports[i]!=null&&(!Array.isArray(supports[i])||supports[i].length!==6||!supports[i].every(v=>typeof v==='boolean')))
    fail('input','Each support must have six Boolean components');
   for(let j=0;j<6;j++){
    constrained[i*6+j]=supports[i]?.[j]?1:0;
    if(!constrained[i*6+j])free.push(i*6+j);
   }
  }
  if(free.length>1800)fail('limit','Frame exceeds 1800 free degrees of freedom');
  const elements=members.map(m=>element(m,nodes)),K=new Float64Array(size*size);
  for(const e of elements)for(let i=0;i<12;i++){
   const gi=e.ids[i];for(let j=0;j<12;j++)K[gi*size+e.ids[j]]+=e.globalK[i*12+j];
  }
  if(!K.every(Number.isFinite))fail('input','Stiffness overflow');
  const factor=cholesky(K,free,size);
  const solve=({loads=[],memberLoads}={})=>{
   try{
    if(!Array.isArray(loads)||loads.length>nodes.length)fail('input','Loads must be indexed by node');
    if(memberLoads!=null&&(!Array.isArray(memberLoads)||memberLoads.length>members.length))fail('input','Member loads must be indexed by member');
    const F=new Float64Array(size),equivalent=[],localLoads=[];
    for(let i=0;i<nodes.length;i++){
     if(loads[i]!=null&&!vec(loads[i],6))fail('input','Each nodal load must have six finite components');
     for(let j=0;j<6;j++)F[i*6+j]=loads[i]?.[j]??0;
    }
    for(const [index,e] of elements.entries()){
     const override=memberLoads?.[index];
     if(override!=null&&!vec(override,3))fail('input','Invalid distributed load');
     const q=override?e.basis.map(axis=>dot(axis,override)):e.localLoad;
     const L=e.length,f=new Float64Array(12);
     for(let i=0;i<3;i++)f[i]=f[i+6]=q[i]*L/2;
     f[5]=q[1]*L*L/12;f[11]=-f[5];f[4]=-q[2]*L*L/12;f[10]=-f[4];
     for(let i=0;i<12;i++)for(let p=0;p<12;p++)F[e.ids[i]]+=e.T[p*12+i]*f[p];
     equivalent.push(f);localLoads.push(q);
    }
    if(!F.every(Number.isFinite))fail('input','Load overflow');
    const solution=substitute(factor,F,free),u=new Float64Array(size),r=new Float64Array(size);
    free.forEach((d,i)=>{u[d]=solution[i];});
    let residualNorm=0,loadNorm=0;
    for(let i=0;i<size;i++){
     let v=-F[i];for(let j=0;j<size;j++)v+=K[i*size+j]*u[j];r[i]=v;
     if(!constrained[i])residualNorm=Math.max(residualNorm,Math.abs(v));
     loadNorm=Math.max(loadNorm,Math.abs(F[i]));
    }
    const residual=residualNorm/Math.max(1,loadNorm);
    if(!u.every(Number.isFinite)||!Number.isFinite(residual)||residual>1e-7)fail('convergence','Equilibrium residual exceeds tolerance');
    const memberForces=elements.map((e,index)=>{
     const d=new Float64Array(12),end=new Float64Array(12);
     for(let i=0;i<12;i++)for(let j=0;j<12;j++)d[i]+=e.T[i*12+j]*u[e.ids[j]];
     for(let i=0;i<12;i++){end[i]=-equivalent[index][i];for(let j=0;j<12;j++)end[i]+=e.k[i*12+j]*d[j];}
     return {local:Array.from(end),localDisplacements:Array.from(d),localLoad:localLoads[index],length:e.length,basis:e.basis};
    });
    const rows=v=>Array.from({length:nodes.length},(_,i)=>Array.from(v.slice(i*6,i*6+6)));
    return {ok:true,displacements:rows(u),reactions:rows(r),memberForces,residual,smallestPivot:factor.smallestPivot,freeDofs:free.length};
   }catch(error){return failure(error);}
  };
  return {ok:true,solve,freeDofs:free.length,smallestPivot:factor.smallestPivot};
 }catch(error){return failure(error);}
}

export function solveFrame(spec={}){
 const prepared=prepareFrame(spec);
 return prepared.ok?prepared.solve({loads:spec.loads}):prepared;
}
