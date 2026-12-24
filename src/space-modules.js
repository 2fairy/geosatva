import {cutBox,spanAt} from './space-contours.js';
import {mirror} from './space-zones.js';
import {wardrobeWidth} from './space-wardrobe-plan.js';

// u is measured along the row. d is depth away from the visitor.
// Keep the rails and pull-outs on a common straight datum. Only the rear
// supports and foam follow the facets, so a flat guest bed still fits.
export function sofaRun(c,seatCm=0){
 const side=c.livingSide,across=!!c.frontSeat;
 const [line,,a,b]=across?[c.seatBox[2],c.seatBox[3],c.seatBox[0],c.seatBox[1]]:mirror(side,c.seatBox);
 const width=b-a,center=(a+b)/2;
 const count=Math.max(1,Math.round(width/(seatCm/100||.73))),pitch=width/count;
 const at=(u,d)=>across?[center-u,line+d]:[side*(line+d),center+side*u];
 const strip=cutBox(c.loungeShape,c.seatBox).map(([x,z])=>across?[center-x,z-line]:[side*(z-center),side*x-line]);
 const limit=u=>spanAt(strip,0,u)?.[1]??.56;
 const joints=Array.from({length:count+1},(_,i)=>(i-count/2)*pitch);
 const depth=joints.map(u=>Math.min(1.015,limit(u)-.028));
 // A long chord may cut a change in direction of the lining. Test every
 // intermediate vertex and pull both ends in by the largest excess.
 for(let i=0;i<count;i++){
  const l=joints[i],r=joints[i+1];
  let loss=0;
  for(const [u,d] of strip)if(u>l&&u<r&&d>.01){
   loss=Math.max(loss,depth[i]+(depth[i+1]-depth[i])*(u-l)/pitch-d+.028);
  }
  depth[i]-=loss;depth[i+1]-=loss;
 }
 // Limit mitre angles at the joints between detachable backrests.
 for(let i=1;i<=count;i++)depth[i]=Math.min(depth[i],depth[i-1]+pitch*.44);
 for(let i=count;i>0;i--)depth[i-1]=Math.min(depth[i-1],depth[i]+pitch*.44);
 const modules=[];
 for(let i=0;i<count;i++){
  const l=joints[i],r=joints[i+1],back=[depth[i],depth[i+1]];
  const edge=Math.min(.09,pitch*.105),slope=(back[1]-back[0])/pitch;
  const outline=[[l+.006,.019+edge],[l+.006+edge,.019],[r-.006-edge,.019],
   [r-.006,.019+edge],[r-.006,back[1]-.006*slope],[l+.006,back[0]+.006*slope]];
  // Two carcass cheeks (18 mm), side runners (13 mm each), 12 mm
  // drawer walls, front reveal and a shallow box for spare linen.
  const drawer=[pitch-.006-2*(.018+.013+.012),.424,.132];
  const litres=Math.floor(drawer.reduce((p,d)=>p*d,1000));
  modules.push({l,r,width:pitch,back,outline,shape:outline.map(p=>at(...p)),drawer,litres});
 }
 return {side,line,width,center,facing:across?'kitchen':'wall',modules,litres:modules.reduce((n,m)=>n+m.litres,0)};
}

