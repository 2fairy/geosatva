// An orthographic study of three existing editor models. A shape reference,
// never a scale drawing of the nominal diameter selected in the enquiry.
import {writeFile} from 'node:fs/promises';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';

const dot=(a,b)=>a.reduce((r,x,i)=>r+x*b[i],0);
const pt=p=>p.map(x=>+x.toFixed(2)).join(' ');
const ink='#1c211c',green='#727348';
function plate(family,code){
 const {faces}=buildFrame(catalogDesign(code,family));
 const yaw=.39,pitch=.29;
 const s=Math.sin(yaw),c=Math.cos(yaw),a=Math.sin(pitch),b=Math.cos(pitch);
 const front=[b*s,a,b*c],right=[c,0,-s],down=[a*s,-b,a*c];
 const vertices=faces.flatMap(f=>f.p);
 const span=axis=>{const arr=vertices.map(p=>dot(p,axis));return [Math.min(...arr),Math.max(...arr)]};
 const [x0,x1]=span(right),[y0,y1]=span(down);
 const scale=Math.min(726/(x1-x0),513/(y1-y0));
 const xy=p=>[420+scale*(dot(p,right)-(x1+x0)/2),300+scale*(dot(p,down)-(y1+y0)/2)];
 const edges=new Map();
 const strokes=[];
 for(const face of faces){
  if(dot(front,face.n)<0)continue;
  const path=face.p.map(p=>pt(xy(p)));
  for(const [i,p] of path.entries()){
   const q=path[(i+1)%path.length],key=[p,q].sort().join('L');
   edges.set(key,(edges.get(key)??0)+1);
  }
  const shade=dot(face.n,[-.81,.44,.27]);
  const fill=face.kind==='skirt'?'#f0efe9':shade<-.55?'url(#deep)':shade<-.06?'url(#tone)':'#fff';
  strokes.push(`<path fill="${fill}" d="M${path.join('L')}Z"/>`);
 }
 const edgePaths=outline=>[...edges].filter(([,n])=>(n===1)===outline).map(([p])=>'M'+p).join('');
 const base=vertices.filter(p=>p[1]===0),origin=xy([0,0,0]);
 const radius=Math.max(...base.map(p=>Math.hypot(p[0],p[2])))*scale;
 const cx=pt([origin[0]]),cy=pt([origin[1]]);
 const shadow=`<ellipse cx="${cx}" cy="${cy}" rx="${radius.toFixed(1)}" ry="${(a*radius).toFixed(1)}"/>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 604">
 <defs>
  <pattern id="tone" patternUnits="userSpaceOnUse" patternTransform="rotate(32)" width="5.6" height="9"><path stroke="${green}" stroke-width=".92" d="M0 0V9"/></pattern>
  <pattern id="deep" patternUnits="userSpaceOnUse" patternTransform="rotate(32)" width="4" height="9"><path stroke="${ink}" stroke-width="1.85" d="M0 0V9"/></pattern>
 </defs>
 <g fill="url(#tone)" stroke="${green}" stroke-width=".8" stroke-dasharray="6 6" transform="translate(0 3) scale(1 1)">
  <ellipse cx="${cx}" cy="${cy}" rx="${(radius+27).toFixed(1)}" ry="${(a*(radius+27)).toFixed(1)}" fill="none"/>
  ${shadow}
 </g>
 ${strokes.join('\n ')}
 <g stroke="${ink}" stroke-linejoin="round" stroke-linecap="round" fill="none">
  <path stroke-width="1.7" d="${edgePaths(false)}"/>
  <path stroke-width="3.1" d="${edgePaths(true)}"/>
 </g>
</svg>\n`;
}
for(const [family,code] of [['hexa','hd6'],['tria','td6'],['zome','zd6']]){
 await writeFile(new URL('../assets/plates/'+family+'.svg',import.meta.url),plate(family,code));
}
