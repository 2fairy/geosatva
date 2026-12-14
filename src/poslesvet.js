// Послесвет v1, sakura-tree-studio/src/tree.ts — deterministic branch generator.
import * as T from 'three';
export function rng(seed){let a=seed|0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}


export function generate(seed,kind,revision=3) {
  const r=rng(seed),branches =[];
  const history=r(),lean=(r()-.5)*.8,heading=r()*Math.PI*2;
  const height=kind==='birch'?3.8:kind==='pine'?6.9:kind==='oak'?1.65+history*.45:2.1+history*.7+(revision>=3?(history-.5)*1.3:0);
  const base=kind==='oak'?.68:kind==='birch'?.22:kind==='pine'?.32:.43;
  function add(start ,dir ,length ,radius ,parent ,depth ,droop=0){
  const id=branches.length,side=new T.Vector3((r()-.5)*.4,0,(r()-.5)*.4);
  const points=Array.from({length:7},(_,i)=>{const t=i/6;return start.clone().addScaledVector(dir,length*t).addScaledVector(side,Math.sin(t*Math.PI)*length*.3).add(new T.Vector3(0,Math.sin(t*Math.PI)*length*(depth<2?.23:.12)-droop*t*t,0));});
  const b={id,parent,depth,radius,points,end:points[6],dir:points[6].clone().sub(points[4]).normalize()};branches.push(b);return b;
  }
  const trunk=add(new T.Vector3(),new T.Vector3(lean,1,.08).normalize(),height,base,-1,0);
  // Buttress roots emerge from the same base, taper into the soil.
  for(let j=0;j<7;j++){const a=j*Math.PI*2/7+r()*.4;add(new T.Vector3(0,.2,0),new T.Vector3(Math.cos(a),-.13,Math.sin(a)).normalize(),.9+r()*.8,base*.42,0,8);}
  function fork(b ,depth ,len ,angle ){
  if(depth>4)return;
  const n=depth<3?3:2;
  for(let j=0;j<n;j++){
  const a=angle+(j-(n-1)/2)*(depth===1?.9:1.05)+(r()-.5)*.65;
  let up=depth===1?.38+r()*.42:.34+r()*.65;
  if(kind==='oak')up*=.65;
  if(kind==='birch')up+=.2;
  if(kind==='willow'&&depth>=3)up=-.7-r()*.6;
  const radial=new T.Vector3(Math.cos(a),up,Math.sin(a)).normalize();
  const dir=b.dir.clone().multiplyScalar(depth===1?.15:.37).addScaledVector(radial,.8).normalize();
  const start=b.points[depth===1?6:4+Math.floor(r()*3)];
  const length=len*(.7+r()*.55)*(revision>1?(1+(history-.5)*.25):1)*(kind==='willow'&&depth===4?1.9:1);
  const child=add(start,dir,length,b.radius*(1-b.points.indexOf(start)/6*.65)*.8,b.id,depth,kind==='willow'&&depth>2?length*.38:0);
  fork(child,depth+1,len*.66,a+(r()-.5)*.5);
  }
  }
  if(kind==='pine'){
  for(let tier=0;tier<7;tier++){const y=1.6+tier*.72;for(let j=0;j<5;j++){
  const a=j*1.256+tier*1.9+r()*.35, length=(3.1-tier*.36)*(.8+r()*.3);
  const start=new T.CatmullRomCurve3(trunk.points).getPoint(Math.min(.97,y/height));
  const b=add(start,new T.Vector3(Math.cos(a),.08+r()*.1,Math.sin(a)).normalize(),length,.12*(1-tier*.09),0,1);
  fork(b,3,length*.4,a);
  }}
  }else{
  const count=kind==='birch'?6:kind==='oak'?5:revision>=3?5+Math.floor(history*4):7;
  for(let j=0;j<count;j++){
  const a=j*2.399+heading+(r()-.5)*.35;
  const y=.55+j*.065;
  const start=trunk.points[Math.min(6,Math.floor(y*6))];
  const length=(kind==='birch'?1.5:kind==='oak'?2.65:2.05)*(revision>1?(.7+r()*.65):1)*(revision>=3?(.8+Math.cos(a-heading)*.27+history*.35):1);
  const direction=new T.Vector3(Math.cos(a)*(kind==='birch'?.6:1),.35+r()*.7,Math.sin(a)).normalize();
  if(kind==='oak'){direction.y*=.4;direction.normalize();}
  if(revision>1){direction.x+=lean*.7; if(history>.72&&j===2)direction.y*=.3;direction.normalize();}
  const b=add(start,direction,length,Math.min(base*(.55-j*.027),base*(1-trunk.points.indexOf(start)/6*.65)*.85),0,1);
  if(!(revision>=3&&history>.6&&j===1))fork(b,2,kind==='birch'?1.05:1.35,a);
  }
  }
  if(revision>=3&&kind!=='pine'){
  const lift=.5+history*.85,stretch=.83+(1-history)*.25;
  for(const b of branches){for(const p of b.points){const h=Math.max(0,p.y-height*.55);const side=p.x*Math.cos(heading)+p.z*Math.sin(heading);p.y+=h*(lift-.85)+Math.max(0,side)*h*.11;p.x=p.x*stretch+Math.cos(heading)*h*history*.22;p.z=p.z*stretch+Math.sin(heading)*h*history*.22;}b.end=b.points[6];b.dir=b.points[6].clone().sub(b.points[4]).normalize();}
  }
  return{branches,seed,kind};
}
