import {dist,sub,dot,cross,mag,unit} from './geometry.js';
// Node merging is by Euclidean distance in metres, not rounded bucket identity.
const eps=1e-6;
export function structuralModel(m,config={}){
 const nodes=[],members=[],issues=[];
 const node=p=>{let i=nodes.findIndex(q=>dist(p,q)<=eps);if(i<0){i=nodes.length;nodes.push([...p])}return i};
 if(m.strictPanels?.complete===false)issues.push('open-shell');
 const rails=m.rails?.rails??[];
 if(!rails.length)issues.push('no-members');
 if(m.postStudy?.posts?.length)issues.push('posts');
 if(rails.some(r=>r.bundle))issues.push('built-up');
 if(rails.some(r=>r.solid?.limitedSection||r.solid?.sectionWidthLoss>1e-6))issues.push('trimmed-section');
 const v=m.rails?.validation;
 if(v&&(v.clashes||v.invalid||v.noContact||v.unsupportedEnds))issues.push('geometry');
 for(const r of rails){
  if(![...r.a,...r.b,r.width,r.depth].every(Number.isFinite)||dist(r.a,r.b)<eps){issues.push('degenerate');continue}
  // The largest guaranteed inscribed rectangle excludes the bevel cap.
  const h=r.remaining??r.depth;
  if(!(h>0)){issues.push('section');continue}
  members.push({a:node(r.a),b:node(r.b),side:r.frame.side,width:r.width,depth:h,blankDepth:r.depth,scale:r.scale??1,edgewise:!!r.edgewise,index:r.index,
   surface:0,projected:0,windX:0,windZ:0});
 }
 // Face loads go to boundary members by length. This is a declared tributary
 // approximation, not an FE shell or an assumed structural diaphragm.
 for(const f of m.faces){
  if(f.bottom)continue;
  let area=0;for(let i=2;i<f.p.length;i++)area+=mag(cross(sub(f.p[i-1],f.p[0]),sub(f.p[i],f.p[0])))/2;
  const boundary=members.filter(r=>{
   const a=nodes[r.a],b=nodes[r.b];
   return f.p.some((p,i)=>{const q=f.p[(i+1)%f.p.length],d=sub(q,p),l=mag(d);if(l<eps)return false;const u=unit(d);
    return [a,b].every(v=>{const t=dot(sub(v,p),u);return t>=-eps&&t<=l+eps&&mag(cross(sub(v,p),u))<=eps});
   });
  });
  const length=boundary.reduce((s,r)=>s+dist(nodes[r.a],nodes[r.b]),0);
  if(!(length>eps)){issues.push('load-path');continue}
  for(const r of boundary){const fraction=dist(nodes[r.a],nodes[r.b])/length;
   r.surface+=area*fraction;r.projected+=area*Math.max(0,f.n[1])*fraction;
   r.windX+=area*Math.abs(f.n[0])*fraction/2;r.windZ+=area*Math.abs(f.n[2])*fraction/2;
  }
 }
 const supports=nodes.map(p=>[Math.abs(p[1])<=eps,Math.abs(p[1])<=eps,Math.abs(p[1])<=eps,false,false,false]);
 if(!supports.some(s=>s[0]))issues.push('no-support');
 const reached=new Set(supports.flatMap((s,i)=>s[0]?[i]:[]));let changed=true;
 while(changed){changed=false;for(const r of members)if(reached.has(r.a)!==reached.has(r.b)){reached.add(r.a);reached.add(r.b);changed=true}}
 if(reached.size!==nodes.length)issues.push('disconnected');
 const accessory=config.accessories;
 const extras=!!m.opening||!!(accessory&&(accessory.canopy||accessory.vestibule||(accessory.opening?accessory.opening!=='none':accessory.entry&&accessory.entry!=='none')));
 return {nodes,members,supports,issues:[...new Set(issues)],extras,stock:{width:config.stock?.width??95,depth:config.stock?.depth??45},
  height:m.dim?.h??Math.max(0,...nodes.map(p=>p[1])),span:Math.max(m.dim?.w??0,m.dim?.l??0)};
}
