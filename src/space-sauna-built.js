import * as T from './three-runtime.js';
import {mill} from './space-sauna-mill.js';
import {wing} from './space-sauna-section.js';

const ash=0xdbaf78,heart=0xa26943,black=0x49392c;
const quartz=0x4f645d,moss=0x465b55,bronze=0xc3a377,light=0xffd89d;
const grain=[0xe6c59b,0xd9ac77,0xe2bb8b,0xddb380,0xe3bd8f];
const lerp=(a,b,t)=>a+(b-a)*t;
const points=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
const normal=[0,0,1];

// Keep the full scribed contour for collision and drawing. Straight
// spans of the bent timber can share a blank within 0.9 mm of that cut.
function stations(rows,axis){
 const result=[rows[0]];
 function fit(i,j){
  const a=rows[i],b=rows[j];
  let worst=.0009,split;
  for(let n=i+1;n<j;n++){
   const m=rows[n],t=(m.b[axis]-a.b[axis])/(b.b[axis]-a.b[axis]);
   if(!(t>0&&t<1)){split=n;break}
   const d=Math.max(Math.abs(m.a[1-axis]-lerp(a.a[1-axis],b.a[1-axis],t)),
    Math.abs(m.b[1-axis]-lerp(a.b[1-axis],b.b[1-axis],t)),
    m.back===undefined?0:Math.abs(m.back-lerp(a.back,b.back,t)));
   if(d>worst){worst=d;split=n}
  }
  if(split){fit(i,split);fit(split,j)}else result.push(b);
 }
 fit(0,rows.length-1);
 return result;
}

function elevation(edge,k,t){
 let top=0;
 for(const [a,b] of edge){
  if((a[k]-t)*(b[k]-t)>1e-8||Math.abs(b[k]-a[k])<1e-8)continue;
  top=Math.max(top,lerp(a[2],b[2],(t-a[k])/(b[k]-a[k])));
 }
 return top;
}

function surfaces(q,glass,body,cap){
 // Scribe the lower quartzite course and upper lining to the same fan
 // as the built dome. Retain the selected, real daylight cells above.
 for(const {kind,cut,role,p,key} of q.skin){
  // Above the insulated volume the outer skin of the room is already
  // present. The removable battens remain open on the sides and front.
  if(cut&&(role!=='shell'||glass?.has(key)))continue;
  const layer=cut?cap:body;
  if(kind==='stone'){layer.stone.triangle(...p,quartz);continue}
  if(role==='wing'){
   const side=Math.sign(p[0][0]);
   layer.ash.triangle(...p.map(([x,y,z])=>[x-.014*side,y,z]),0xb68351);
  }else layer.ash.triangle(...p,p.map(([,y])=>{
   const t=Math.max(0,Math.min(1,(y-1.42)/2.32));
   return Math.round(lerp(187,231,t))*65536+Math.round(lerp(133,197,t))*256+Math.round(lerp(84,150,t));
  }));
 }
 for(const {shape,lo,hi,kind,role} of q.panels){
  if(kind==='glass'){
   const [[l,z],[r]]=shape;
   body.pane.triangle([l,lo,z],[r,lo,z],[r,hi,z],0xffffff);
   body.pane.triangle([l,lo,z],[r,hi,z],[l,hi,z],0xffffff);
  }else if(role==='sill')body.stone.slab(shape,lo,hi,moss);
  else body.ash.slab(shape,lo,hi,role==='jamb'?ash:heart);
 }
 // A single horizontal cap. All of its facing boards run in the same
 // direction and terminate at the measured cross-section of the dome.
 const {under,top,shape,boards}=q.ceiling;
 cap.ash.slab(shape,under+.005,top,0x805136);
 boards.forEach((board,i)=>cap.ash.slab(board,under,under+.005,grain[(i*3)%grain.length]));
 body.stone.slab(q.outer,.002,.012,0x9c9b8b);
 // A flush threshold. The door runs past the fixed returns rather than
 // disappearing through them. Keep the two pulls clear on both faces.
 const rail=(y,z,h,w,l,tint)=>body.trim.rail([[-l,y,z],[l,y,z]],h,w,tint);
 rail(.013,q.track,.002,.019,.4,bronze);
 const left=q.slides.length===1?-.42:-.826,right=q.slides.length===1?1.22:.826;
 const span=(y,z)=>[[left,y,z],[right,y,z]];
 body.trim.rail(span(q.head+.009,q.track),.018,.035,black);
 body.ash.rail(span(q.head+.016,q.track+.021),.029,.012,0x9b6946);
 body.ash.rail(span(q.head+.014,q.front+.026),.025,.027,heart);
 for(const x of [-.721,-.429,-.406,.406]){
  body.trim.rail([[x,.019,q.front+.007],[x,q.head,q.front+.007]],.014,.012,bronze,normal);
 }
}

