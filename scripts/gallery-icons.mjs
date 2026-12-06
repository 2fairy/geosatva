// Refresh the visible gallery from the assembled shells. Keep symbols for saved scenes.
import {readFile,writeFile} from 'node:fs/promises';
import {designs,makeDesign} from '../src/gallery.js';
import {autoTower} from '../src/rebuild.js';
import {buildFrame} from '../src/model.js';
import {silhouette} from '../src/silhouette.js';

const file=new URL('../assets/shapes.svg',import.meta.url);
let svg=await readFile(file,'utf8');
const tones=['#a7a7a7','#c6c6c6','#dedede','#f1f1f1'];
const round=n=>Math.round(n*10)/10;
for(const [id] of designs){
 const model=buildFrame(autoTower(makeDesign(id)));
 const {faces,x,y,scale}=silhouette(model.faces);
 const polygons=faces.map(f=>{
  const points=f.points.map(([u,v])=>[round(58+(u-x)*scale),round(36+(v-y)*scale)].join(',')).join(' ');
  return '<polygon fill="'+tones[f.tone]+'" points="'+points+'"/>';
 });
 const symbol='<symbol id="'+id+'" viewBox="0 0 116 72" stroke="#454545" stroke-width=".94" stroke-linejoin="round">\n'+polygons.join('\n')+'\n</symbol>';
 const pattern=new RegExp('<symbol id="'+id+'".*?</symbol>','s');
 svg=pattern.test(svg)?svg.replace(pattern,symbol):svg.replace('</svg>',symbol+'\n</svg>');
}
await writeFile(file,svg);
