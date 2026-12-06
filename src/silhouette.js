// Same axonometric projection and facet colours as the preset gallery.
function project([x,y,z]) {
  return [.89*x-.456*z, .19*x+.37*z-.91*y, .415*x+.416*y+.81*z];
}

export function silhouette(faces) {
  const visible=[];
  for(const face of faces){
    const [nx,ny,nz]=project(face.n);
    if(nz<=0)continue;
    const points=face.p.map(project);
    const depth=points.reduce((sum,p)=>sum+p[2],0)/points.length;
    const tone=Math.max(0,Math.min(3,Math.floor(1.6-nx-1.65*ny)));
    visible.push({points,depth,tone});
  }
  const points=visible.flatMap(f=>f.points);
  if(!points.length)return null;
  const bounds=[0,1].map(i=>{
    const values=points.map(p=>p[i]);
    return [Math.min(...values),Math.max(...values)];
  });
  const [[left,right],[top,bottom]]=bounds;
  return {faces:visible.sort((a,b)=>a.depth-b.depth),x:(left+right)/2,y:(top+bottom)/2,
    scale:Math.min(108/(right-left),63/(bottom-top))};
}