// The frame spans from a quartzite plinth to the real panel returns.
// Each vertical stave is scribed at both ends of its upper edge. Keep
// a clear sliding track in front and no angular glazing above the door.
function partition(q,body,cap){
 const s=q.section,x=s.half,z=s.face;
 const tones=[0xc99463,0xd2a06c,0xc48e59,0xc18a54,0xd1a170,0xbb8651,0xd5a572];
 let serial=0;
 function run(a,b,bottom,path,top,cuts){
  const n=Math.max(1,Math.round((b-a)/.077)),step=(b-a)/n;
  for(let i=0;i<n;i++){
   const l=a+i*step,r=l+step,tint=tones[(serial*3+2)%tones.length];
   const pitch=.88+.094*Math.sin(++serial*1.713);
   const seam=Math.min(.0066,(r-l)*.14),bevel=Math.min(.005,(r-l)*.13);
   // A shadow groove, a splayed edge and a broad face form a single
   // profile. The pale return catches light at grazing angles.
   const profile=[[l,.14],[l+seam,.14],[l+seam+bevel,pitch],[r-bevel,pitch],[r,.14]];
   const depth=u=>{
    for(let i=1;i<profile.length;i++)if(u<=profile[i][0]){
     const [a,v]=profile[i-1],[b,w]=profile[i];return lerp(v,w,(u-a)/(b-a));
    }
    return .14;
   };
   const rows=(u,lo,hi)=>[...path(u,lo,depth(u)),...path(u,hi,depth(u))];
   // A narrow bay can cross the cutaway plane mid-board. Split the
   // stave there, rather than extending a corner above the dome.
   const knots=profile.map(p=>p[0]).concat(cuts.filter(x=>x>l+.0001&&x<r-.0001)).sort((a,b)=>a-b);
   for(let j=1;j<knots.length;j++){
    const u=knots[j-1],v=knots[j];
    if(v-u<1e-6)continue;
    const hl=top(u)-.039,hr=top(v)-.039;
    const mid=(u+v)*.5;
    const colour=mid<l+seam?0x493122:mid<l+seam+bevel?0x95613a:mid>r-bevel?0xdeb27d:tint;
    const slice=(y,limit,batch)=>{
     if(Math.max(hl,hr)<=y+.0001)return;
     const at=h=>lerp(u,v,(h-hl)/(hr-hl));
     const left=hl<y?at(y):u,right=hr<y?at(y):v;
     const row=[rows(left,y,Math.max(y,Math.min(limit,hl)))];
     if((hl-limit)*(hr-limit)<0)row.push(rows(at(limit),y,limit));
     row.push(rows(right,y,Math.max(y,Math.min(limit,hr))));
     // Neighbouring bevels share this face. Cap each whole plank only.
     batch.run(row,colour,j===1,j===knots.length-1);
    };
    slice(bottom,q.h,body.ash);
   }
   // The upper return is a straight rail, 42 mm face, with daylight
   // between rails. Only the two top cuts vary between neighbours.
   const half=Math.min(.021,step*.37),mid=(l+r)/2;
   const a0=mid-half,b0=mid+half;
   const high=Math.min(top(a0),top(b0))-.039;
   if(high>q.h+.001){
    const row=u=>[...path(u,q.h,.94),...path(u,top(u)-.039,.94)];
    const vertices=[a0,...cuts.filter(x=>x>a0+.0001&&x<b0-.0001),b0].sort((a,b)=>a-b);
    cap.ash.run(vertices.map(row),tint);
   }
  }
 }
 const face=(u,y,t)=>[[u,y,z+.0002],[u,y,z+.018*t]];
 const top=u=>elevation(s.edges[0],0,u);
 const cuts=[...new Set(s.edges[0].flat().map(([u])=>u))];
 for(const [a,b,y] of [[-x+.035,-.715,.338],[-.715,-.435,q.head],[-.435,-.4,.338],
    [-.4,.4,q.head],[.4,x-.035,.338]])run(a,b,y,face,top,cuts);
 for(const sign of [-1,1]){
  const edges=s.edges[sign<0?1:2],slope=s.spread[sign<0?0:1];
  const front=x*sign;
  const start=Math.min(...edges.flat().filter(p=>p[2]<.03).map(p=>p[1]))+.025;
  const path=(v,y,t)=>[[wing(s,sign,v)-sign*.0139,y,v],[wing(s,sign,v)-sign*.014*(1-t),y,v]];
  const high=v=>elevation(edges,1,v);
  if(Number.isFinite(start)&&start<z-.06){
   run(start,z,.338,path,high,edges.flat().map(p=>p[1]));
   const at=(v,y)=>[wing(s,sign,v)-sign*.012,y,v];
   const inward=[sign,0,slope];
   for(const [t,h,batch,tone] of [[.337,.014,body.trim,bronze],[.318,.014,body.glow,light],[.053,.052,body.stone,moss]])
    batch.rail([at(start,t),at(z,t)],.03,h,tone,inward);
   // Follow each change in slope of the dome instead of stopping the
   // visible ends of the staves short of their real abutment.
   const seam=edges.flat().filter(p=>p[2]>.337).sort((a,b)=>a[2]-b[2])
    .filter((p,i,all)=>!i||p[2]-all[i-1][2]>.0001)
    .map(([u,v,y])=>[lerp(u,s.cx,.007),y-.026,lerp(v,s.cz,.007)]);
   for(let i=1;i<seam.length;i++){
    const a=seam[i-1],b=seam[i],part=a[1]<q.h?body:cap;
    if(a[1]<q.h&&b[1]>q.h){
     const joint=a.map((n,k)=>lerp(n,b[k],(q.h-a[1])/(b[1]-a[1])));
     part.ash.rail([a,joint],.042,.059,ash,inward);
     cap.ash.rail([joint,b],.042,.059,ash,inward);
    }else part.ash.rail([a,b],.042,.059,ash,inward);
   }
  }
  const at=y=>[front-sign*.0175,y,z+.018];
  body.ash.rail([at(q.head),at(q.h)],.035,.035,ash,normal);
  cap.ash.rail([at(q.h),at(top(front)-.034)],.035,.035,ash,normal);
  const margins=sign<0?[-x+.035,-.715]:[.4,x-.035];
  const band=(y,tint,height)=>body.trim.rail(margins.map(a=>[a,y,z+.007]),.014,height,tint,normal);
  band(.337,bronze,.013);
  band(.043,black,.046);
 }
 const seam=s.edges[0].flat().sort((a,b)=>a[0]-b[0]).filter((p,i,a)=>!i||p[0]-a[i-1][0]>.0001)
  .map(([u,,y])=>[u,y-.036,z+.013]);
 if(seam.length>1)cap.ash.rail(seam,.039,.061,ash,normal);
 // A single curved cover moulding traces the arch, with a quiet
 // underside reveal. The high screen stays open above the lid.
 const rise=Math.min(.413,(s.peak-q.h)*.23);
 const arch=u=>Math.min(elevation(s.edges[0],0,u*x)-.056,
  q.h+.018+rise*Math.pow(Math.max(0,1-u*u),.79));
 const curve=(lift,dz)=>points(32,t=>{
  const u=Math.sin((t-.5)*Math.PI);
  return [(x-.0175)*u,arch(u)+lift,z+dz];
 });
 cap.ash.rail(curve(-.016,.013),.018,.01,0x785034,normal);
 cap.ash.rail(curve(.004,.012),.019,.032,0xdbab74,normal);
}

