import {readFileSync,writeFileSync} from 'node:fs';
import {footprintChange} from '../src/footprint-change.js';
import {roofGroups} from '../src/rebuild.js';
import {layout} from '../src/composition.js';
import {buildFrame} from '../src/model.js';
const load=k=>JSON.parse(readFileSync('output/'+k+'.json'));
const rows=[];
for(let i=0;i<10;i++){
 const {name,c,a,b,r}=load('after'+i),old=load('before'+i);
 const groups=roofGroups(layout(c)).length,actual=roofGroups(layout(r)).length;
 const change=footprintChange(c,r);
 console.log(i+1,groups,actual,change.lost.toFixed(1),change.gained.toFixed(1),b.basins,b.contacts);
 if(!b||b.open||b.clash||b.invalid||b.contacts||b.basins||b.span>2.1||b.area>3.3||groups!==actual)throw Error(name);
 const frame=buildFrame(old.c,{preview:true});
 const key=(a,b)=>[a.join(),b.join()].sort().join('|');
 const boundary=new Set(frame.edges.filter(e=>Math.max(Math.abs(e.a[1]),Math.abs(e.b[1]))>1e-6&&e.signature.split(',').length!==2).map(e=>key(e.a,e.b)));
 for(const edge of old.a.edges)if(boundary.has(key(edge[0],edge[1])))edge[2]=2;
 if(old.a.edges.filter(e=>e[2]===2).length!==old.a.open)throw Error('boundary '+name);
 const compact=m=>({...m,edges:m.edges.map(([a,b,k])=>[...a,...b,k].map(x=>+x.toFixed(4)))});
 rows.push({name,groups,change,a:compact(old.a),b:compact(b),old:old.b&&compact(old.b)})
}
writeFileSync('examples/ten.html',readFileSync('scripts/ten-template.html','utf8').replace('/*DATA*/',JSON.stringify(rows)))
