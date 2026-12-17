// A house is a footprint, series and cover. A shoot can be a different
// view of the same model, or a separately furnished version of the house.
// Keep every model's drawings, settings, budget and files with its own view.
import {houses,interiors} from './showcase.js';

const entries=[...houses,...interiors];
// The plates already have equal framing. Balance the silhouettes and
// line densities on the catalogue grid, keeping the paired views locked.
// Derived from the white-ground measurements in house-optical.test.js.
const plateScales={
 pair:.96,water:.92,library:.80,glade:.91,longhall:.94,film:.85,td6:.92,
 zd7:.91,duet:.97,wings:1,tent:.88,music:.80,office:.90,plunge:.93
};
const families=[
 ['HD6 Duo','joined',['pair','kids','bedroom','salon'],['Дом с детской','Family home','Casa familiar'],['До 5 человек','Up to 5 people','Hasta 5 personas']],
 ['HD8','single',['water','basin','kitchen','loft','atelier'],['Бассейн и баня','Pool and sauna','Piscina y sauna']],
 ['ZD8','single',['library'],['Читальня под сводом','Vaulted library','Biblioteca bajo la bóveda']],
 ['HD6','single',['glade','blue','timber','cells','yoga'],['Дом для двоих','Home for two','Casa para dos'],['До 3 человек','Up to 3 people','Hasta 3 personas']],
 ['TRIA 11 × 7','single',['longhall','practice'],['Вытянутая галерея','Long gallery','Galería alargada'],['Свод 5,5 м','5.5 m vault','Bóveda de 5,5 m']],
 ['HD6','light',['film','seedlings'],['Оранжерея','Greenhouse','Invernadero'],['Плёнка','Film','Película']],
 ['TD6','single',['td6'],['Триа','Tria','Tria']],
 ['ZD7','single',['zd7'],['Высокий свод','High vault','Bóveda alta']],
 ['ZOME Duo','joined',['duet'],['Дуэт','Duet','Dúo']],
 ['TRIA','joined',['wings'],['Два крыла','Two wings','Dos alas']],
 ['HD5','light',['tent'],['Тент на поляне','Canvas shelter','Tienda en el claro'],['Ткань','Canvas','Lona']],
 ['TD7','single',['music','tropical'],['Студия','Studio','Estudio']],
 ['TD5','single',['office'],['Кабинет','Study','Despacho']],
 ['HD7','single',['plunge','lounge','plants'],['Купель','Plunge pool','Piscina de inmersión']]
];

export const rooms={
 pair:['Дом с детской','Family home','Casa familiar'],kids:['Детская','Children’s room','Cuarto infantil'],
 bedroom:['Две спальни','Two bedrooms','Dos dormitorios'],salon:['Гостиная','Lounge','Salón'],
 water:['Бассейн и баня','Pool and sauna','Piscina y sauna'],basin:['Бассейн','Pool','Piscina'],
 kitchen:['Кухня','Kitchen','Cocina'],loft:['Спальня','Loft bedroom','Dormitorio'],
 atelier:['Мастерская','Atelier','Taller'],library:['Библиотека','Library','Biblioteca'],
 glade:['Дом для двоих','Home for two','Casa para dos'],blue:['Синий диван','Blue sofa','Sofá azul'],
 timber:['Диван с ящиками','Storage sofa','Sofá con cajones'],cells:['Подиум','Platform','Plataforma'],
 yoga:['Йога','Yoga','Yoga'],longhall:['Галерея','Gallery','Galería'],practice:['Зал йоги','Yoga hall','Sala de yoga'],
 film:['Оранжерея','Greenhouse','Invernadero'],seedlings:['Огород','Kitchen garden','Huerto'],
 td6:['Триа','Tria','Tria'],zd7:['Высокий свод','High vault','Bóveda alta'],
 duet:['Дуэт','Duet','Dúo'],wings:['Два крыла','Two wings','Dos alas'],tent:['Тент','Shelter','Tienda'],
 music:['Студия','Studio','Estudio'],tropical:['Подвесной сад','Hanging garden','Jardín colgante'],
 office:['Кабинет','Study','Despacho'],plunge:['Купель','Plunge pool','Piscina de inmersión'],
 lounge:['Чайная','Tea room','Salón de té'],plants:['Зимний сад','Winter garden','Jardín de invierno']
};
export const houseStories=families.map(([code,kind,ids,title,detail])=>({
 code,kind,id:ids[0],items:ids.map(id=>entries.find(x=>x.id===id)),title,detail,plateScale:plateScales[ids[0]]??1
}));
const familyById=new Map(houseStories.flatMap(group=>group.items.map(item=>[item.id,group])));
export const storyHome=id=>familyById.get(id);
export function storyPath(id){
 const home=storyHome(id);
 if(!home)throw Error('Unknown story '+id);
 return home.id+'/'+(id===home.id?'':id+'.html');
}
export const storyKey=item=>item.shape??'example-'+item.example;
export const currentPhotoOrder=id=>{
 const {items}=storyHome(id);
 return [items.find(x=>x.id===id),...items.filter(x=>x.id!==id)];
};

// A house with only interior photographs also has an exterior cover.
// The home and its original room keep separate, directly shareable URLs.
export const separateCover=home=>interiors.includes(home.items[0]);
export function roomPath(id){
 const home=storyHome(id);
 return home?.id===id&&separateCover(home)?id+'/inside.html':storyPath(id);
}
export function houseCover(home){
 return separateCover(home)?'sites/'+storyKey(home.items[0])+'.jpg':'stories/'+home.id+'.jpg';
}
