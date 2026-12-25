// Lookout ground floor. The gate is modelled in the raised position, including
// the horizontal part inside the garage. No cutaway or disabled collision
// is needed to get through it. Dimensions refer to the finished opening.
export function raisedGate(b,left,right,head,top){
 const front=(x,u,y,v,z,t,kind,name)=>b.panel([[x,y,z],[u,y,z],[u,v,z],[x,v,z]],kind,name,{normal:[0,0,1],thickness:t});
 paving(b,left,right,1.78,'Подъезд к гаражу');
 // The exterior blockwork is pale, the garage side carries a darker
 // washable dado and a single linear wall light behind the car.
 front(left,right,0,1.14,-3.454,.016,'dark','Защитная панель гаража');
 front(left,right,1.14,top,-3.456,.014,'concrete','Отделка внутри гаража');
 const center=(left+right)/2;
 front(center-1.11,center-.095,2.025,2.13,-3.412,.044,'dark','Светильник гаража');
 front(center-1.085,center-.12,2.043,2.112,-3.405,.007,'plaster','Рассеиватель светильника');
 for(const x of [left-.072,right]){
  front(x,x+.072,0,head,1.804,.024,'steel','Стойка ворот');
  front(x+.009,x+.063,.11,.21,1.816,.012,'dark','Датчик ворот');
 }
 front(left-.072,right+.072,head,head+.103,1.804,.024,'steel','Наличник ворот');
 front(left-.072,right+.072,head+.103,head+.12,1.795,.015,'dark','Шов над воротами');
 // Section break behind the lintel. Rails run on either side of the
 // overhead sections and stop short of the rear utility risers.
 const pivot=1.39,rail=head+.22,drop=.20,z0=pivot-(head-drop);
 for(const x of [left+.025,right-.025]){
  const railSide=(a,c,lo,hi,name)=>b.panel([[x,lo,a],[x,hi,a],[x,hi,c],[x,lo,c]],
   'steel',name,{normal:[1,0,0],thickness:.02});
  railSide(z0-.035,pivot+.01,rail-.061,rail+.018,'Направляющая ворот');
  for(const z of [z0+.05,pivot-.08])railSide(z,z+.03,rail+.018,top,'Подвес ворот');
 }
 const step=(pivot-z0)/5;
 for(let i=0;i<5;i++){
  const z=z0+step*i,d=z+step-.006,a=left+.04,c=right-.04;
  b.panel([[a,rail,z],[c,rail,z],[c,rail,d],[a,rail,d]],'dark','Поднятая секция ворот',
   {normal:[0,1,0],thickness:.043});
  front(a,c,rail-.045,rail-.023,d+.004,.004,'steel','Стык секций ворот');
 }
 front(left+.04,right-.04,head,head+drop,pivot+.05,.044,'dark','Нижняя секция ворот');
 front(left+.04,right-.04,head,head+.026,pivot+.057,.007,'steel','Кромка ворот');
 front((left+right)/2-.18,(left+right)/2+.18,head+.067,head+.105,pivot+.068,.018,'steel','Ручка ворот');
}

// Set the front door on the existing landing. The leaf is shown open
// outwards against the right jamb, leaving the full stair route intact.
export function gardenEntry(b,shaft,top){
 const {x0,x1,front,landing}=shaft,z=front+landing;
 paving(b,x0,2.51,z,'Подход к двери');
 const left=1.333,right=2.445,head=2.23;
 const band=(a,d,y,v,k,name,t=.075)=>b.panel([[a,y,z],[d,y,z],[d,v,z],[a,v,z]],k,name,
  {normal:[0,0,1],thickness:t});
 band(x0,left,0,head,'dark','Левый косяк входа');
 band(right,right+.065,0,head,'dark','Правый косяк входа');
 band(x0,x1,head,head+.067,'dark','Коробка входной двери');
 band(x0,x1,head+.067,top,'plaster','Над входом');
 band(right+.065,x1,0,head,'plaster','Стена у двери',.13);
 const cheek=(x,lo,hi,a,d,k,name,t)=>b.panel([[x,lo,a],[x,hi,a],[x,hi,d],[x,lo,d]],k,name,
  {normal:[1,0,0],thickness:t});
 cheek(right+.05,.016,head-.012,z+.004,z+right-left,'door','Открытая входная дверь',.047);
 for(const y of [.24,1.8])cheek(right+.062,y,y+.12,z+.007,z+.034,'steel','Петля двери',.012);
 const end=z+right-left-.094;
 for(const y of [.8,1.18])cheek(right+.003,y,y+.025,end-.025,end,'dark','Розетка ручки',.061);
 cheek(right-.058,.79,1.214,end-.025,end,'steel','Ручка двери',.024);
 // Solid sides to the landing, separated from the stair stringers.
 for(const x of [x0,x1+.084])cheek(x,0,top,front,z,'plaster','Откос входа',.084);
}

function paving(b,left,right,from,name){
 const run=(3.9-from)/4;
 for(let i=0;i<4;i++){
  const z=from+run*i+.003,d=z+run-.006;
  b.panel([[left,0,z],[right,0,z],[right,0,d],[left,0,d]],'concrete',name,
   {normal:[0,1,0],thickness:.065});
 }
}

// createCover restores its original terrain on a model change. Grade the
// display mesh *after* that reset. Leave the structural datum and walk
// tests alone. One extra grid interval keeps the edge triangles level.
export function gradeLookout(ground){
 const p=ground.attributes.position;
 const {width,widthSegments,height,heightSegments}=ground.parameters;
 for(let i=0;i<p.count;i++){
  const d=Math.max(Math.abs(p.getX(i))-4.5-width/widthSegments,Math.abs(p.getZ(i))-3.9-height/heightSegments,0);
  if(d>=1.2)continue;
  const t=d/1.2;
  p.setY(i,-.014+(p.getY(i)+.014)*t*t*(3-2*t));
 }
 p.needsUpdate=true;
 ground.computeVertexNormals();
}
