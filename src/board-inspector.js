import {boardViews,projectBoard} from './board-drawing.js';
import {tr} from './locale.js';

// The interactive detail and the printed view share 3D points, visibility
// tests, orientation and labels. No changes to the house camera are needed.
export function inspectBoard(rail,density,format){
 const boards=boardViews(rail);if(!boards.length)return;
 const dialog=document.querySelector('#boardDialog'),svg=dialog.querySelector('svg');
 const parts=dialog.querySelector('#boardParts'),views=dialog.querySelector('#boardViews');
 let current=0,yaw,pitch,drag;
 function draw(){
  const board=boards[current],v=projectBoard(board,yaw,pitch);
  const width=svg.clientWidth,height=svg.clientHeight;
  const pts=board.faces.flatMap(f=>f.p.map(v.to));
  const bounds=[0,1].map(i=>[Math.min(...pts.map(p=>p[i])),Math.max(...pts.map(p=>p[i]))]);
  const scale=Math.min(...bounds.map(([a,b],i)=>((i?height:width)-64)/Math.max(b-a,1e-9)));
  const xy=p=>bounds.map(([a,b],i)=>(i?height:width)/2+(p[i]-(a+b)/2)*scale*(i?-1:1));
  const path=ps=>'M'+ps.map(p=>xy(p).join(',')).join(' L');
  let html=v.faces.map(f=>'<path fill="'+(f.marked?'#c7c7c7':'#ececec')+'" d="'+path(f.q)+'Z"/>').join('');
  html+='<path fill="none" stroke="#555" d="'+v.lines.map(path).join(' ')+'"/>';
  if(v.edge){
   html+='<path stroke="#222" stroke-width="3" d="'+path(v.edge)+'"/>';
   v.edge.forEach((p,i)=>{
    const [x,y]=xy(p),left=v.edge[0][0]<=v.edge[1][0];
    html+='<text text-anchor="middle" x="'+(x+(i===Number(left)?14:-14))+'" y="'+(y+5)+'">'+tr('АБ','AB')[i]+'</text>';
   });
  }
  svg.innerHTML=html;
 }
 function setView(i){
  yaw=[-Math.PI/2,undefined,Math.PI/2][i];pitch=i===1?undefined:0;
  for(const [j,b] of [...views.children].entries())b.setAttribute('aria-pressed',String(i===j));
  draw();
 }
 function turn(x,y){
  yaw=(yaw??-.17)+x;pitch=Math.max(-1.55,Math.min(1.55,(pitch??.72)+y));
  for(const b of views.children)b.setAttribute('aria-pressed','false');
  draw();
 }
 function choose(i){
  current=i;
  const b=boards[i],e=b.edge;
  for(const [j,button] of [...parts.children].entries())button.setAttribute('aria-pressed',String(i===j));
  dialog.querySelector('#boardTitle').textContent=tr('Деталь № ','Part ')+b.id;
  const size=[b.length,...b.dimensions].map(v=>format(v,1)).join(' × ')+tr(' мм');
  dialog.querySelector('#boardMeasures').innerText=size+'   ·   ≈ '+format(b.volume*density,2)+tr(' кг')
    +(e?'\n'+tr('Кромка ','Edge ')+format(e.length,1)+tr(' мм')+'   ·   '+tr('А ','A ')+format(e.a,1)+'°   '+tr('Б ','B ')+format(e.b,1)+'°':'');
  setView(1);
 }
 parts.replaceChildren();
 if(rail.bundle)[tr('Верх 1','Top 1'),tr('Верх 2','Top 2'),tr('Низ','Bottom')].forEach((label,i)=>{
  const button=document.createElement('button');button.textContent=label;button.onclick=()=>choose(i);parts.append(button);
 });
 for(const [i,b] of [...views.children].entries())b.onclick=()=>setView(i);
 svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);drag=e};
 svg.onpointermove=e=>{
  if(drag?.pointerId!==e.pointerId)return;
  turn((e.clientX-drag.clientX)*.012,(e.clientY-drag.clientY)*.012);drag=e;
 };
 svg.onlostpointercapture=()=>{drag=null};
 svg.onkeydown=e=>{
  const d={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,.15],ArrowDown:[0,-.15]}[e.key];
  if(d){e.preventDefault();turn(...d)}
 };
 dialog.showModal();choose(0);
 const resize=new ResizeObserver(draw);resize.observe(svg);
 dialog.onclose=()=>{resize.disconnect();svg.replaceChildren();parts.replaceChildren();
  svg.onkeydown=svg.onpointerdown=svg.onpointermove=svg.onlostpointercapture=null;
  for(const b of views.children)b.onclick=null;
  dialog.onclose=null;
 };
}
