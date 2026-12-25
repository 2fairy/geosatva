import {roomLife} from './room-life.js';
import {editions} from './room-uses.js';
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
 ['HD6 Duo','joined',['pair','kids','bedroom','salon'],['Два купола','Twin domes','Dos cúpulas']],
 ['HD8','single',['water','basin','kitchen','loft','atelier'],['Большой купол','Large dome','Gran cúpula']],
 ['ZD8','single',['library'],['Ромбический свод','Diamond vault','Bóveda de rombos']],
 ['HD6','single',['glade','blue','timber','cells','yoga'],['Классический купол','Classic dome','Cúpula clásica']],
 ['TRIA 11 × 7','single',['longhall','practice'],['Овальный свод','Oval vault','Bóveda ovalada']],
 ['HD6','light',['film','seedlings'],['Купол под плёнкой','Film dome','Cúpula de película']],
 ['TD6','single',['td6'],['Треугольный купол','Triangular dome','Cúpula triangular']],
 ['ZD7','single',['zd7'],['Высокий свод','High vault','Bóveda alta']],
 ['ZOME Duo','joined',['duet'],['Двойной свод','Double vault','Bóveda doble']],
 ['TRIA','joined',['wings'],['Три купола','Three domes','Tres cúpulas']],
 ['HD5','light',['tent'],['Тканевый купол','Canvas dome','Cúpula de lona']],
 ['TD7','single',['music','tropical'],['Высокий купол','Tall dome','Cúpula alta']],
 ['TD5','single',['office'],['Малый купол','Small dome','Cúpula pequeña']],
 ['HD7','single',['plunge','lounge','plants'],['Купол с террасой','Dome with deck','Cúpula con terraza']]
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

// These models share the catalogue and reader, but have no production bill yet.
export const roomHomes=[
 ['saucer','single',.864,'TRIA','Тарелка','Saucer','Platillo'],
 ['wing','joined',.816,'TRIA','Полукупол с крылом','Half dome and wing','Media cúpula y ala'],
 ['lookout','joined',.797,'HEXA','Дом над садом','Above the garden','Sobre el jardín'],
 ['garden','joined',.788,'TRIA','Стеклянное крыло','Glass wing','Ala de vidrio'],
 ['bay','joined',.808,'HEXA','Купол с эркером','Bay window','Mirador'],
 ['bridge','joined',.972,'HEXA','Купола с переходом','Linked domes','Cúpulas conectadas'],
 ['wings','joined',.984,'HEXA','Два крыла','Two wings','Dos alas'],
 ['court','joined',.918,'HEXA','Открытый двор','Open courtyard','Patio abierto'],
 ['alpine','single',.921,'A-frame','Дом со скатами','Gable house','Casa a dos aguas']
].map(([type,kind,plateScale,code,...title])=>{
 const id='room-'+type;
 const items=editions[type].map((mode,i)=>{
  const {group:kind,title:name}=roomLife[type][i];
  return {id:id+'-'+mode,kind,mode,name,type,i,path:id+'/'+mode+'.html',title};
 });
 return {id,type,title,kind,code,plateScale,items,...(type==='saucer'?{detail:['Общественный павильон','Public pavilion','Pabellón público']}: {})};
});

// The five other starting volumes from the editor have no published kit.
export const additionalForms=[
 ['hd5','HD5','Малый купол','Small dome','Cúpula pequeña'],
 ['gallery11','HD6 L','Вытянутый купол','Elongated dome','Cúpula alargada'],
 ['td8','TD8','Большой купол','Large dome','Gran cúpula'],
 ['zd5','ZD5','Малый свод','Small vault','Bóveda pequeña'],
 ['zd6','ZD6','Конический свод','Tapered vault','Bóveda cónica']
].map(([id,code,...title])=>({id,code,title,kind:'single',plateScale:.91,shape:id,items:[]}));

// The editor also has authored plans without production albums.
export const additionalRooms=[
 ['hd5',1,'living','Дом для двоих','Home for two','Casa para dos'],
 ['glade',2,'living','Дом у моря','Coastal home','Casa junto al mar'],
 ['plunge',3,'living','Семейная дача','Family cottage','Casa familiar'],
 ['water',4,'library','Дом с библиотекой','Home library','Casa con biblioteca'],
 ['pair',5,'work','Дом и мастерская','Home and workshop','Casa y taller'],
 ['glade',21,'living','Двухместный диван','Two-seat sofa','Sofá de dos plazas']
].map(([home,example,kind,...name])=>({home,example,kind,name,id:'layout-'+example,path:home+'/layout-'+example+'.html'}));
export const layoutsFor=home=>additionalRooms.filter(item=>item.home===home.id);
export function homeLabel(home){
 if(home.type||home.id==='wings')return home.title;
 if(home.id==='film')return ['HD6 · плёнка','HD6 · film','HD6 · película'];
 if(home.id==='tent')return ['HD5 · тент','HD5 · canvas','HD5 · lona'];
 return [home.code,home.code,home.code];
}
export const formViews=home=>['pair','water','longhall','duet','wings','gallery11'].includes(home.id)||
 (home.type&&!['saucer','alpine'].includes(home.type))?3:1;
export const formFrame=(home,i=0)=>home.id+(i?'-'+(i+1):'');

// Navigation includes concepts, while quotes use only priced houseStories.
export const homeCatalogue=[...houseStories.slice(0,6),...roomHomes,...houseStories.slice(6),...additionalForms];
export const nextHome=home=>homeCatalogue[(homeCatalogue.indexOf(home)+1)%homeCatalogue.length];
