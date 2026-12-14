// Rank of axial compatibility matrix, dimensionless unit directions.
// This diagnoses infinitesimal mechanisms of the PIN-JOINTED idealisation;
// it does not predict the real stiffness of timber fasteners or shell panels.
export function pinnedMechanisms({nodes,members,supports}){
 const dofs=nodes.map((_,i)=>[0,1,2].map(k=>supports[i]?.[k]?-1:0));let n=0;
 for(const row of dofs)for(let k=0;k<3;k++)if(row[k]===0)row[k]=n++;
 if(n>1500||members.length>1500)return null;
 const rows=members.map(r=>{
  const row=new Float64Array(n),v=nodes[r.b].map((x,i)=>x-nodes[r.a][i]),L=Math.hypot(...v);
  for(let k=0;k<3;k++){if(dofs[r.a][k]>=0)row[dofs[r.a][k]]=-v[k]/L;if(dofs[r.b][k]>=0)row[dofs[r.b][k]]=v[k]/L}
  return row;
 });
 let rank=0;
 for(let col=0;col<n&&rank<rows.length;col++){
  let pivot=rank;for(let i=rank+1;i<rows.length;i++)if(Math.abs(rows[i][col])>Math.abs(rows[pivot][col]))pivot=i;
  if(Math.abs(rows[pivot][col])<1e-9)continue;
  [rows[rank],rows[pivot]]=[rows[pivot],rows[rank]];
  const p=rows[rank],v=p[col];for(let j=col;j<n;j++)p[j]/=v;
  for(let i=rank+1;i<rows.length;i++){const f=rows[i][col];if(Math.abs(f)<1e-12)continue;for(let j=col;j<n;j++)rows[i][j]-=f*p[j]}
  rank++;
 }
 return {freeDofs:n,rank,mechanisms:n-rank};
}
