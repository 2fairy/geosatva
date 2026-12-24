import * as T from 'three';

// Elevation and plan symbols, in metres. Only annotations in the viewer.
// These never participate in picking, opening checks, parts or export.
function annotation(group,points,color,x,y,z,vertical=false){
 const outline=new T.Shape(points.map(([a,b])=>new T.Vector2(a,b)));
 const tag=new T.Mesh(new T.ShapeGeometry(outline),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
 tag.position.set(x,y,z);
 if(vertical)tag.rotation.x=-Math.PI/2;
 group.add(tag);
}
const paper=0xefe9d4,ink=0x354647;
function person(group,x,z,side){
 const p=new T.Group();
 p.position.set(x,0,z);p.rotation.y=side?Math.PI/2:0;
 const pts=[[-.077,1.56],[-.093,1.67],[-.062,1.73],[0,1.75],[.069,1.73],[.094,1.66],[.077,1.56],[.056,1.52],[.06,1.47],[.191,1.414],[.241,1.22],[.259,.91],[.24,.806],[.195,.81],[.185,.929],[.149,1.185],[.15,.88],[.12,.458],[.087,.102],[.14,.033],[.133,0],[.012,0],[.018,.12],[.014,.458],[0,.764],[-.075,.45],[-.134,.077],[-.122,.016],[-.14,0],[-.269,0],[-.265,.032],[-.205,.09],[-.178,.47],[-.167,.864],[-.151,1.206],[-.203,.947],[-.21,.824],[-.253,.805],[-.279,.914],[-.237,1.23],[-.202,1.41],[-.055,1.48],[-.053,1.528]];
 annotation(p,pts,paper,0,0,0);
 group.add(p);
}
function vehicle(group,x,z,plan){
 const layer=(outline,color,d)=>annotation(group,outline,color,x,plan?.018+d:0,z+(plan?0:d),plan);
 if(plan){
  layer([[-.81,-2.14],[-.9,-1.62],[-.9,1.68],[-.8,2.1],[-.45,2.2],[.45,2.2],[.8,2.1],[.9,1.68],[.9,-1.62],[.81,-2.14],[0,-2.2]],paper,0);
  layer([[-.8,-1.23],[-.78,.99],[-.66,1.46],[.66,1.46],[.78,.99],[.8,-1.23],[.59,-1.38],[-.59,-1.38]],ink,.006);
  layer([[-.673,-.612],[-.66,.983],[.66,.983],[.673,-.612]],paper,.012);
 }else{
  for(const a of [-.72,.72])layer([[a-.123,0],[a-.123,.43],[a+.123,.43],[a+.123,0]],0x192425,0);
  layer([[-.85,.19],[-.9,.51],[-.88,.84],[-.76,1],[-.59,1.43],[-.48,1.48],[.48,1.48],[.59,1.43],[.76,1],[.88,.84],[.9,.51],[.85,.19]],paper,.01);
  layer([[-.687,.94],[-.529,1.391],[.529,1.391],[.687,.94]],ink,.018);
  layer([[-.8,.756],[-.78,.607],[-.49,.592],[-.27,.615],[.27,.615],[.49,.592],[.78,.607],[.8,.756]],0xb36848,.018);
  layer([[-.795,.342],[-.76,.257],[.76,.257],[.795,.342]],ink,.018);
  layer([[-.255,.428],[-.255,.538],[.255,.538],[.255,.428]],ink,.018);
 }
}

export function scaleGuide(model,angle){
 const group=new T.Group(),side=angle==='profile',park=model.levels.openings.find(p=>p.name==='Место автомобиля');
 if(angle==='yard'){
  if(park)vehicle(group,park.from[0],(park.from[2]+park.to[2])/2,true);
 }else{
  const {type}=model.config;
  const x=type==='lookout'?1.84:type==='saucer'?1.37:model.bounds[0][1]+.5;
  person(group,side?model.bounds[0][1]+.1:x,side?-1.35:model.bounds[2][1]+.17,side);
  if(park&&!side)vehicle(group,park.from[0],model.bounds[2][1]+.1,false);
 }
 return group;
}
