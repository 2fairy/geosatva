import * as T from './three-runtime.js';
import {props} from './site-props.js';
import {capsule,paper,ash,reed,ink,vermillion,enamel} from './space-capsule.js';
import {deckTop,mid} from './space-zones.js';
import {fittedPart} from './space-sleep.js';
import {reserved} from './space-recess-plan.js';
export {serviceStudy} from './space-service-plan.js';

const bronze=0xac7646,blue=0x508091;

function behindMirror(group,q,modern,riser){
 const {x,y,w,h,depth:d,back}=q;
 const {part,build}=props('Ревизия водопровода');
 const box=(color,a,b,c,u,v,k,kind='matte')=>part('stem',color,a,b,c,u,v,k,0,0,0,kind);
 const pipe=(color,a,b,c,r,len,rx=0,rz=0)=>part('barrel',color,a,b,c,r,len,r,rx,0,rz,'metal');
 const t=Math.min(.063,d*.53);
 const rearColor=modern?enamel:bronze;
 box(rearColor,0,0,-d+.005,w+.024,h+.024,.01);
 // Two independent pass-throughs cut through the carrier base.
 const rail=(a,b,u,v)=>box(ink,(a+b)/2,-h/2-.006,(u+v)/2,b-a,.012,v-u);
 if(riser){
  for(const [a,b] of [[-w/2-.006,-.117],[-.081,.081],[.117,w/2+.006]])rail(a,b,-d,0);
  for(const u of [-.099,.099]){
   rail(u-.018,u+.018,-d,-d+t-.018);
   rail(u-.018,u+.018,-d+t+.018,0);
  }
 }else rail(-w/2-.006,w/2+.006,-d,0);
 box(ink,0,h/2+.006,-d/2,w+.024,.012,d);
 for(const s of [-1,1]){
  box(rearColor,s*(w/2+.006),0,-d/2,.012,h,d);
  // Valve bodies, readable indicators and individually removable filters.
  const a=s*.099,b=-d+t;
  const trim=s<0?blue:vermillion;
  pipe(bronze,a,.001,b,.012,h-.018);
  for(const yy of [.103,.057,-.027,-.152])pipe(0xa6a39a,a,yy,b,.02,.018);
  pipe(0xcfd4ca,a,-.088,b,Math.min(.035,t-.002),.104);
  pipe(trim,a,-.044,b,Math.min(.036,t),.012);
  pipe(0x989d95,a,.127,b+.017,.034,.027,Math.PI/2);
  pipe(paper,a,.127,b+.032,.029,.003,Math.PI/2);
  part('stem',ink,a+.004,.132,b+.035,.002,.025,.002,0,0,-.64);
  pipe(bronze,a,.029,b+.018,.025,.034,Math.PI/2);
  box(trim,a,.029,b+.04,.099,.012,.014,'metal');
  pipe(ink,a,.029,b+.049,.007,.004,Math.PI/2);
  if(riser)pipe(bronze,a,-h/2-.001,b,.011,.022);
 }
 box(0xffedc4,0,h/2-.006,-.008,w-.027,.006,.007,'glow');
 const o=build();o.position.set(x,y,back);group.add(o);
}

// Below the meter carrier the two feeds continue behind the basin.
// Terminate on the service floor; no penetration of the actual deck
// or connection to an unverified external network is modelled here.
function vanityRiser(group,{x,z,low,top,back}){
 const {part,build}=props('Стояк умывальника');
 const h=top-low,standoff=back-z-.014;
 const pipe=(c,u,y,r,len)=>part('barrel',c,u,y,0,r,len,r,0,0,0,'metal');
 for(const s of [-1,1]){
  const u=s*.099;
  pipe(bronze,u,h/2,.011,h);
  pipe(ink,u,.012,.025,.024);
  pipe(s===1?vermillion:blue,u,.062,.015,.025);
  for(const y of [.164,.685,h-.115]){
   pipe(0xb9ac94,u,y,.016,.021);
   part('stem',ink,u,y,(standoff+.014)/2,.021,.018,standoff-.014,0,0,0,'metal');
  }
 }
 for(const y of [.164,.685,h-.115])
  part('stem',enamel,0,y,standoff+.007,.334,.036,.014,0,0,0,'metal');
 const o=build();o.position.set(x,low,z);
 for(const m of o.children)m.userData.finish='METAL';
 group.add(o);
}

