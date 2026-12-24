import {sofaRun} from './space-modules.js';
import {spanAt,area,cutBox} from './space-contours.js';
import {mid,mirror,overlaps} from './space-zones.js';
import {clip} from './room-envelope.js';

// Floor coordinates of the second, already clipped dome. Its connecting
// chord is at +Z. All dimensions below are planning assumptions in metres.
function limit(ring,axis,a,b,sign){
 // Include the ends and every intermediate facet change, not only corners.
 const p=spanAt(ring,axis,a),q=spanAt(ring,axis,b);
 if(!p||!q)return -Infinity;
 const k=sign>0?1:0;
 let reach=Math.min(p[k]*sign,q[k]*sign);
 for(const v of ring){
  if(v[axis]<=a||v[axis]>=b)continue;
  const u=v[1-axis]*sign;
  if(u>0)reach=Math.min(reach,u);
 }
 return reach-.012;
}

function bed(l,r,a,b,reverse=false){
 const mattress=[l+.018,r-.018,reverse?a+.018:b-2.018,reverse?a+2.018:b-.018];
 return {name:'bed',box:[l,r,a,b],mattress,reverse,height:1.32,slots:r-l>=1.43?2:1};
}

export function annexPlan(shell,bands,settings={},portal={}){
 const {x=0,z,width,height}=portal,half=width/2;
 const fail={error:'fit'};
 if(!(height>=2&&width>0&&z>half+.02&&Number.isFinite(x)))return fail;
 // The analytic cut is not a wall. Keep the route endpoint exactly on
 // the joint and test the volume 0.1 mm inside its open boundary.
 const route=[[x,z],[x,0]];
 if(x!==0)route.push([0,0]);
 const aisles=[[Math.min(x,0)-half,Math.max(x,0)+half,-half,z-.0001]];
 if(!(shell.ceiling(aisles[0])>=2))return fail;
 const mode=['work','living','kids'].includes(settings.second)?settings.second:'sleep';
 const seed=settings.seed??0,side=seed%2?-1:1;
 const required=Math.max(0,Math.ceil(settings.additional??((settings.people??2)+(mode==='kids'?0:settings.guests??0)-2)));
 const regions=[],beds=[];
 const count=()=>regions.reduce((n,r)=>n+(r.slots??0),0);
 const conflict=(b,boxes)=>boxes.some(q=>overlaps(q,b));
 const glass=portal.glass??new Set();
 // Keep tall storage and bookcases out of the daylight opening.
 function coversGlass(box,h){
  return shell.triangles.some(t=>{
   if(!glass.has(t.key))return false;
   const [l,r,a,b]=box;
   const p=clip(clip(clip(clip(t.p,0,l,1),0,r,-1),2,a,1),2,b,-1);
   return p.some(v=>v[1]<=h+.03);
  });
 }
 function add(items,clear=[]){
  const boxes=regions.map(r=>r.box);
  for(const item of items){
   const b=item.box;
   if(b.some(v=>!Number.isFinite(v))||conflict(b,boxes)||conflict(b,aisles)||
    shell.ceiling(b)<item.height)return false;
   boxes.push(b);
  }
  if(clear.some(b=>conflict(b,boxes)||shell.ceiling(b)<2))return false;
  regions.push(...items);aisles.push(...clear);
  for(const r of items)if(r.mattress)beds.push(r.mattress);
  return true;
 }
 const ring=h=>bands.profile.clear(0,h);
 const shift=seed?((seed*17)%7-3)*.039:0;
 let wardrobe,living,play;
 function rearBed(double){
  // When the side bays also need beds, preserve comparable depth on
  // both sides of the headboard before spending the margin on an offset.
  const offsets=required>=4?[0,shift]:[shift,0];
  for(const offset of new Set(offsets))for(const w of double?[1.6,1.4]:[.96,.89]){
   const l=offset-w/2-.018,r=offset+w/2+.018;
   const a=-limit(ring(1.32),0,l,r,-1),b=a+2.112;
   if(b>-half-.02)continue;
   const lanes=[[l-.72,l,a+.75,.32],[r,r+.72,a+.75,.32]];
   if(!add([{...bed(l,r,a,b),rear:true}],lanes))continue;
   for(const k of [-1,1]){
    const u=k>0?r:-l;
    add([{name:'nightstand',box:mirror(k,[u+.009,u+.315,a+.207,a+.607]),height:1.07}]);
   }
   return true;
  }
 }
 function rearStudy(reading){
  for(const w of [2.44,2.18,1.86,1.52])for(const offset of [shift,0,-.48,.48,-.9,.9]){
   const h=reading?1.6:1.99,l=offset-w/2,r=offset+w/2;
   const a=-limit(ring(h),0,l,r,-1),b=a+(reading?1.32:1.47);
   if(b>-.66||coversGlass([l,r,-50,a+.3],h))continue;
   const q={name:reading?'library':'desk',box:[l,r,a,b],height:h,rear:true,
    chairs:w>=2.1&&(reading||settings.people>1)?2:1};
   if(add([q],[[l+.15,r-.15,b,.13]]))return true;
  }
 }
 function sofa(s,large){
  for(const w of large?[2.48,2.24,2.05,1.92]:[1.78,1.48,1.24]){
   const a=shift-w/2,b=shift+w/2;
   const outer=limit(bands.seated,1,a,b,s),line=outer-.766;
   const inner=Math.max(0,s*x)+half+.018;
   if(line-inner<.76)continue;
   const seatBox=mirror(s,[line,outer,a,b]);
   const lounge=mirror(s,[inner,outer,a,b]);
   const sofa={name:'sofa',box:seatBox,height:1.55};
   const d=Math.min(.57,line-inner-.41,large&&required>1?line-.39-1.45:.57);
   const table=mirror(s,[line-.39-d,line-.39,a+.12,Math.min(b-.79,a+1.23)]);
   const approach=[mirror(s,[0,line,b-.765,b-.025])];
   let coffeeBox=null;
   if(d>=.35&&table[3]-table[2]>.44&&add([sofa,{name:'table',box:table,height:.96}],approach))coffeeBox=table;
   else if(!add([sofa],approach))continue;
   living={livingSide:s,seatBox,lounge,loungeBox:lounge,loungeShape:cutBox(bands.seated,lounge),coffeeBox};
   living.sofa=sofaRun(living,settings.seatCm);
   return true;
  }
 }
 function singles(s,n){
  // Align two singles foot-to-foot against the same facets. Every mattress
  // retains a long-side approach connected to the centre, even at capacity.
  for(const w of [.92,.86,.81])for(const d of [shift,0,-.08,.08]){
   const a=d-(n===2?2.124:1.052),b=-a+2*d;
   const outer=limit(ring(1.32),1,a,b,s),near=outer-w-.036;
   if(near<half+.07)continue;
   const [l,r]=mirror(s,[near,outer,a,b]);
   const items=n===2?[bed(l,r,a,a+2.104),bed(l,r,b-2.104,b,true)]:[bed(l,r,a,b)];
   const clear=[mirror(s,[near-.72,near,Math.max(a+.13,-1.34),Math.min(1.34,b-.13)]),
    mirror(s,[0,near,-.36,.36])];
   if(add(items,clear))return true;
  }
 }
 function closet(s){
  for(const w of [2.45,2.04,1.72,1.4])for(const t of [shift,.49,-.49]){
   const a=t-w/2,b=t+w/2,outer=limit(ring(2.01),1,a,b,s),line=outer-.655;
   if(line<=half+.05||coversGlass(mirror(s,[line,50,a,b]),2.01))continue;
   const box=mirror(s,[line,outer,a,b]),clear=mirror(s,[line-.85,line,a,b]);
   if(!add([{name:'closet',box,height:2.01}],[clear,mirror(s,[0,line,-.38,.38])]))continue;
   wardrobe={box,face:[-s,0],height:2.01,clear};return true;
  }
 }

 function children(){
  // Two adults stay in the main dome. The lounge may already be providing
  // the guest berth. Only physical single beds count towards this room.
  const wanted=Math.max(1,Math.min(2,settings.people==null?required||2:settings.people-2));
  const light=shell.triangles.filter(t=>glass.has(t.key)).flatMap(t=>t.p)
   .filter(([,h,v])=>v<-.6&&h>1&&h<2.8);
  const aim=light.length?Math.max(-.32,Math.min(.32,light.reduce((n,p)=>n+p[0],0)/light.length)):0;
  const before=aisles.length;
  // Keep the writing surface low and the space above it free for a real
  // daylight cell. The chair and the occupied head each get a separate fit.
  for(const w of wanted===2?[2.14,1.94,1.78]:[1.66,1.44,1.28])for(const offset of new Set([aim+shift,shift,0])){
   const l=offset-w/2,r=offset+w/2;
   const rear=-limit(ring(1.19),0,l,r,-1)+.062,b=rear+1.30;
   if(b> -half-.63||shell.ceiling([l+.08,r-.08,rear+.63,b])<1.55)continue;
   const desk={name:'desk',box:[l,r,rear,b],height:1.19,chairs:wanted,rear:true,kids:true};
   if(!add([desk],[[l+.15,r-.15,b,.07]]))continue;
   // A pair can occupy opposite wall bays or one continuous, foot-to-foot
   // run. Both arrangements keep the middle of the joint free for its door.
   let fitted=false,spare;
   outer:for(const grouped of wanted===1?[false]:[seed%3===1,seed%3!==1]){
    for(const s of [side,-side])for(const w of [.92,.86,.81])for(const move of new Set([shift,0,.09,.18,.24])){
     const items=[],access=[];
     for(const k of grouped||wanted===1?[s]:[s,-s]){
      const centre=grouped?Math.min(z-2.57,-.072+move):-.50+move+(k===s?-.072:.072);
      const extent=grouped?2.124:1.052,a=centre-extent,b=centre+extent;
      const outer=limit(ring(1.32),1,a,b,k),near=outer-w-.036;
      if(near<half+.078||b>z-.41)continue;
      // The short route behind the chairs continues to both side bays.
      // Keep that turn at the selected width, including any desk offset.
      if(!grouped&&near-(k>0?r:-l)<(settings.width??.85)+.02)continue;
      const [x0,x1]=mirror(k,[near,outer,a,b]);
      if(grouped)items.push(bed(x0,x1,a,a+2.104),bed(x0,x1,b-2.104,b,true));
      else items.push(bed(x0,x1,a,b,(seed%3===2)===(k===s)));
      access.push(mirror(k,[near-.72,near,Math.max(a+.13,-1.34),Math.min(1.34,b-.13)]),
       mirror(k,[0,near,-.48,.21]));
     }
     if(items.length!==wanted||!add(items,access))continue;
     fitted=true;spare=grouped||wanted===1?-s:0;break outer;
    }
   }
   if(!fitted){regions.length=0;aisles.length=before;continue}
   // A loose, flush mat marks a real free rectangle, outside the protected
   // entrance. It is not a storage bay or a further sleeping place.
   mat:for(const width of [2.28,1.96,1.66,1.38])for(const x of [0,shift,-.23,.23]){
    const box=[x-width/2,x+width/2,b+.034,-half-.025];
    if(shell.ceiling(box)<2||regions.some(q=>overlaps(q.box,box)))continue;
    play=box;break mat;
   }
   if(!play){regions.length=0;aisles.length=before;beds.length=0;continue}
   aisles.push(play);
   if(spare)closet(spare);
   if(!wardrobe){
    // At the foot of a bed, a shorter full-depth wardrobe stops well
    // before the sliding partition. Its approach joins the centre aisle.
    fit:for(const k of [side,-side])for(const w of [1.50,1.38,1.22,1.08]){
     const a=Math.max(.31,...regions.filter(q=>q.mattress&&k*q.box[0]>0).map(q=>q.box[3]+.025)),b=a+w;
     if(b>z-.39)continue;
     const outer=limit(ring(2.01),1,a,b,k),line=outer-.655;
     if(line<=half+.05||coversGlass(mirror(k,[line,50,a,b]),2.01))continue;
     const box=mirror(k,[line,outer,a,b]),clear=mirror(k,[line-.79,line,a,b]);
     if(!add([{name:'closet',box,height:2.01}],[clear,mirror(k,[0,line,a+.12,b-.12])]))continue;
     wardrobe={box,face:[-k,0],height:2.01,clear};break fit;
    }
   }
   for(const [i,q] of regions.entries()){q.kids=true;q.accent=(seed+i)%3}
   return true;
  }
 }

 if(mode==='kids'&&!children())return fail;
 if(mode==='work'&&!rearStudy(false))return fail;
 // A short rear bay can still accommodate two full-length beds along
 // the sides. Each keeps its own approach and the entire connecting aisle.
 if(mode==='sleep'&&!rearBed(true)&&!(singles(side,1)&&singles(-side,1)))return fail;
 if(mode==='living'){
  if(!sofa(side,true)&&!sofa(-side,true))return fail;
  if(required)rearBed(required>1);
  else rearStudy(true);
 }
 const available=mode==='kids'?[]:living?[-living.livingSide]:[side,-side],free=[];
 for(const s of available){
  const need=required-count();
  if(need>1&&singles(s,2)||need>0&&singles(s,1))continue;
  free.push(s);
 }
 for(const s of free){
  if(!wardrobe&&closet(s))continue;
  if(!living)sofa(s,false);
 }
 const focus=regions.find(q=>q.name===({sleep:'bed',work:'desk',living:'sofa',kids:'desk'})[mode]);
 const [tx,tz]=mid(focus.box),cameraZ=Math.min(z-.39,2.06);
 const view={eye:[x,1.47,cameraZ],target:[tx*.83,mode==='work'?1:.78,tz],fov:mode==='kids'?86:77};
 const returns=[];
 function scribe(box,height,sill=false){
  if(regions.some(q=>overlaps(q.box,box))||returns.some(q=>overlaps(q.box,box))||
   conflict(box,aisles)||coversGlass(box,height))return;
  const shape=cutBox(ring(height),box);
  if(area(shape)>.002)returns.push({box,shape,height,...(sill?{sill}: {})});
 }
 for(const {name,box:[l,r,a,b],height,rear} of regions){
  if(rear)scribe([l,r,-50,a],name==='bed'?.965:mode==='kids'?.665:height);
  if(mode==='kids'&&name==='bed')scribe(l>0?[r,50,a,b]:[-50,l,a,b],.355,true);
  if(name==='closet'||name==='sofa')scribe(l>0?[r,50,a,b]:[-50,l,a,b],height);
 }
 const capacity=count(),openArea=area(bands.standing)-[...regions,...returns]
  .reduce((sum,r)=>sum+area(cutBox(bands.standing,r.box)),0);
 return {shell,bands,portal,glass,seed,settings,mode,regions,beds,capacity,required,unplaced:Math.max(0,required-capacity),
  openArea,route,aisles,view,wardrobe,living,returns,...(play?{play}:{})};
}
