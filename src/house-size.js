// Lay a single rigid copy of the reference crown on each facet's own plane.
// Polygon clipping is only at facet boundaries and never rescales the template.
import {add,sub,mul,dot,cross,dist,mean,mag,unit} from './geometry.js';
const key=v=>v.map(q=>Math.round(q*1e7)).join('/');
const area=p=>p.length<3?0:mag(p.slice(1,-1).reduce((a,v,i)=>add(a,cross(sub(v,p[0]),sub(p[i+2],p[0]))),[0,0,0]))/2;
function hull(points,n){
 const u=unit(sub(points[1],points[0])),v=cross(n,u),pts=[...new Map(points.map(p=>[key(p),p])).values()].map(p=>({p,x:dot(p,u),y:dot(p,v)})).sort((a,b)=>a.x-b.x||a.y-b.y);
 const chain=ps=>{const out=[];for(const p of ps){while(out.length>1){const a=out.at(-2),b=out.at(-1);if((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)>1e-10)break;out.pop()}out.push(p)}return out.slice(0,-1)};
 return [...chain(pts),...chain([...pts].reverse())].map(q=>q.p);
}
function half(poly,n,k){
 const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],s=dot(n,a)-k,t=dot(n,b)-k;
 if(s>=-1e-9)out.push(a);if((s>1e-9&&t< -1e-9)||(s< -1e-9&&t>1e-9))out.push(add(a,mul(sub(b,a),s/(s-t))))}
 return out.filter((p,i)=>dist(p,out[(i+1)%out.length])>1e-9)
}
const det=(a,b)=>a[0]*b[1]-a[1]*b[0];
function lay(P,n,k,tile,masterArea,turn){
 const O=mul(mean(P),k),r=Math.abs(n[1])>.999999?[1,0,0]:unit(cross([0,1,0],n)),up=cross(n,r),u=turn?up:r,v=turn?mul(r,-1):up;
 const flat=p=>[dot(sub(mul(p,k),O),u),dot(sub(mul(p,k),O),v)],bounds=P.map(flat);
 const A=add(tile[0],tile[1]),B=add(tile[1],tile[2]),D=det(A,B);
 const lattice=bounds.map(p=>[det(p,B)/D,det(A,p)/D]),ext=i=>[Math.floor(Math.min(...lattice.map(p=>p[i])))-1,Math.ceil(Math.max(...lattice.map(p=>p[i])))+1];
 const [i0,i1]=ext(0),[j0,j1]=ext(1);
 if((i1-i0+1)*(j1-j0+1)>18000)throw RangeError('Слишком много ячеек для интерактивного вида при таких пропорциях');
 const planes=bounds.map((p,i)=>{const b=bounds[(i+1)%bounds.length],m=unit([p[1]-b[1],b[0]-p[0]]);return [m,dot(m,p)]});
 const cells=[];let penalty=0;
 for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const off=add(mul(A,i),mul(B,j)),raw=tile.map(p=>add(p,off));let q=raw;
 for(const [m,d] of planes){q=half(q,m,d);if(q.length<3)break}
 if(q.length<3)continue;
 const poly=q.map(([x,y])=>add(O,add(mul(u,x),mul(v,y)))),ar=area(poly);if(ar<1e-9)continue;
 const whole=Math.abs(ar-masterArea)<1e-8*masterArea;
 if(!whole){penalty+=1+Math.max(0,.17-ar/masterArea)*24}
 cells.push({p:poly,whole,master:raw.map(([x,y])=>add(O,add(mul(u,x),mul(v,y))))})
 }return {cells,score:Math.round(penalty*1e5)}
}
// A triangular carrier is repeatable without offcuts. Its reference motif is
// the central hexagon and three tips left by cutting each side at its thirds.
// Each carrier at k=1 is represented by k² rigid translations/half-turns at k.
function repeated(P,k){
 const C=mean(P),O=mul(C,k),cells=[];let carriers=0,sample;
 for(let i=0;i<P.length;i++){const a=sub(P[i],C),b=sub(P[(i+1)%P.length],C);
 const t=(s,r)=>add(O,add(mul(a,s),mul(b,r)));
 function one(A,B,D){carriers++;const tri=[A,B,D],hex=[],corners=[];sample??=tri;
 for(let j=0;j<3;j++){const v=tri[j],w=tri[(j+1)%3];hex.push(add(v,mul(sub(w,v),1/3)),add(v,mul(sub(w,v),2/3)))}
 for(let j=0;j<3;j++)corners.push([tri[j],hex[2*j],hex[(2*j+5)%6]]);
 for(const [role,p] of [hex,...corners].entries())cells.push({p,whole:true,ref:i+'/'+role})
 }
 for(let s=0;s<k;s++)for(let r=0;r<k-s;r++){
 one(t(s,r),t(s+1,r),t(s,r+1));if(s+r+1<k)one(t(s+1,r+1),t(s,r+1),t(s+1,r))
 }
 }return {cells,carriers,sample}
}
export function growHouse(base,k,crown,strict=false){
 if(k===1&&!strict)return base;if(![1,2,3].includes(k))throw RangeError('Допустим размер ×1, ×2 или ×3');
 const C=mean(crown),tile=crown.map(v=>[v[0]-C[0],C[2]-v[2]]),masterArea=area(crown);
 const cells=base.cells||[base],groups=new Map();
 cells.forEach((s,j)=>s.faces.forEach((f,i)=>{const id=f.panelId||j+'/'+i;if(!groups.has(id))groups.set(id,{n:f.n,points:[],slabs:[]});const g=groups.get(id);g.points.push(...f.p);g.slabs.push(j)}));
 const res=cells.map(s=>({floor:s.floor.map(v=>mul(v,k)),caps:s.caps?.map(pl=>({...pl,p:pl.p.map(v=>mul(v,k))})),faces:[],shell:s.faces.map(f=>({p:[mul(f.p[0],k)],n:f.n}))}));
 let count=0,carriers=0,sample;for(const [id,g] of groups){const P=hull(g.points,g.n);
 // Both candidate orientations retain both symmetry axes; prefer fewer narrow offcuts.
 const grid=strict?repeated(P,k):[lay(P,g.n,k,tile,masterArea,false),lay(P,g.n,k,tile,masterArea,true)].sort((a,b)=>a.score-b.score)[0];
 sample??=grid.sample;carriers+=grid.carriers||0;count+=grid.cells.length;if(!strict&&count>4500)throw RangeError('При этих пропорциях получается больше 4500 ячеек на купол');
 grid.cells.forEach(({p,whole,master,ref},i)=>{for(const j of g.slabs){let q=p;for(const cap of res[j].caps||[]){q=half(q,mul(cap.n,-1),-dot(cap.n,cap.p[0]));if(!q.length)break}
 if(area(q)>1e-9)res[j].faces.push({p:q,n:g.n,panelId:id+'/T'+i,original:whole,master,ref:strict?id+'/'+ref:null,fullArea:strict?area(p):masterArea})}})
 }
 return {cells:res,floor:base.floor.map(p=>mul(p,k)),faces:res.flatMap(c=>c.faces),stock:{p:crown,area:masterArea,strict,carriers,sample}}
}
