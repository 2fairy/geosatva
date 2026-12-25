import {liningFaces} from './panel-lining.js';
import {add,sub,mul,mean,cross,mag,dist} from './geometry.js';
import {clip} from './room-envelope.js';

// One mitre per node of the original casing, independent of how the
// exterior is cut into cladding strips. Exclude the underside of the lens
// since the finished deck, not that skin, bounds the occupied room.
export function innerFaces({panels,levels,config}){
 const floor=levels.closedRoof?levels.roof:levels.floor,origin=[0,floor,0];
 const shell=panels.filter(p=>!p.skipLining&&!p.finishes&&['metal','siding','glass'].includes(p.kind)&&
  (p.liningShell??p.p).some(v=>v[1]>floor+1e-6)&&
  (p.liningShell||/HD[56]|Грань входа|Боковой свет ·|полукупола|TRIA|Фальц ската|Кровля выноса|Короткая стенка|Скос входа|Верхний скос|Щека стыка|Верхний свет над коньком|Окно крыла|Фрамуга крыла|Торцевое окно|Световой фронтон|Щека бокового выноса|Боковая панорама/.test(p.name)));
 const stops=new Map();
 for(const part of panels)if(part.name==='Прижимной профиль'){
  if(!stops.has(part.cell))stops.set(part.cell,[]);
  stops.get(part.cell).push(part.p[0]);
 }
 const depth=config.type==='alpine'?.179:config.type==='saucer'?.143:.139;
 const faces=liningFaces(shell.map(({n,p,cell,name,liningShell})=>{
  const corners=name==='Окно TRIA'&&stops.get(cell)?.length===3?stops.get(cell):liningShell??p;
  return {n,p:corners.map(v=>sub(v,origin))};
 }),depth,depth-.006);
 const result=new Map(faces.map(({p},i)=>[shell[i],p.map(v=>add(v,origin))]));
 if(config.type==='saucer'){
  // On wide, shallow lenses the lower bevel would converge inside the
  // doorway if its plane continued down to the deck. Scribe its toe to
  // the outside edge of the jamb; the plinth closes the remaining bevel.
  const clear=levels.openings[0].width/2+.056;
  for(const [part,ring] of result)if(part.name.startsWith('Скос входа')){
   for(const v of ring)if(Math.abs(v[1]-floor)<1e-6&&Math.abs(v[0])<clear)v[0]=Math.sign(v[0])*clear;
  }
 }
 if(config.type==='saucer'||levels.domes){
  const key=p=>p.map(x=>Math.round(x*1e6)).join('/');
  const nodes=new Map();
  for(const [part,ring] of result){
   if(!/Скос входа|Верхний скос|Грань входа|Боковой свет ·/.test(part.name))continue;
   for(const [i,p] of (part.liningShell??part.p).entries())nodes.set(key(p),ring[i]);
  }
  for(const part of panels){
   if(part.jamb)result.set(part,part.jamb.edge.map(p=>nodes.get(key(p))));
   if(part.name==='Гранёный откос входа')
    result.set(part,part.p.map(p=>nodes.get(key(p))??[p[0],p[1],p[2]-.126]));
  }
 }
 // Continue the window lining up the vertical gables, behind their
 // existing 200 mm deep mullions. Keep the door cut out on the front.
 if(config.type==='alpine')for(const part of panels){
  if(/^(Боковая грань фронтона|Щит за хранением|Задняя стенка|Верхний свет|Фрамуга)$/.test(part.name))
   result.set(part,part.p.map(v=>sub(v,mul(part.n,.157))));
 }
 return result;
}

function border(outer,inner){
 return outer.flatMap((v,i)=>{
  const j=(i+1)%outer.length;
  return [[v,outer[j],inner[j]],[v,inner[j],inner[i]]];
 });
}

// The aperture stays a scaled copy of the actual polygon, including cut
// hexagons and the recessed TRIA panes. Only the return is opaque.
function lip(ring,width){
 const center=mean(ring);
 const radius=Math.min(...ring.map((a,i)=>{
  const b=ring.at(i-1);
  return mag(cross(sub(a,center),sub(b,center)))/dist(a,b);
 }));
 const k=Math.min(.38,width/Math.max(radius,.001));
 return ring.map(v=>add(v,mul(sub(center,v),k)));
}

export function linePanel(part,inner,levels,append,triangles){
 const {kind,name,n,p}=part;
 if(part.skipLining)return;
 if(part.jamb){
  const [a,b]=inner,[c,d]=part.jamb.stop;
  append('interior_lining',part,part.jamb.rise?[[a,b,c],[b,d,c]]:[[a,b,d],[a,d,c]]);
  return;
 }
 if(kind==='trim'&&inner){
  append('interior_lining',part,[inner,...(part.finishes??[]).map(f=>f.p)]);
  return;
 }
 function surface(ring,normal,floor,join=true){
  // Clip the actual finish at the skirting line. This closes even the
  // shallow facets immediately above the saucer deck, without a floating
  // strip, a coincident overlay or different heights on adjacent panels.
  const skirt=floor+.082;
  const hasBase=ring.some(q=>q[1]<skirt)&&ring.some(q=>q[1]>floor+1e-6);
  if(hasBase){
   const base=clip(clip(ring,1,floor,1),1,skirt,-1);
   if(base.length>2)append('interior_plinth',part,triangles({p:base,n:normal}));
   ring=clip(ring,1,skirt,1);
   if(ring.length<3)return;
  }
  const inset=join?lip(ring,.002):ring;
  append('interior_lining',part,triangles({p:inset,n:normal}));
  if(join)append('interior_joint',part,border(ring,inset));
 }
 if(part.finishes){
  for(const f of part.finishes){
   if(f.stop)append('interior_frame',part,[...border(f.p,f.lip),...border(f.lip,f.stop)]);
   else if(f.kind)append(f.kind,part,triangles(f));
   else surface(f.p,f.n,f.floor??levels.floor,f.join);
  }
  if(name==='Основание настила'&&levels.closedRoof){
   // Extend the interior floor finish only up to the HD6 rim. Each
   // substrate rectangle stops at the existing stair opening.
   let floor=levels.domeOutline.map(([x,z])=>[x,levels.roof+.000005,z]);
   for(const k of [0,2]){
    const values=p.map(q=>q[k]);
    floor=clip(clip(floor,k,Math.min(...values),1),k,Math.max(...values),-1);
   }
   if(floor.length>2)append('interior_floor',part,triangles({p:floor,n:[0,1,0]}));
  }
  return;
 }
 if(kind==='glass'&&inner){
  const lens=name==='Окно TRIA';
  const recess=lip(inner,lens?.046:.054);
  const stop=lens?p:lip(p,.049);
  append('interior_frame',part,[...border(inner,recess),...border(recess,stop)]);
  return;
 }
 if(!['metal','wall','siding'].includes(kind)||
  /капельник|свес|канал|балкон|гараж|лестниц|борт|козырька/i.test(name))return;
 if(!inner&&/TRIA/.test(name))return;
 const depth=/Вертикальная доска|Доска торца/.test(name)?.128:part.thickness+.007;
 const ring=(inner??p.map(v=>sub(v,mul(n,depth))));
 const floor=inner&&levels.closedRoof?levels.roof:levels.floor;
 surface(ring,mul(n,-1),floor,!!inner);
 if(kind==='wall')surface(p.map(v=>add(v,mul(n,.003))),n,floor,false);
}
