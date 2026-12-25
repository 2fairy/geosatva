import {editions} from './room-uses.js';

// Display names in the same order as the model configurations in room-uses.js.
const room=(group,...title)=>({group,title});
export const roomLife={
 saucer:[room('public','Музыкальный зал','Music hall','Sala de música'),
         room('public','Чайная','Tea room','Salón de té')],
 wing:[room('work','Кабинет у окна','Window-side study','Despacho junto a la ventana'),
       room('library','Библиотека','Library','Biblioteca')],
 lookout:[room('library','Читальня под куполом','Dome reading room','Sala de lectura bajo la cúpula'),
          room('living','Гостиная под куполом','Dome lounge','Salón bajo la cúpula')],
 bay:[room('living','Чайный уголок в эркере','Bay window nook','Rincón de té'),
      room('work','Кабинет в эркере','Bay window study','Despacho en el mirador')],
 bridge:[room('living','Столовая','Dining room','Comedor'),
         room('work','Музыкальная комната','Music room','Sala de música')],
 wings:[room('living','Общая столовая','Shared dining room','Comedor común'),
        room('work','Кабинет между крыльями','Central study','Despacho central')],
 court:[room('living','Гостиная у двора','Courtyard lounge','Salón junto al patio'),
        room('work','Мастерская у двора','Courtyard studio','Taller junto al patio')],
 garden:[room('garden','Оранжерея','Greenhouse','Invernadero'),
         room('practice','Зал для йоги','Yoga room','Sala de yoga')],
 alpine:[room('work','Кабинет под скатом','Study under the eaves','Despacho bajo la cubierta'),
         room('living','Гостиная под скатом','Lounge under the eaves','Salón bajo la cubierta')]
};

// Only matched, reviewed pairs may replace the two views from the model.
export const roomPhotos=Object.fromEntries(Object.entries(editions).flatMap(([type,modes])=>
 modes.map(mode=>{
  const id='room-'+type+'-'+mode;
  return [id,{inside:id+'-photo',outside:id+'-outside-photo'}];
 })));
