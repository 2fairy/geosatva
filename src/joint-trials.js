// Repeatable free-placement cases shared by the comparison and editor.
import {layout,preset} from './composition.js';
import {dot,mul,sub} from './geometry.js';

const eps=1e-7;
const xyz=p=>[p.x,p.y,p.z];

export const trialId=r=>[r.family,r.type,r.count,r.depth,r.offset,r.bearing,r.size].join('_');
export const findTrial=id=>id?Array.from(trialCases()).find(r=>trialId(r)===id):undefined;

export function* trialCases(){
 for(const family of ['equal','graded'])for(const depth of [-3,-.6,0,.2,1.25,3,7,12])
  for(const offset of [-1.4,0,1.6])for(const bearing of [0,37])
   yield {family,type:'row',count:2,depth,offset,bearing};
 for(const type of ['row','court'])for(const count of [4,6,8])for(const family of ['uniform','varied'])
  for(const depth of [-1.5,0,1.25,3.8])for(const offset of [-.7,.7])
   yield {family,type,count,depth,offset,bearing:''};
 for(const family of ['manual-hex-hex','manual-hex-pent','manual-pent-pent'])
  for(const depth of [-2,0,.2,2])for(const offset of [-1.3,0,1.6])for(const bearing of [0,37])
   yield {family,type:'row',count:2,depth,offset,bearing};
 for(const size of [.1,.45,1.2,1.6])for(const bearing of [-77,0,53])
  yield {family:'nested',type:'row',count:2,depth:'',offset:'',bearing,size};
 for(const depth of [-6,-12,-25])for(const offset of [0,.6])
  yield {family:'long-gap',type:'row',count:2,depth,offset,bearing:0};
 for(const depth of [-1,0,1.5,50])for(const offset of [-.8,0,.8])
  yield {family:'roof',type:'temple',count:5,depth,offset,bearing:38};
 for(const depth of [-1,0,1.5,50])for(const offset of [-.8,0,.8])
  yield {family:'roof-manual',type:'temple',count:2,depth,offset,bearing:38};
}

export function trialConfig(trial){
 const {family,type,count,bearing,depth,offset}=trial,c=preset(type,count,true);
 c.stock={width:95,depth:45,proportional:false,compensate:true};
 for(const [i,n] of c.nodes.slice(1).entries()){
  n.depth=depth*(i%2?.75:1);n.offset=offset*(i%2?-1:1);
  if(bearing!=='')n.bearing=bearing;
  if(family==='roof'&&n.dir!=='top'){n.depth=0;n.offset=0;delete n.bearing}
  if(family==='graded'||family.startsWith('manual'))Object.assign(n,{w:8,l:4.7,h:4.3});
  if(family==='varied')Object.assign(n,{w:[4.8,7.6,6.4][i%3],l:[7.2,5.5,6.4][i%3],h:[2.9,3.4,3.6][i%3]});
 }
 if(family==='nested'){
  const b=c.nodes[1],{size:s}=trial;
  Object.assign(b,{w:s,l:s*.8,h:s*.5});
  const [root,child]=layout(c),d=sub(xyz(root),child.link.nominal);
  b.depth=-dot(child.link.normal,d);b.offset=dot(child.link.tangent,d);
 }
 if(family.startsWith('manual')||family==='roof-manual'){
  const [parent,child]=layout(c),[,parentKind,childKind]=family==='roof-manual'
   ?['roof','pent','hex']:family.split('-');
  const choose=(p,kind,dir)=>p.local.faces.map((f,i)=>({f,i}))
   .filter(({f})=>f.kind===kind&&f.p.every(v=>v[1]>eps))
   .sort((a,b)=>dot(dir,b.f.n)-dot(dir,a.f.n))[0].i;
  const n=child.link.portalNormal;
  c.nodes[1].parentFace=choose(parent,parentKind,n);
  c.nodes[1].childFace=choose(child,childKind,mul(n,-1));
 }
 return c
}
