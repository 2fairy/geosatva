import {component} from './model-details.js';

// Map the two rings of a convex Sculta blank to the scribed edges,
// preserving the winding in editor XZ. The centre cassette is square.
export function cassettePanel(base,at,lo,hi){
 const n=base.outline.length,geo=component(n===5?'cornerBlank':'stem');
 const p=geo.attributes.position;
 const keys=new Map();
 for(let j=0;j<p.count;j++){
  const x=p.getX(j),z=p.getZ(j);
  if(Math.hypot(x,z)>.1)keys.set(Math.atan2(z,x),true);
 }
 const angles=[...keys.keys()].sort((a,b)=>b-a);
 if(angles.length!==n)throw Error('Sculta cassette ring has changed');
 const rim=base.outline.map(at);
 const centre=[0,1].map(k=>rim.reduce((sum,q)=>sum+q[k]/n,0));
 for(let j=0;j<p.count;j++){
  const x=p.getX(j),z=p.getZ(j);
  const v=Math.hypot(x,z)<.1?centre:rim[angles.indexOf(Math.atan2(z,x))];
  p.setXYZ(j,v[0],p.getY(j)>0?hi:lo,v[1]);
 }
 geo.deleteAttribute('uv');geo.computeVertexNormals();
 return geo;
}
