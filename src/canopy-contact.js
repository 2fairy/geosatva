import {add,sub,mul,cross,unit,dot} from './geometry.js';

// The facade is a piecewise surface in the entrance's local XY plane.
// A plane may only cut stock where its actual triangle covers the stock.
// Extending every facet indefinitely would cut across neighbouring folds.
export function canopySeat(faces,cut,half,clip){
 const origin=cut.local([0,0,0])[2];
 const outward=[[1,0,0],[0,0,1]].map(p=>cut.local(p)[2]-origin);
 const axis=[outward[0],0,outward[1]],wall=[];
 for(const face of faces){
  if(face.bottom)continue;
  const [a,...rest]=face.p;
  for(let i=1;i<rest.length;i++){
   const p=[a,rest[i-1],rest[i]],normal=cross(sub(p[1],a),sub(p[2],a));
   if(dot(normal,axis)<1e-9)continue;
   const n=unit(normal),local=p.map(cut.local);
   if(local.every(q=>q[2]<(cut.depthRange?.[0]??-1.85)-1.2))continue;
   const edges=p.map((v,j)=>{
    const inward=unit(cross(axis,sub(p[(j+1)%3],v)));
    return q=>dot(inward,sub(q,v));
   });
   wall.push({edges,n,dist:q=>dot(n,sub(q,a))});
  }
 }
 return (body,ends)=>{
  for(const {edges,n,dist} of wall){
   const points=body.flat();
   if(points.every(p=>dist(p)>=-1e-7)||edges.some(f=>points.every(p=>f(p)<-1e-7)))continue;
   const crosses=body.some(face=>{
    let poly=face;
    for(const f of edges){poly=clip(poly,f);if(!poly.length)return false}
    return poly.some(p=>dist(p)<-1e-7);
   });
   if(!crosses)continue;
   // The forbidden prism satisfies dist < 0 and all edge tests >= 0.
   // Tilting the cut about a boundary by subtracting k * edge (k >= 0)
   // still removes that prism, without continuing the cut past the fold.
   const limits=ends.map(dist);
   if(Math.min(...limits)<-1e-7){
    let best=null;
    for(const edge of edges){
     const d=ends.map(edge);
     let k=0;
     for(let i=0;i<2;i++)if(d[i]<-1e-8)k=Math.max(k,(limits[i]-.002)/d[i]);
     if(!k||limits.some((x,i)=>x-k*d[i]<-1e-7))continue;
     const plane=p=>dist(p)-k*edge(p);
     if(!best||k<best.k)best={k,plane};
    }
    if(best){body=half(body,best.plane);continue}
   }
   // Keep a bearing face even on a steep fold where a whole short return
   // would otherwise lie behind the skin. Shift only along the door normal.
   const depths=points.map(dist),reach=Math.max(...depths);
   if(reach<=1e-7){
    const shift=mul(axis,-(Math.min(...depths)+reach)/(2*dot(n,axis)));
    body=body.map(face=>face.map(p=>add(p,shift)));
   }
   body=half(body,dist);
  }
  return body;
 };
}
