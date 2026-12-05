// Run against a second checkout with --source /path/to/checkout.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const arg=k=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:null;
const source=arg('--source'),load=name=>import(source?pathToFileURL(resolve(source,'src',name)):new URL('../src/'+name,import.meta.url));
const {buildFrame}=await load('model.js'),{preset}=await load('composition.js');
const {dot,cross,sub,add,mul,dist,mag}=await load('geometry.js');
const cases=[
 ['Обычная посадка',{}],
 ['Та же посадка с компенсацией скоса',{},true],
 ['Заглубление 0,35 м',{depth:.35}],
 ['Заглубление 1,5 м',{depth:1.5}],
 ['Подъём на 1 м',{depth:-1}],
 ['Сдвиг 0,7 м',{offset:.7}],
 ['Сдвиг 3,8 м',{offset:3.8}],
 ['Поворот 38°',{bearing:38}],
 ['Верх 3,6 × 2 × 4,8 м',{w:3.6,l:2,h:4.8}],
 ['Храм из шести куполов',{},false,6],
];
const eps=1e-6;
function jointCoverage(part,model){
 const floor=part.local.floor.map(p=>add(p,[part.x,part.y,part.z]));
 const pair=model.edges.filter(e=>e.owners.includes(part.parent)&&e.owners.includes(part.id));
 let covered=0,total=0;
 for(const [i,p] of floor.entries()){
  const q=floor[(i+1)%floor.length],length=dist(q,p),u=mul(sub(q,p),1/length);
  total+=length;
  const intervals=[];
  for(const {a,b} of pair){
   if(mag(cross(sub(a,p),u))>eps||mag(cross(sub(b,p),u))>eps)continue;
   const s=dot(sub(a,p),u),t=dot(sub(b,p),u);
   const from=Math.max(0,Math.min(s,t)),to=Math.min(length,Math.max(s,t));
   if(to>from)intervals.push([from,to]);
  }
  let end=0;
  for(const [from,to] of intervals.sort((a,b)=>a[0]-b[0])){
   covered+=Math.max(0,to-Math.max(from,end));end=Math.max(end,to)
  }
 }
 return Math.round(100*covered/total)
}
// Inspect the contour of a physical panel, ignoring subdivisions introduced by
// the Boolean operation. Collinear spans have the same supporting line.
function panelSides(part,model){
 const boundaries=new Map([...new Set(model.faces.filter(f=>f.kind==='transition'&&f.owners?.includes(part.id)&&f.owners.includes(part.parent)).map(f=>f.faceKey))].map(k=>[k,new Set()]));
 const key=v=>v.map(x=>Math.round(x/eps)).join('/');
 for(const {a,b,faceDirections} of model.edges){
  let d=mul(sub(b,a),1/dist(a,b));
  if(d.find(x=>Math.abs(x)>eps)<0)d=mul(d,-1);
  const line=key(d)+'|'+key(sub(a,mul(d,dot(d,a))));
  for(const k of Object.keys(faceDirections))boundaries.get(k)?.add(line)
 }
 return [...boundaries.values()].map(s=>s.size)
}
function run([label,overrides,compensate=false,count=2]){
 const c=preset('temple',count,true);c.stock={width:95,depth:45,proportional:false,compensate};
 Object.assign(c.nodes[1],overrides);
 const m=buildFrame(c),p=m.parts.find(x=>x.dir==='top');
 const {invalid,clashes,noContact,unsupportedEnds,affectedSeams}=m.rails.validation;
 const near=m.edges.filter(e=>e.owners.includes(p.parent)&&e.owners.includes(p.id));
 const minAxisMm=near.length?Math.round(Math.min(...near.map(e=>dist(e.a,e.b)))*1000):null;
 const floorArea=m.faces.filter(f=>f.faceKey.split('/piece-')[0]===p.id+'/floor')
 .reduce((sum,{p})=>sum+p.slice(1,-1).reduce((a,q,j)=>a+.5*mag(cross(sub(q,p[0]),sub(p[j+2],p[0]))),0),0);
 const sides=panelSides(p,m);
 return {label,panels:sides.length,triangles:sides.filter(n=>n===3).length,quads:sides.filter(n=>n===4).length,ring:jointCoverage(p,m),floorArea:+floorArea.toFixed(3),minAxisMm,shortAxes:near.filter(e=>dist(e.a,e.b)<.095-eps).length,
  kind:p.connection.kind,seat:p.connection.roofSeat?.kind??null,raised:p.connection.roofSeat?.raised??null,invalid,clashes,noContact,unsupportedEnds,affectedSeams}
}
const current=cases.map(run),before=arg('--before');
if(!before){console.log(JSON.stringify(current,null,2))}
else {
 const past=JSON.parse(readFileSync(before,'utf8'));
 console.log('# Проверка верхней посадки\n');
 console.log('Десять положений проверены до изменения ('+'\u0060c8eac53\u0060'+') и на текущем алгоритме. Запись «до → после» использует один и тот же проект и сечение 95 × 45 мм. Компенсация скоса выключена, кроме явно указанного случая. Основание 6 × 6 м, высота 3,2 м. Верхний купол 2,4 × 2,4 м, высота 3,8 м, если не указано другое.\n');
 console.log('| Сценарий | Общая часть нижнего кольца верха, % | Остаток горизонтального дна верха, м² | Самое короткое общее ребро, мм | Треугольные панели перехода | Непостроенные рейки | Пересечения реек, пар | Торцы без контакта |');
 console.log('|---|---:|---:|---:|---:|---:|---:|---:|');
 for(const [i,r] of current.entries()){
  const old=past[i];if(old.label!==r.label)throw Error('Разные сценарии');
  const pair=k=>String(old[k]??'—')+' → '+String(r[k]??'—');
  console.log('| '+[r.label,...['ring','floorArea','minAxisMm','triangles','invalid','clashes','unsupportedEnds'].map(pair)].join(' | ')+' |')
 }
 console.log('\nДоля кольца — длина исходного периметра основания верхнего купола, совпавшая с рёбрами двух куполов, делённая на полную длину периметра. Это характеристика геометрии, а не физической опоры. При заглублении видимый шов может пройти выше исходного кольца. В таком случае 0% не означает открытый стык. Остаток дна — площадь исходной закрывающей грани верхнего купола, оставшейся во внешней оболочке.\n');
 console.log('Последние три столбца относятся ко всей композиции, в том числе к боковым куполам «Храма». Проверка пересечений охватывает построенные тела. Торец без контакта — торец с нулевой суммарной площадью контакта в модели. У составного торца отдельная плоскость может остаться без контакта с назначенным соседом, даже если на другой плоскости контакт есть.\n');
 const clean=rows=>rows.filter(r=>!r.invalid&&!r.clashes&&!r.noContact&&!r.unsupportedEnds&&!r.affectedSeams).length;
 console.log('Сценарии без непостроенных тел, пересечений, замечаний на общих рёбрах и нулевых контактов торцов или их отдельных плоскостей — '+clean(past)+' из '+past.length+' до изменения и '+clean(current)+' из '+current.length+' после. Жёсткость, крепёж и нагрузки не рассчитывались.\n');
 console.log('## Как повторить\n\nИз корня проекта в оболочке sh или zsh\n\n\u0060\u0060\u0060sh\nold=$(mktemp -d)\ngit archive c8eac53 src package.json | tar -xf - -C "$old"\nnode scripts/roof-experiments.mjs --source "$old" > "$old/before.json"\nnode scripts/roof-experiments.mjs --before "$old/before.json"\n\u0060\u0060\u0060');
}
