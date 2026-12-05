// node scripts/compact-joints.mjs [--source archive-dir] [--json]
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {makeDemo} from '../src/design-state.js';
const flag=k=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:null;
const load=s=>import(flag('--source')?pathToFileURL(resolve(flag('--source'),'src',s+'.js')):new URL('../src/'+s+'.js',import.meta.url));
const {buildFrame}=await load('model');
const {dot,sub,dist}=await load('geometry');
const cases=[
 ['Низкий купол со снимка','low',()=>{}],
 ['Та же вставка по другой оси','low',c=>{[c.nodes[0].w,c.nodes[0].l]=[c.nodes[0].l,c.nodes[0].w]}],
 ['Та же форма, высота 2,10 м','low',c=>{c.nodes[0].h=2.1}],
 ['Та же форма, рейка 120 × 60 мм','low',c=>{c.stock={width:120,depth:60}}],
 ['Удлинение до 8 м','extend',()=>{}],
 ['Удлинение до 12 м','extend',c=>{c.nodes[0].w=12}],
 ['Четыре купола, контрольный двор','close',()=>{}],
 ['Тот же двор, поперечный сдвиг 10 см','close',c=>{c.nodes[2].offset=.1}],
 ['Тот же двор, поперечный сдвиг −10 см','close',c=>{c.nodes[2].offset=-.1}],
 ['Три наземных купола и верхний ярус','mixed',()=>{}],
 ['Тот же двор, без уклона макушек','close',c=>{c.shedCrown=false}]
];
const rows=[];
for(const [scene,key,change] of cases){
 const {c}=makeDemo(key);c.stock={width:95,depth:45};change(c);
 const m=buildFrame(c),v=m.rails.validation;
 const maxWarp=Math.max(...m.faces.flatMap(f=>f.p.map(p=>Math.abs(dot(f.n,sub(p,f.p[0]))))));
 if(!Number.isFinite(maxWarp)||maxWarp>1e-6)throw Error('Неплоская грань · '+scene);
 rows.push({scene,panels:new Set(m.faces.map(f=>f.faceKey)).size,rails:m.edges.length,
  min:Math.round(1000*Math.min(...m.edges.map(e=>dist(e.a,e.b)))),invalid:v.invalid,clashes:v.clashes,
  ends:v.unsupportedEnds,missing:v.noContact,basins:m.drainage.counts.basins})
}
if(process.argv.includes('--json'))console.log(JSON.stringify(rows));
else if(flag('--before')){
 const old=JSON.parse(readFileSync(flag('--before'),'utf8'));
 console.log('# Проверка вставок и тесных стыков\n');
 console.log('Размер одиночного купола со снимка 9,95 × 7,20 × 2,25 м. Для сравнения многокупольных стыков взят двор из четырёх куполов по 8 × 6 × 3,2 м. Его общий габарит 14,59 × 9,43 × 3,20 м совпадает со вторым снимком после округления. Расположение куполов реконструировано приблизительно. Для последнего снимка без размеров добавлена модель из трёх наземных куполов и одного верхнего с обвязкой. Рейка 95 × 45 мм без компенсации скоса, если не указано другое.\n');
 console.log('Слева и справа от стрелки указаны значения на версии da385eb и после изменения раскладки. Минимум ребра измерен на оси. Торцы без контакта считаются по готовым телам. Ошибку построения отдельной рейки показывает соседний столбец.\n');
 console.log('|Сцена|Панели|Рейки|Мин. ребро, мм|Непостроенные рейки|Пересечения тел, пар|Торцы без контакта|Низины без выхода|\n|---|---:|---:|---:|---:|---:|---:|---:|');
 rows.forEach((v,i)=>{if(v.scene!==old[i].scene)throw Error('Сцены различаются');console.log('|'+[v.scene,...['panels','rails','min','invalid','clashes','ends','basins'].map(k=>old[i][k]===v[k]?v[k]:old[i][k]+' → '+v[k])].join('|')+'|')});
 console.log('\nВсе проверенные панели лежат в своих плоскостях с отклонением не более 0,001 мм. Это расчёт формы и контактов. Несущая способность не проверялась.\n\n'+
 'Сравнение можно повторить из корня проекта.\n\n```sh\nold=$(mktemp -d)\ngit archive da385eb src package.json | tar -xf - -C "$old"\nnode scripts/compact-joints.mjs --source "$old" --json > "$old/before.json"\nnode scripts/compact-joints.mjs --before "$old/before.json"\n```')
}else console.table(rows);
