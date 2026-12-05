// Minimum physical distance between two disjoint ground outlines in the XZ plane.
// The depth control is travel along a chosen direction, so it need not equal this gap.
export function groundGap(a,b){
 if(!a||!b||a.dir==='top'||b.dir==='top'||Math.abs(a.y-b.y)>1e-7)return null;
 const world=d=>d.local.floor.map(([x,,z])=>[x+d.x,z+d.z]);
 const A=world(a),B=world(b);let gap=Infinity;
 for(const [p,q] of [[A,B],[B,A]])for(const v of p)for(let i=0;i<q.length;i++){
  const u=q[i],w=q[(i+1)%q.length],x=w[0]-u[0],z=w[1]-u[1];
  const t=Math.max(0,Math.min(1,((v[0]-u[0])*x+(v[1]-u[1])*z)/(x*x+z*z||1)));
  gap=Math.min(gap,Math.hypot(v[0]-u[0]-t*x,v[1]-u[1]-t*z));
 }
 return Number.isFinite(gap)?gap:null;
}
export function railProblem(r){
 return !r.solid.valid||!r.fit||!!r.clashes.length||!!r.noContact||
   [r.solid.endAContact,r.solid.endBContact].some(end=>end?.contactArea===0);
}