// Thin webs provide actual returns to the sloping facets behind the
// fittings. Keep the rear open in section to inspect the connections.
function returns(group,plan,v){
 const [l,r,rear,front]=v.back;
 const slots=[...v.showerNiches,...(v.mirror?[v.mirror]:[])];
 for(const q of slots)for(const side of [-1,1]){
  const x=q.x+side*(q.w/2+.023);
  const box=[x-.009,x+.009,rear,front];
  if(box[0]<l+.055||box[1]>r-.055||reserved(plan,box,.017,2.065))continue;
  fittedPart(group,plan,'Ребро мокрой стены',box,.017,2.065,capsule(plan)?ash:reed);
 }
}

function module(group,plan,panel){
 const {box,w,d}=panel,[x,z]=mid(box);
 const {part,build}=props('Сервисная кассета · фильтрация');
 const stone=0x7d817b;
 const board=(color,a,b,c,u,v,k,kind='matte')=>part('stem',color,a,b,c,u,v,k,0,0,0,kind);
 const tube=(color,a,b,c,r,len,rx=0,rz=0)=>part('barrel',color,a,b,c,r,len,r,rx,0,rz,'metal');
 for(const s of [-1,1]){
  board(ink,s*(w/2-.012),1.504,0,.022,1.31,d-.014);
  board(stone,0,1.50,s*(d/2-.011),w-.044,1.30,.018);
 }
 // An accessible service panel looks down onto the replaceable modules.
 // This is a geometric envelope, not a rated water-treatment design.
 board(ink,0,1.445,0,w-.048,.94,d-.048);
 const radius=Math.min(.061,(w-.089)/6);
 for(let i=-1;i<=1;i++){
  const X=i*(w-.065)/3,Y=2.04,Z=-d*.125;
  tube(i===0?enamel:paper,X,Y,Z,radius,.252);
  tube(ink,X,Y+.134,Z,radius+.006,.03);
  tube(bronze,X,Y+.152,Z,radius*.61,.011);
  tube(ink,X,Y+.158,Z,radius*.5,.007);
  board(paper,X,Y+.164,Z,.023,.004,.003);
 }
 tube(bronze,0,2.088,d*.25,.014,w-.064,0,Math.PI/2);
 for(const s of [-1,1]){
  tube(bronze,s*w*.264,2.145,d*.25,.013,.103);
  tube(s>0?blue:vermillion,s*w*.264,2.194,d*.25,.028,.012);
  board(paper,s*w*.264,2.201,d*.25,.028,.005,.004);
 }
 for(const s of [-1,1]){
  board(ink,s*(w/2-.01),deckTop-.057,0,.02,.112,d);
  board(ink,0,deckTop-.057,s*(d/2-.01),w-.04,.112,.02);
 }
 const unit=build();unit.position.set(x,0,z);group.add(unit);
 const lid=props('Съёмная крышка');
 lid.part('stock',capsule(plan)?ash:reed,0,0,0,w-.006,.019,d-.006);
 lid.part('stem',ink,0,.0098,d*.32,.113,.002,.024);
 lid.part('stock',bronze,0,.011,d*.32,.096,.003,.009,0,0,0,'metal');
 const cover=lid.build();cover.name='Люк техниши';
 cover.position.set(x,deckTop-.0095,z);group.add(cover);
}

export function serviceParts(plan){
 const group=new T.Group(),v=plan.best.services;
 group.name='Сервис за мокрой стеной';
 if(v?.mirror)behindMirror(group,v.mirror,capsule(plan),v.riser);
 if(v?.riser)vanityRiser(group,v.riser);
 if(v?.showerNiches)returns(group,plan,v);
 if(v?.panel)module(group,plan,v.panel);
 group.updateMatrixWorld(true);
 return group;
}