function seating(q,body){
 const {ash:wood,trim,glow,stone,wash}=body;
 const backRows=stations(q.rows[0],0);
 for(const [i,source] of q.rows.entries()){
  const rows=i?stations(source,i):backRows;
  const y=q.tops[i],n=i?7:9;
  // The channels vary in pitch with the wall, each slat following the
  // entire turn. Stop the base short for a continuous warm shadow line.
  wood.board(rows,y-.052,y-.032,.008,.994,heart);
  for(let j=0;j<n;j++)
   wood.board(rows,y-.032,y,j/n,(j+.962)/n,grain[(i+j*3)%grain.length]);
  const rail=(dist,h)=>rows.map(({a,b})=>[lerp(a[0],b[0],dist),h,lerp(a[1],b[1],dist)]);
  wood.rail(rail(.994,y-.025),.051,.019,ash);
  wood.board(rows,.024,y-.062,.098,.875,black);
  stone.board(rows,.012,.097,.107,.891,moss);
  wood.board(rows,.096,y-.087,.878,.884,heart);
  const count=i?3:7,step=(y-.203)/count;
  for(let j=0;j<count;j++){
   const lo=.102+step*j;
   const hi=lo+step-.006,tone=grain[(i+j*2+1)%5];
   wood.board(rows,lo,hi,.884,.922,tone);
   // The front course returns around both short ends. Do not expose
   // the dark packing or a projecting slab at the entrance.
   for(const [end,sign] of [[rows[0],-1],[rows.at(-1),1]]){
    const side=[0,.014].map(t=>[lo,hi].flatMap(h=>[.086,.922].map(d=>{
     const [a,b]=[end.a,end.b];
     return [lerp(a[0],b[0],d)+(i?0:t*sign),h,lerp(a[1],b[1],d)+(i?t*sign:0)];
    })));
    wood.run(side,tone);
   }
  }
  trim.rail(rail(.924,.099),.008,.009,bronze);
  glow.rail(rail(.91,y-.068),.012,.014,light);
  glow.rail(rail(.898,.074),.009,.011,light);
  // Soft reflected light immediately below the reveal and on the
  // floor. No extra light sources or shadow maps during the walk.
  wash.wash(rail(.9235,y-.084),rail(.9235,y-.24),0xff8e32);
  wash.wash(rail(.893,.0147),rail(1.12,.0147),0xffab5d);
 }
 // The crest of the backrest bends with a second, higher, swept band.
 // Side stations which have lost their head room finish in the seat.
 const rows=backRows.filter(({a,b,back})=>back<b[1]-.154&&Math.abs(a[0])<q.x+.32);
 if(rows.length<2)return;
 const lift=q.tops[0]-.848;
 const back=(y,d)=>rows.map(({a,back})=>[a[0],y,back+d-.092*(y-.93-lift)]);
 for(let i=0;i<5;i++){
  const y=.976+i*.097+lift;
  wood.rail(back(y,.092),.082,.031,grain[(i+2)%5]);
 }
 for(const t of [.064,.355,.645,.936]){
  const {a,back}=rows[Math.round(t*(rows.length-1))];
  wood.rail([[a[0],q.tops[0],back+.073],[a[0],1.385+lift,back+.024]],.024,.039,heart,normal);
 }
 trim.rail(back(1.412+lift,.082),.009,.034,bronze);
 glow.rail(back(1.425+lift,.072),.008,.012,light);
}

