import {lookoutPlan,entryShaft,loftShaft} from './timber-lookout-plan.js';

// Garden stair with a loft flight or a second return stair. Vertical end cuts on the sloping pieces keep
// both the nosings and the face of the landing clear at every storey height.
export function buildStairs({height:h,profile},b){
 const core=profile==='core',shaft=core?entryShaft:lookoutPlan.shaft;
 const {x0,x1,front,back,run,landing,string}=shaft;
 const count=9,rise=h/(count*2),length=(count-1)*run,turn=front-length;
 const width=x1-x0,midX=(x0+x1)/2,left=(x0+midX)/2,right=(x1+midX)/2;
 const clearWidth=width/2-2*string,half=clearWidth/2,rail=1.08,cap=.036;
 const stairPaths=[],turnPassages=[],up=[0,1,0];
 const deck=(y,z0,z1,name,thickness,kind='floor')=>b.panel(
  [[x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0]],kind,name,{normal:up,thickness});

 deck(0,front,front+landing,'Площадка входа',.075,'concrete');

 // Opaque laminated timber sides with two recessed strips. The profile
 // remains continuous through the turns and under the capping rail.
 const boarding=[
  [0,.71,.032,'wood','Нижний борт'],
  [.71,.722,.018,'dark','Теневой стык'],
  [.722,.978,.032,'wood','Верхний борт'],
  [.978,1,.022,'dark','Подкладка поручня']
 ];
 function guard(points,y){
  for(let i=1;i<points.length;i++){
   const [x,z]=points[i-1],[u,v]=points[i];
   const p=(s,a)=>[x+(u-x)*s,y+a,z+(v-z)*s];
   const span=rail-cap-.046;
   for(const [a,d,w,kind,name] of boarding){
    const center=.046+(a+d)*span/2;
    b.beam(p(0,center),p(1,center),w,(d-a)*span,kind,name+' площадки');
   }
   for(const [a,w,d,k,name] of [[.023,.042,.046,'steel','Профиль ограждения'],[rail-cap/2,.05,cap,'base','Поручень площадки']])
    b.beam(p(0,a),p(1,a),w,d,k,name);
  }
 }

 function flight(x,y,start,sign,path){
  const z=i=>start+sign*run*i;
  for(let i=0;i<count-1;i++){
   const top=y+(i+1)*rise,mid=z(i+.5);
   b.beam([x-half,top-.026,mid],[x+half,top-.026,mid],run,.052,'deck','Дубовая проступь');
   path.push([x,top,mid]);
  }
  for(const side of [-1,1]){
   const edge=x+side*half;
   const point=(i,dy,offset=0)=>[edge+side*offset,y+dy,z(i)];
   const depth=.244,n=[-side,0,0],end=count-1;
   b.panel([point(0,0),point(0,rise),point(end,count*rise),point(end,count*rise-depth),point(depth/rise-1,0)],
    'trim','Ленточная тетива',{normal:n,thickness:string});
   // The shoe follows the nosings. Rise the cap between finished landing
   // heights, including the first riser, to avoid a step in the handrail.
   function strip(i,j,lo,hi,w,kind,name){
    const p=(k,line)=>point(k,line(k),(string-w)/2);
    b.panel([p(i,lo),p(j,lo),p(j,hi),p(i,hi)],kind,name,{normal:n,thickness:w});
   }
   const base=k=>(k+1)*rise,shoe=k=>base(k)+.03;
   const top=k=>rail+k/end*h/2,below=k=>top(k)-cap;
   strip(0,end,base,shoe,.036,'steel','Опорный профиль борта');
   const line=t=>k=>shoe(k)+t*(below(k)-shoe(k));
   for(const [a,d,w,kind,name] of boarding)strip(0,end,line(a),line(d),w,kind,name+' марша');
   strip(0,end,below,top,.05,'base','Поручень марша');
  }
 }

 for(let level=0;level<(core?1:2);level++){
  const y=level*h,mid=y+h/2,top=y+h;
  const path=[[left,y,front+landing/2],[left,y,front+.03]];
  flight(left,y,front,-1,path);
  const across=(turn+back)/2;
  path.push([left,mid,turn-.03],[left,mid,across],[midX,mid,across],[right,mid,across],[right,mid,turn-.03]);
  turnPassages.push({name:'Разворот на площадке '+(level+1),from:[left,mid,across],
   to:[right,mid,across],width:core?.94:1,height:2.2});
  flight(right,mid,turn,1,path);
  path.push([right,top,front+.03],[right,top,front+landing/2]);
  stairPaths.push(path);

  deck(mid,back,turn,'Поворотная площадка',.057);
  // The upper landing hangs off the two roof trimmers. Extending the
  // lower posts to it would obstruct the turn on the first landing.
  for(const z of [back+.122,turn-.106]){
   const ear=level?.054:0;
   b.beam([x0-ear,mid-.139,z],[x1+ear,mid-.139,z],.148,.164,'base','Балка поворотной площадки');
   if(level){
    for(const x of [x0-.027,x1+.027])b.beam([x,mid-.057,z],[x,top-lookoutPlan.slab,z],
     .042,.052,'steel','Подвес площадки к балке крыши');
   }else b.beam([midX,0,z],[midX,mid-.221,z],.112,.112,'base','Опора поворотной площадки');
  }
  const inset=string/2;
  guard([[x0+inset,turn],[x0+inset,back+inset],[x1-inset,back+inset],[x1-inset,turn]],mid);
  const bridge=(height,z)=>b.beam([midX-inset-.025,height+rail-cap/2,z],
   [midX+inset+.025,height+rail-cap/2,z],.05,cap,'base','Разворот поручня');
  bridge(mid,turn-.025);
  if(!level&&!core)bridge(top,front+.025);
  const a=lookoutPlan.shaftGuard-.025;
  const perimeter=[[x0-a,front+a],[x0-a,back-a],[x1+a,back-a],[x1+a,front+a]];
  // Return the rail at the exposed ends without narrowing the exit.
  perimeter.unshift([level?midX+inset+.025:x0+inset+.025,front+a]);
  perimeter.push([x1-inset-.025,front+a]);
  guard(perimeter,top);
  for(const x of level?[midX+inset,x1-inset]:[x0+inset,x1-inset]){
   const p=(d,z)=>[x+d,top+rail,z];
   b.panel([p(-.025,front),p(.025,front),p(.025,front+.01),p(-.025,front+.01)],
    'base','Стык поручня',{normal:up,thickness:cap});
  }
 }
 if(core){
  const {steps,front,back:end}=loftShaft,runUp=(front-end)/(steps-1),riseUp=h/steps;
  const path=[[left,h,front+.43],[left,h,front+.04]];
  for(let i=0;i<steps-1;i++){
   const z=front-runUp*(i+.5),top=h+(i+1)*riseUp;
   b.beam([left-half-.008,top-.021,z],[left+half+.008,top-.021,z],runUp,.042,'deck','Ступень в купол');
   path.push([left,top,z]);
  }
  path.push([left,2*h,end-.03],[left,2*h,end-.44]);
  stairPaths.push(path);
  for(const s of [-1,1]){
   const x=left+s*(half+.046);
   const p=(z,d)=>[x,h+riseUp+(front-z)/runUp*riseUp+d,z];
   const band=(a,u,k,name,w)=>b.panel([p(front,a),p(end,a),p(end,u),p(front,u)],k,name,{normal:[s,0,0],thickness:w});
   band(-riseUp,0,'trim','Тетива студии',.038);
   band(0,.82,'wood','Борт студии',.023);
   band(.82,.87,'base','Поручень студии',.044);
  }
  guard([[x0-.035,end],[x0-.035,front+.035],[midX+.035,front+.035],[midX+.035,end]],2*h);
 }
 return {stairArea:width*(front-back),approachArea:width*landing,rise,run,clearWidth,
  stairCount:core?2*count+loftShaft.steps:4*count,stairPaths,turnPassages,flights:core?3:4,landingDepth:turn-back,shaft,
  lowerSteps:2*count,upperSteps:core?loftShaft.steps:2*count,upperRise:core?h/loftShaft.steps:rise,
  upperRun:core?(loftShaft.front-loftShaft.back)/(loftShaft.steps-1):run,upperShaft:core?loftShaft:shaft,
  stairEntry:left,stairExit:core?left:right};
}