// Fit a short straight runner to the closest chord of the actual wall.
// The carcass has no rear board. The usable shelf behind it is clipped
// to the lining, including the changing angles with height.
export function wardrobeRun(plan,side,box,clear,ring,bounds){
 const [minimum,,start,end]=mirror(side,box),height=2.01,depth=.655;
 const limit=Math.min(wardrobeWidth(plan.settings),end-start+.38);
 let best;
 for(const deg of [12,18,24,28,32,36,39,42,45,48,52,55]){
  const angle=deg*Math.PI/180,cs=Math.cos(angle),sn=Math.sin(angle);
  const rotate=([x,z])=>[z*cs-x*sn,x*cs+z*sn];
  const rim=ring.map(rotate);
  const world=([t,d])=>[side*(d*cs-t*sn),t*cs+d*sn];
  for(let n=Math.floor(limit*25);n>=19;n--){
   const length=n*.04;
   if(best&&length<best.length-.16)break;
   // Sweep the front inwards until every shelf, not just its centre,
   // fits. A second pass absorbs motion along the sloping end facet.
   const low=minimum*cs+start*sn+length*cs*sn;
   let front=low,margin;
   for(let j=0;j<4;j++){
    const t=(start-front*sn)/cs;
    const at=bounds(rim,0,t,t+length);
    if(!at){margin=-1;break}
    margin=at[1]-front-depth-.008;
    if(j===3||margin<-.00001||Math.abs(margin)<.003)break;
    front+=margin*.72;
   }
   if(margin<-.00001)continue;
   const t0=(start-front*sn)/cs,t1=t0+length;
   if(t1*cs+(front+depth)*sn>Math.max(...ring.map(q=>q[1]))-.002)continue;
   const at=bounds(rim,0,t0,t1);
   if(!at||at[1]<front+depth+.007)continue;
   // The deepest part must still be reachable through the open facade.
   const pockets=[t0,t1,(t0+t1)/2,...rim.filter(([t])=>t>t0&&t<t1).map(q=>q[0])];
   const gap=Math.max(...pockets.map(t=>spanAt(rim,0,t)[1]-front-depth));
   if(gap>.33)continue;
   const score=length-gap*.65-Math.max(0,margin)*.55;
   if(!best||score>best.score)best={score,side,angle,front,length,depth,t0,t1,gap,rotate,world};
   break;
  }
 }
 if(!best)return;
 const {angle,front,t0,t1,length,world,rotate,gap}=best;
 const inBand=ring=>cutBox(ring.map(([x,z])=>rotate([side*x,z])),[t0,t1,front,50]).map(world);
 const shape=inBand(plan.bands.counter),standing=inBand(plan.bands.standing);
 const main=[[t0,front],[t1,front],[t1,front+depth],[t0,front+depth]].map(world);
 const boundsOf=p=>{
  const xs=p.map(q=>q[0]),zs=p.map(q=>q[1]);
  return [Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
 };
 const full=boundsOf(shape),face=[-side*Math.cos(angle),-Math.sin(angle)];
 const origin=world([(t0+t1)/2,front+depth]),pose={origin,yaw:Math.atan2(...face),t0,t1,side,back:front+depth};
 const section={box:full,shape,front:main.slice(0,2),face,height,length,pose};
 const sections=[section],footprint=[];
 // Disjoint horizontal strips couple the fitted, oblique cupboard to
 // the same 50 mm circulation grid used elsewhere. Keep the true outline
 // for volume, the view and drawings.
 for(let z=full[2];z<full[3]-1e-6;z+=.05){
  const piece=cutBox(shape,[-50,50,z,z+.05]);
  if(piece.length>2)footprint.push(boundsOf(piece));
 }
 return {box:full,shape,standing,clear,face,height,layout:'wall',sections,length,footprint,pose,gap,storageMode:plan.settings?.storageMode};
}

export function cabinetPoint({origin:[x,z],yaw},u,v){
 const cs=Math.cos(yaw),sn=Math.sin(yaw);
 return [x+cs*u+sn*v,z-sn*u+cs*v];
}
export function localCabinet(wardrobe){
 const h=wardrobe.height,w=wardrobe.length;
 return {box:[-w/2,w/2,0,.655],height:h,face:[0,1],openBack:true,storageMode:wardrobe.storageMode};
}
export function sofaBox(sofa,l,r,front,rear){
 const {side,line,center,facing}=sofa;
 if(facing==='kitchen')return [center-r,center-l,line+front,line+rear];
 const a=center+side*l,b=center+side*r;
 return mirror(side,[line+front,line+rear,Math.min(a,b),Math.max(a,b)]);
}