function footboard(q,body){
 // Flush ash inlay. The rear cut follows the lip rather than stopping
 // on a fictitious straight line across the curved upper bench.
 const seat=q.rows[0];
 const rows=points(12,t=>{
  const x=lerp(-.372,.398,t),turn=Math.max(0,Math.abs(t-.5)-.38)*.43;
  const i=seat.findIndex(p=>p.b[0]>=x);
  const [a,u]=seat[i-1].b,[b,v]=seat[i].b;
  return {a:[x,lerp(u,v,(x-a)/(b-a))+.037+turn],b:[x,q.front-.049-turn]};
 });
 const width=rows[6].b[1]-rows[6].a[1],n=Math.max(7,Math.round(width/.076));
 const tones=[0xb78557,0xc49566,0xbe9063,0xba8a5e];
 body.stone.board(rows,.01205,.0126,0,1,0x443d35);
 for(let i=0;i<n;i++)body.ash.board(rows,.0126,.0141,(i+.039)/n,(i+.961)/n,tones[i%4]);
 for(const edge of ['a','b'])body.trim.rail(rows.map(r=>[r[edge][0],.0135,r[edge][1]]),.001,.005,bronze);
 for(const row of [rows[0],rows.at(-1)])body.trim.rail(
  [row.a,row.b].map(([x,z])=>[x,.0135,z]),.001,.005,bronze);
}

function courses(q,body){
 const s=q.section;
 // A fine reveal follows the individual panels rather than a circular
 // approximation of the dome. It disappears at each radial jamb.
 for(const [height,batch,tint,h] of [[.341,body.trim,bronze,.013],[1.566,body.glow,light,.008],
    [1.587,body.ash,heart,.033],[1.634,body.ash,ash,.052]]){
  for(const {p} of s.patches){
   const line=[];
   for(let i=0;i<p.length;i++){
    const a=p.at(i-1),b=p[i];
    if((a[2]<height)===(b[2]<height))continue;
    const t=(height-a[2])/(b[2]-a[2]);
    line.push([lerp(lerp(a[0],b[0],t),s.cx,.0047),height,lerp(lerp(a[1],b[1],t),s.cz,.0047)]);
   }
   if(line.length===2&&Math.hypot(line[1][0]-line[0][0],line[1][2]-line[0][2])>.002)
    batch.rail(line,h,.011,tint);
  }
 }
}

export function builtSauna(q,glass){
 const root=new T.Group(),roof=new T.Group();
 root.name='Радиальные полки и обшивка парной';
 roof.name='Потолок парной';
 const kit=title=>({
  stone:mill('Кварцит · '+title,'STONE'),ash:mill('Гнутый ясень · '+title,'WOOD'),
  trim:mill('Бронза · '+title,'METAL'),glow:mill('Нижний свет · '+title,'GLOW'),
  pane:mill('Бронзовое стекло · '+title,'GLASS'),wash:mill('Отражённый свет · '+title,'WASH')
 });
 const body=kit('парная'),cap=kit('свод');
 surfaces(q,glass,body,cap);
 partition(q,body,cap);
 seating(q,body);
 footboard(q,body);
 courses(q,body);
 for(const batch of Object.values(body))batch.build(root);
 for(const batch of Object.values(cap))batch.build(roof);
 return {root,roof};
}
