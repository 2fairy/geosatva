// Polynomials use ascending coefficients and a dimensionless t in [0,1].
// Recursive derivative isolation finds sign changes between stationary points
// and retains repeated roots at those points. This is floating-point isolation,
// not an exact-arithmetic proof; roots are refined to <1e-12 in t.
export const polyValue=(p,t)=>p.reduceRight((s,c)=>s*t+c,0);
export const derivative=p=>p.slice(1).map((v,i)=>v*(i+1));
export function addPolynomial(a,b){
 return Array.from({length:Math.max(a.length,b.length)},(_,i)=>(a[i]??0)+(b[i]??0));
}
export function multiplyPolynomial(a,b){
 const result=Array(a.length+b.length-1).fill(0);
 a.forEach((v,i)=>b.forEach((w,j)=>{result[i+j]+=v*w;}));return result;
}
export function uniqueStations(values){
 return values.filter(t=>Number.isFinite(t)&&t>=0&&t<=1).sort((a,b)=>a-b).filter((t,i,all)=>!i||t-all[i-1]>1e-10);
}
export function polynomialRoots(coefficients){
 const p=[...coefficients];while(p.length>1&&p.at(-1)===0)p.pop();
 const scale=Math.max(...p.map(Math.abs));
 if(!Number.isFinite(scale))throw new Error('Non-finite polynomial');
 if(!scale||p.length<2)return [];
 const normalized=p.map(v=>v/scale);
 if(p.length===2){const t=-normalized[0]/normalized[1];return t>=0&&t<=1?[t]:[];}
 const boundaries=uniqueStations([0,...polynomialRoots(derivative(normalized)),1]),roots=[];
 for(const t of boundaries)if(Math.abs(polyValue(normalized,t))<1e-12)roots.push(t);
 for(let i=1;i<boundaries.length;i++){
  let a=boundaries[i-1],b=boundaries[i],fa=polyValue(normalized,a),fb=polyValue(normalized,b);
  if(fa===0||fb===0||Math.sign(fa)===Math.sign(fb))continue;
  for(let step=0;step<60&&b-a>1e-13;step++){
   const middle=(a+b)/2,fm=polyValue(normalized,middle);
   if(fm===0){a=b=middle;break;}
   if(Math.sign(fm)===Math.sign(fa)){a=middle;fa=fm;}else{b=middle;fb=fm;}
  }
  roots.push((a+b)/2);
 }
 return uniqueStations(roots);
}
export function normStations(components){
 const squared=components.map(p=>multiplyPolynomial(p,p)).reduce(addPolynomial,[0]);
 return polynomialRoots(derivative(squared));
}
// Absolute-value stress is piecewise quadratic. Include its sign boundaries
// and the derivative roots of every branch, including both axial resistances.
export function stressStations(N,My,Mz,{A,Wy,Wz,fc,ft,fm}){
 const candidates=[...polynomialRoots(N),...polynomialRoots(My),...polynomialRoots(Mz)];
 for(const resistance of [fc,ft])for(const sn of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){
  const p=[N.map(v=>sn*v/(A*resistance)),My.map(v=>sy*v/(Wy*fm)),Mz.map(v=>sz*v/(Wz*fm))].reduce(addPolynomial,[0]);
  candidates.push(...polynomialRoots(derivative(p)));
 }
 return uniqueStations(candidates);
}
