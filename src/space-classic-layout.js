function datum(modules){
 const depth=x=>{
  const m=modules.find(q=>q.r>=x)??modules.at(-1);
  return m.back[0]+(m.back[1]-m.back[0])*(x-m.l)/m.width;
 };
 return (l,r)=>{
  const knots=[l,...modules.filter(q=>q.r>l&&q.r<r).map(q=>q.r),r];
  const a=depth(l),b=depth(r),slope=(b-a)/(r-l);
  const excess=Math.max(...knots.map(x=>a+slope*(x-l)-depth(x)));
  // One straight bearing for the whole removable half. At a sharp
  // change of slope a level chord may preserve more of the seat.
  const min=Math.min(...knots.map(depth));
  const flat=Math.min(a,b)-excess<.545;
  const line=x=>(flat?min:a+slope*(x-l)-excess)-.013;
  return {l,r,width:r-l,knots,line,depth,back:[line(l),line(r)]};
 };
}

// Keep the upholstery chord, openable backs and printed guide in agreement.
export function classicLayout(sofa){
 const {width,modules}=sofa;
 const fit=datum(modules),end=width/2,armWidth=Math.min(.142,width*.077),inside=end-armWidth-.005;
 const seats=width>=1.4?[fit(-inside,-.004),fit(.004,inside)]:[fit(-inside,inside)];
 const arms=[fit(-end+.004,-inside-.004),fit(inside+.004,end-.004)].map(m=>{
  const stop=Math.min(...m.back)-.018;
  return {...m,line:()=>stop,back:[stop,stop]};
 });
 return {seats,arms,inside};
}
