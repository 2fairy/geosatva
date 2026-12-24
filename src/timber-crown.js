import {mean,sub} from './geometry.js';

// Keep the exact second TRIA course, including the widened door bay. Three
// rim edges meet one shoulder node, the five broad returns close the gaps,
// and only five rafters run to the pole. One facet stays one cassette even
// when the outer sheet is later divided into several blanks.
export function buildCrown(b,ring,top,center,c){
 const sectors=5,fan=ring.length/sectors;
 if(!Number.isInteger(fan))throw new RangeError('Для макушки нужно пять равных секторов TRIA');
 const at=i=>ring[i%ring.length];
 const rear=ring.reduce((j,p,i)=>p[2]<ring[j][2]?i:j,0);
 const base=mean(ring);
 const radius=ring.reduce((sum,[x,,z])=>sum+Math.hypot(x-center[0],z-center[2]),0)/ring.length;
 // On tall lenses draw the shoulder inward to keep the roof convex at
 // the fixed window belt. The catalogue ring is slightly eccentric in Z.
 // Follow most of that shift while leaving the pole on the house axis.
 const tall=Math.max(0,Math.min(1,(c.height-4.4)/2));
 const reach=radius*(.675-.05*tall);
 const height=base[1]+(top[1]-base[1])*(.63-.13*tall);
 const shoulder=Array.from({length:sectors},(_,i)=>{
  const angle=(2*i+1)*Math.PI/sectors-Math.PI;
  return [center[0]+reach*Math.sin(angle),height,center[2]+.8*(base[2]-center[2])+reach*Math.cos(angle)];
 });
 let count=0;
 function cassette(p,name){
  const face=b.panel(p,'metal',name,{normal:sub(mean(p),center),cell:'Макушка TRIA · '+(++count)});
  for(const [i,a] of p.entries())b.edge(a,p.at(i-1),face.n,'wood','Ребро макушки TRIA',.076,.112);
 }
 for(let i=0;i<sectors;i++){
  const start=rear+i*fan,a=shoulder[i],d=shoulder[(i+1)%sectors];
  for(let j=start;j<start+fan;j++)cassette([at(j),at(j+1),a],'Плечо TRIA');
  cassette([at(start+fan),d,a],'Переход к вершине TRIA');
  cassette([a,d,top],'Вершина TRIA');
 }
}
