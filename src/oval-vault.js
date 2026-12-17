// Polar courses on a half-ellipsoid. Both axes pass through the crown.
// Stitch in order of chord normals: in the unit sphere this chooses the
// supporting diagonal of each strip. Affine scaling preserves convexity.
export function ovalVault(rows){
 const panels=[],tau=2*Math.PI;
 let upper;
 for(let j=1;j<=rows;j++){
  const t=j*Math.PI/(2*rows),r=Math.sin(t),y=j===rows?0:Math.cos(t);
  const count=4*Math.max(2,Math.round((rows-1)*r));
  // Offset alternate courses by half a bay so the entrance is centred on
  // a complete eave chord and the profile stays symmetric in both axes.
  const shift=(rows-j)%2?0:-.5;
  const points=Array.from({length:count},(_,i)=>{
   const a=tau*(i+shift)/count;
   return [r*Math.cos(a),y,r*Math.sin(a)];
  });
  const lower={count,points,at:i=>points[i%count],next:i=>(i+shift+.5)/count};
  if(!upper){
   const apex=[0,1,0];
   for(let i=0;i<count;i++)panels.push([apex,lower.at(i),lower.at(i+1)]);
  }else{
   let i=0,k=0;
   while(i<upper.count||k<count){
    const a=upper.at(i),b=lower.at(k);
    if(k===count||i<upper.count&&upper.next(i)<lower.next(k))panels.push([a,b,upper.at(++i)]);
    else panels.push([a,b,lower.at(++k)]);
   }
  }
  upper=lower;
 }
 return {panels,floor:upper.points};
}
