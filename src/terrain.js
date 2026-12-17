import {wr01Height} from './forest-terrain.js';
// Offset the WR-01 valley so the deck straddles the gentle side slope.
export const relief=(x,z)=>.26*(wr01Height(x+4,z)-1);

// Use the same triangle diagonal as the rotated PlaneGeometry, including at
// the breaks in the coarser WR-01 height field.
export function surfaceHeight(geometry){
 const {width,height,widthSegments:n,heightSegments:m}=geometry.parameters;
 const p=geometry.attributes.position;
 return (x,z)=>{
  const u=(x/width+.5)*n,v=(z/height+.5)*m;
  const i=Math.floor(u),j=Math.floor(v),a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;
  const s=u-i,t=v-j;
  return s+t<=1?p.getY(a)*(1-s-t)+p.getY(b)*s+p.getY(c)*t:
   p.getY(d)*(s+t-1)+p.getY(b)*(1-t)+p.getY(c)*(1-s);
 };
}
