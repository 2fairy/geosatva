import {ShapeUtils,Vector2,Vector3} from 'three';

// Sculta's OBJ contains simple face loops. Project each face separately
// so the inner wall of a turned part can never be bridged by a rim cap.
export function triangulateFace(points,face){
 const n=face.length;
 if(n<3||new Set(face).size!==n||face.some(i=>!Number.isInteger(i)||i<0||3*i+2>=points.length))
  throw Error('Invalid Sculta face');
 const vertices=face.map(i=>new Vector3().fromArray(points,3*i));
 const normal=new Vector3(),cross=new Vector3();
 for(let i=0;i<n;i++)normal.add(cross.crossVectors(vertices[i],vertices[(i+1)%n]));
 const axis=normal.toArray().map(Math.abs);
 const k=axis.indexOf(Math.max(...axis));
 const loop=vertices.map(v=>new Vector2(v.getComponent((k+1)%3),v.getComponent((k+2)%3)));
 const area=ShapeUtils.area(loop),sign=Math.sign(area);
 if(!sign)throw Error('Degenerate Sculta face');
 function turn(i,j,l){
  const a=loop[i],b=loop[j],c=loop[l];
  return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 }
 // Retain the previous diagonals and vertex order on convex stock.
 if(loop.every((_,i)=>sign*turn(i,(i+1)%n,(i+2)%n)>0)){
  const out=[];
  for(let i=2;i<n;i++)out.push(face[0],face[i-1],face[i]);
  return out;
 }
 const out=[];
 let covered=0;
 for(const [a,b,c] of ShapeUtils.triangulateShape(loop,[])){
  const d=turn(a,b,c);
  covered+=Math.abs(d)/2;
  if(d*sign>0)out.push(face[a],face[b],face[c]);
  else out.push(face[a],face[c],face[b]);
 }
 if(out.length!==3*(n-2)||Math.abs(covered-Math.abs(area))>1e-8*Math.abs(area))
  throw Error('Invalid concave Sculta face');
 return out;
}
