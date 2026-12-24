import {readFile,writeFile} from 'node:fs/promises';
import {roomEdition} from '../src/room-editions.js';
import {timberForms,timberURL} from '../src/timber-design.js';

const labels={
 wings:['Two wings','Dos alas'],lookout:['Above the garden','Sobre el jardín'],saucer:['Saucer','Platillo'],
 bridge:['Daylight room','Sala de luz'],alpine:['Gable house','Casa a dos aguas'],court:['Open courtyard','Patio abierto'],
 bay:['Bay window','Mirador'],garden:['Winter garden','Jardín de invierno'],wing:['Half dome and wing','Media cúpula y ala']
};
const uses={
 family:['Общий стол','Dining','Comedor'],work:['Кабинет','Study','Estudio'],rest:['Гостиная','Lounge','Salón'],
 tea:['Чайная','Tea room','Sala de té'],library:['Читальня','Library','Lectura'],music:['Студия','Studio','Música'],
 art:['Мастерская','Atelier','Taller'],garden:['Растения','Plants','Plantas'],yoga:['Йога','Yoga','Yoga']
};
// Keep the public landing page independent of the editor and its geometry.
const tr=([ru,en,es])=>`<span data-en="${en}" data-es="${es}">${ru}</span>`;
const cards=[];
for(const [id,names] of Object.entries(labels)){
 const [a,b]=(id==='bridge'?[1,0]:[0,1]).map(i=>roomEdition(id,i));
 const href=c=>timberURL(c).replaceAll('&','&amp;')+'#group-space';
 const title=timberForms[id].name;
 cards.push(`        <article>
          <a href="${href(a)}"><span class="frame"><img src="./assets/rooms/${id}.jpg" loading="lazy" width="1440" height="960" alt=""></span>
            <span class="caption"><strong>${tr([title,...names])}</strong></span></a>
          <div><a href="${href(a)}">${tr(uses[a.interior])}</a><a href="${href(b)}">${tr(uses[b.interior])}</a>
            <a href="./assets/rooms/${id}.pdf" aria-label="${title} · PDF" download>PDF ↓</a></div>
        </article>`);
}
const html=await readFile('index.html','utf8');
const start=html.indexOf('<div class="spread" id="edition-cards">'),end=html.indexOf('</section>',start);
if(start<0||end<0)throw Error('Missing room gallery');
await writeFile('index.html',html.slice(0,start)+'<div class="spread" id="edition-cards">\n'+cards.join('\n')+'\n      </div>\n    '+html.slice(end));
