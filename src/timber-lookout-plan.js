// Plan coordinates in metres, +Z towards the view. The stair, service
// riser and both chamfered decks share the same finished boundaries.
export const lookoutPlan={
  half:4.5,depth:3.9,cut:1,
  garage:{x0:-4.24,x1:.15,z0:-3.63,z1:1.78},
  shaft:{x0:1.27,x1:3.55,back:-3.38,front:-.02,landing:1.05,run:.28,string:.066},
  ducts:{x0:-.235,x1:-.025,z0:-2.95,z1:-2.72},
  studio:{x:-1.66,z:-1.26},
  guardInset:.105,guardHalf:.025,shaftGuard:.06,
  slab:.27
};

// A true parallel offset keeps the corner glazing and deck fascia parallel.
export function outline(inset=0){
  const {half,depth,cut}=lookoutPlan;
  const x=half-inset,z=depth-inset,d=cut-(2-Math.SQRT2)*inset;
  return [[-x,-z],[x,-z],[x,z-d],[x-d,z],[d-x,z],[-x,z-d]];
}
export function footprint(p){
  return Math.abs(p.reduce((a,[x,z],i)=>a+x*p.at(i-1)[1]-z*p.at(i-1)[0],0))/2;
}
export function course(b,inset,y,width,depth,kind,name){
  const p=outline(inset);
  for(const [i,[x,z]] of p.entries()){
    const [u,v]=p[(i+1)%p.length];
    b.beam([x,y,z],[u,y,v],width,depth,kind,name);
  }
}

// A straight loft flight above the ascending half of the garden stair.
export const entryShaft={...lookoutPlan.shaft,x1:3.37,back:-3,run:.24};
export const loftShaft={x0:1.27,x1:2.32,front:.4,back:-1.485,steps:14};
