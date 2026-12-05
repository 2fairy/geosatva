import {scene,titles} from '../src/ten-scenes.js';
import {buildFrame} from '../src/model.js';
import {rebuild} from '../src/rebuild.js';
import {writeFileSync} from 'node:fs';
import {dist,mag,sub,cross} from '../src/geometry.js';
function scan(m){
 const v=m.rails.validation;
 return {open:m.strictPanels.openEdges,missing:+m.strictPanels.missingArea.toFixed(1),invalid:v.invalid,clash:v.clashes,contacts:v.noContact,basins:m.drainage?.counts.basins??null,parts:m.parts.length,panels:m.faces.length,span:+Math.max(...m.edges.map(e=>dist(e.a,e.b))).toFixed(2),area:+Math.max(...m.faces.map(({p})=>p.slice(1,-1).reduce((a,q,i)=>a+mag(cross(sub(q,p[0]),sub(p[i+2],p[0])))/2,0))).toFixed(2),edges:m.rails.rails.map(r=>[r.a,r.b,!r.solid.valid||r.clashes.length||r.noContact||!r.fit?1:0])}
}
for(const [i,name] of titles.entries()){
 const c=scene(i),m=buildFrame(c),a=scan(m),r=rebuild(c),b=r?scan(buildFrame(r)):null;
 console.log(i,name,a.open,a.clash,a.invalid,a.contacts,a.span,a.area,'=>',b?.parts,b?.open,b?.span);
 writeFileSync('output/'+process.argv[2]+i+'.json',JSON.stringify({name,c,a,b,r}))
}
