// node scripts/side-experiments.mjs [--source checkout] [--json]
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const opt=k=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:null;
const load=s=>import(opt('--source')?pathToFileURL(resolve(opt('--source'),'src',s+'.js')):new URL('../src/'+s+'.js',import.meta.url));
const {buildFrame}=await load('model'),{preset}=await load('composition'),{analyzeDrainage}=await load('roof-drainage');
const cases=[
 ['Дальний проход',-6],['Дальний проход разного сечения',-8,.6,28,[4.6,5.2,2.7]],['Разные купола, зазор',-2,.6,28,[4.6,5.2,2.7]],
 ['Малый зазор',-.25],['Малый зазор со сдвигом',-.25,.35,0,[4.6,5.2,2.7]],['Касание',0],
 ['Небольшое пересечение',.35],['Сдвиг при сближении',.7,.45],['Среднее пересечение',1.65],
 ['Плотное соединение',4],['Разные купола, плотное соединение',3.8,.4,20,[4.6,5.2,2.7]],['Почти совпали',5.75],['Один центр',6]];
const rows=[];
for(const [name,depth,offset=0,bearing=0,dimensions] of cases){
 const c=preset('row',2,true);c.shedCrown=true;c.stock={width:95,depth:45,compensate:false};
 Object.assign(c.nodes[1],{depth,offset,bearing});
 if(dimensions)[c.nodes[1].w,c.nodes[1].l,c.nodes[1].h]=dimensions;
 const m=buildFrame(c),v=m.rails.validation,d=m.drainage??analyzeDrainage(m),seams=m.edges.filter(e=>e.seam);
 const mm=seams.map(e=>1000*Math.hypot(...e.a.map((v,k)=>v-e.b[k])));
 rows.push({name,depth,offset,bearing,dimensions,kind:m.joints[0]?.kind,clear:m.joints[0]?.passageClearance?.height,minSeam:mm.length?Math.round(Math.min(...mm)):null,
   whole:m.parts.reduce((n,p)=>n+p.template.hex+p.template.pent,0),cut:m.parts.reduce((n,p)=>n+(p.template.cut||0),0),
   seamHex:m.transitions?.total.hex,seamPent:m.transitions?.total.pent,other:m.transitions?.total.other,flat:d.counts.flatFaces,basins:d.counts.basins,invalid:v.invalid,clashes:v.clashes,ends:v.unsupportedEnds,unmatched:v.noContact});
}
if(opt('--before')){
 const previous=JSON.parse(readFileSync(opt('--before'),'utf8'));
 console.log('# Боковые соединения\n');
 console.log('Два купола на земле, основание первого 6 × 6 м, высота 3,2 м. При разных размерах второй купол имеет габариты 4,6 × 5,2 × 2,7 м. Сечение рейки 95 × 45 мм без компенсации. Уклон макушек включён. Отрицательная глубина раздвигает купола. Все размеры, сдвиги и повороты совпадают в обоих прогонах.\n');
 console.log('|Сцена|Глубина, м|Стык сейчас|Просвет на ширине 80 см, см|Мин. общее ребро, мм|Непостроенные рейки|Пересечения тел, пар|Торцы без контакта|Низины без выхода|');
 console.log('|---|---:|---|---:|---:|---:|---:|---:|---:|');
 rows.forEach((r,i)=>{
  const p=previous[i];if(p?.name!==r.name||p.depth!==r.depth)throw Error('Разные конфигурации');
  const pair=k=>[p[k]??'—',r[k]??'—'].join(' → ');
  console.log('|'+[r.name,r.depth,({open:'раздельно',overlap:'общая оболочка',touch:'касание',contained:'вложение'}[r.kind]??r.kind),r.clear>0?Math.floor(r.clear*100):'—',...['minSeam','invalid','clashes','ends','basins'].map(pair)].join('|')+'|');
 });
 console.log('\nДля разнесённых куполов между оболочками пустое пространство. В столбце просвета прочерк означает, что измеренный проход не указан. Схема стока описывает наружную поверхность. Для изготовления нужны рабочие узлы, расчёт нагрузок и решение водоотвода.\n');
 console.log('## Состав видимой оболочки после перестроения\n');
 console.log('|Сцена|Целые пяти- и шестиугольники куполов|Подрезанные модули|Шестиугольники перехода|Пятиугольники перехода|Другие панели перехода|\n|---|---:|---:|---:|---:|---:|');
 for(const r of rows)console.log('|'+[r.name,r.whole,r.cut,r.seamHex,r.seamPent,r.other].join('|')+'|');
 console.log('\nПоловинки у земли исключены из столбца целых модулей. Для панелей перехода считаются повороты внешнего контура. Дополнительная точка на прямом ребре не создаёт угол. Совпадение этих панелей с производственным шаблоном не установлено.\n');
 console.log('Проверку можно повторить из корня репозитория.\n\n```sh\nold=$(mktemp -d)\ngit archive a3aa06d src package.json | tar -xf - -C "$old"\nnode scripts/side-experiments.mjs --source "$old" --json > "$old/before.json"\nnode scripts/side-experiments.mjs --before "$old/before.json"\n```');
}else if(process.argv.includes('--json'))console.log(JSON.stringify(rows));
else console.table(rows.map(({dimensions,...r})=>r));
