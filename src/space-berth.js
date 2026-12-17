import {props} from './site-props.js';
import {capsule,ash,reed,paper,ink,light,capsulePlate,facePlate} from './space-capsule.js';
import {mid} from './space-zones.js';

const colors=[0x747f71,0xb36f52,0x697e83,0x98745b];
const bronze=0x9e7750;

// The lower berth rests on the entrance floor. Head and return are on
// the private side, opposite the clear route from the centre of the room.
export function berthPlan(plan){
 const q=plan.best.secondary;
 if(!q)return;
 const {bed,side:s,width:w,view}=q,[x,z]=mid(bed);
 const top=Math.min(q.h-.08,1.108),lampX=-s*(w/2-.157);
 return {index:0,bed,view,w,d:2,yaw:-s*Math.PI/2,side:s,shield:s,
  lamp:[x+s*.837,top-.283,z+s*lampX],lampX,screen:[Math.min(1.40,w+.3),top],
  tone:colors[Math.abs(plan.seed??0)%colors.length]};
}

// A 55 mm-deep pocket beside the pillow. The book spines and clock
// sit on a real shelf above the mattress, clear of the quilt and pillow.
function pocket(part,s,w,z,wood,dark,tone){
 const edge=w/2,x=edge-.037;
 const block=(color,u,y,v,a,b,c)=>part('stem',color,s*u,y,z+v,a,b,c);
 const back=edge-.0065;
 block(dark,back,.332,0,.005,.208,.368);
 for(const y of [.222,.442])block(wood,x,y,0,.066,.012,.368);
 for(const side of [-1,1])block(wood,x-.002,.332,side*.179,.060,.208,.01);
 block(wood,edge-.065,.245,0,.007,.034,.348);
 // A low lip holds the books without placing any object over the sleeper.
 for(let j=0;j<3;j++){
  const u=edge-.017-j*.017,h=.196-.011*j;
  block([tone,0x785a41,paper][j],u,.228+h/2,-.091,.015,h,.133);
  block(0xf0dfc2,u,.228+h/2,-.023,.013,h-.007,.003);
 }
 const clock=edge-.032;
 part('stock',ink,s*clock,.292,z+.094,.044,.128,.129);
 const face=s*(clock-.024);
 part('rivet',paper,face,.292,z+.094,.051,.004,.051,0,0,Math.PI/2);
 block(ink,clock-.027,.305,.094,.002,.034,.004);
 block(ink,clock-.027,.292,.109,.002,.004,.026);
 part('stem',light,s*x,.434,z,.028,.004,.284,0,0,0,'glow');
}

// The return stays inside the bed width. The long side facing the
// validated downstairs approach remains open.
export function berthModule(plan,info){
 const {w,d,shield:s,lampX,screen:[length,top],tone}=info;
 const modern=capsule(plan),wood=modern?ash:0xb48459,dark=modern?reed:0x68442d;
 const {part,build}=props('Спальная секция '+(info.index+1));
 const rear=-d/2,edge=w/2,base=.214,y=top-.29,low=.449;
 // Thin folded steel supports fit in the 4.5 mm margin already left
 // beside the mattress, with three brackets tying them to the plinth.
 const start=rear+.023;
 for(const t of [.045,.49,.95]){
  const z=start+t*length;
  part('stem',ink,s*(edge-.0025),.112,z,.003,.224,.039,0,0,0,'metal');
  part('stem',ink,s*(edge-.0105),.03,z,.013,.043,.039,0,0,0,'metal');
 }
 part('stem',dark,0,base/2,rear+.0035,w-.069,base,.005);
 part('stem',wood,s*(edge-.0025),.3365,start+length/2,.003,.225,length);
 pocket(part,s,w,rear+.236,wood,dark,tone);
 // A flush reading light, a tactile switch and a low ambient strip.
 part('rivet',ink,lampX,y,rear+.03,.059,.014,.059,Math.PI/2,0,0,'metal');
 part('rivet',light,lampX,y,rear+.039,.045,.004,.045,Math.PI/2,0,0,'glow');
 part('stock',bronze,lampX+s*.103,y,rear+.027,.042,.053,.008,0,0,0,'metal');
 part('stock',ink,lampX+s*.103,y,rear+.034,.028,.039,.006);
 part('stem',light,0,top-.136,rear+.024,w-.254,.006,.002,0,0,0,'glow');
 const panels=[];
 function wing(side,run,bottom,high){
  const h=high-bottom,cy=(bottom+high)/2,cz=start+run/2;
  const x=side*(edge-.015),rim=.027,r=.082;
  const frame=capsulePlate('Реечный экран',modern?paper:dark,run,h,r,.027,rim);
  frame.position.set(x,cy,cz);frame.rotation.y=-side*Math.PI/2;panels.push(frame);
  const width=run-2*r,n=Math.max(3,Math.floor(width/.048));
  for(let i=0;i<n;i++){
   const z=cz+width*((i+.5)/n-.5);
   part('stem',i%5?wood:dark,x,cy,z,.017,h-2*rim,i%5?.014:.023);
  }
 }
 wing(s,length,low,top);
 wing(-s,.408,low,top-.116);
 const root=build();
 for(const frame of panels)root.add(frame);
 const h=top-.064-base;
 facePlate(root,'Изголовье секции',wood,0,base+h/2,rear+.012,w-.008,h,.108,.022);
 facePlate(root,'Мягкая панель секции',tone,0,base+.194,rear+.034,
  w-.162,.359,.081,.022).userData.finish='FABRIC';
 return root;
}
