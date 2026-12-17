// Pair each visualisation with a viewport from the same project.
// No editor or geometry imports on the landing page.
const formsIndex=[
 {title:['Одиночные купола','Single domes'],items:[
  {id:'glade',example:16,kind:'single',code:'HEXA HD6',
   title:['Дом для двоих','Home for two'],detail:['2 человека','2 residents'],
   caption:['Спальня на антресоли, кухня и гостиная внизу.','A sleeping loft above a kitchen and living room.']},
  {id:'td6',shape:'td6',kind:'single',code:'TRIA TD6',
   title:['Треугольный каркас','Triangular frame'],detail:['20 оконных граней','20 glazed panels'],
   caption:['Треугольные окна собраны в группы. Вокруг дома можно пройти по террасе.','Triangular windows form clusters above a wraparound deck.']},
  {id:'zd7',shape:'zd7',kind:'single',code:'ZOME ZD7',
   title:['Высокий свод','High vault'],detail:['48 оконных граней','48 glazed panels'],
   caption:['Под острым сводом сходятся ромбовидные панели. На фасаде стекло чередуется с отражающим металлом.','Diamond panels meet at the apex. Glass and reflective metal alternate on the exterior.']}
 ]},
 {title:['Связанные купола','Joined domes'],items:[
  {id:'pair',example:11,kind:'joined',code:'HD6 Duo',
   title:['Дом с детской','Family home'],detail:['4 человека','4 residents'],
   caption:['Вход ведёт в общий купол. Короткий проход соединяет его с отдельной детской.','Enter the shared living space and take a short connecting passage to the children’s room.']},
  {id:'duet',shape:'zome-duet',kind:'joined',code:'ZOME',
   title:['Дуэт','Duet'],detail:['2 купола','2 domes'],
   caption:['Два свода разной высоты соединяются над проходом. В редакторе можно разобрать стык по слоям.','Two vaults of different heights meet above a passage. Inspect their junction layer by layer.']},
  {id:'wings',shape:'tria-wings',kind:'joined',code:'TRIA',
   title:['Два крыла','Two wings'],detail:['3 купола','3 domes'],
   caption:['Два низких крыла примыкают к высокому центральному залу. Для трёх куполов доступна только внешняя конструкция.','Two lower wings meet a tall central hall. Only the shell is available for three domes.']}
 ]},
 {title:['Зал и сезонные постройки','Hall and seasonal structures'],items:[
  {id:'longhall',example:27,kind:'single',code:'TRIA 11 × 7',
   title:['Вытянутая галерея','Oval gallery'],detail:['Свод 5,5 м','5.5 m vault'],
   caption:['В зале длиной 11 м свет падает с двух сторон. Треугольные окна поднимаются по своду.','High triangular windows light both sides of the 11 m hall.']},
  {id:'tent',example:9,kind:'light',code:'HEXA HD5',
   title:['Тент на поляне','Canvas shelter'],detail:['Ткань','Canvas'],
   caption:['Ткань натянута на рёбра. Вместо настила под ногами ровный грунт.','Fabric stretches over the ribs. The shelter sits directly on level ground.']},
  {id:'film',example:10,kind:'light',code:'HEXA HD6',
   title:['Оранжерея под плёнкой','Film greenhouse'],detail:['Плёнка','Film'],
   caption:['Лёгкое покрытие и грядки в два яруса.','A light cover and two levels of planting.']}
 ]}
];
const roomsIndex=[
 {title:['Для работы и творчества','Work and creative practice'],items:[
  {id:'music',example:24,kind:'studio',code:'TD7',
   title:['Студия звукозаписи','Recording studio'],detail:['3 музыканта','3 musicians'],
   caption:['Пульт на 24 канала, ударная установка и место вокалиста. Над центром зала подвешены акустические панели.','A 24-channel console, a drum kit and a vocal station share a room with a suspended acoustic cloud.']},
  {id:'atelier',example:8,kind:'studio',code:'HD8',
   title:['Мастерская художника','Artist’s studio'],detail:['4 места','4 places'],
   caption:['Мольберты стоят у окон. Ширмы отделяют место для живописи от рабочих столов.','Easels stand by the windows. Screens separate the painting area from the desks.']},
  {id:'office',example:25,kind:'studio',code:'TD5',
   title:['Кабинет на двоих','Shared office'],detail:['2 рабочих места','2 desks'],
   caption:['У каждого стола своё окно. Шкафы стоят по сторонам от входа и оставляют середину зала свободной.','Each desk has a window. Cupboards flank the entrance and leave the middle of the room clear.']}
 ]},
 {title:['Бассейны и баня','Pools and sauna'],items:[
  {id:'basin',cover:'panels',example:23,kind:'wellness',code:'HD8',
   title:['Большой бассейн','Indoor pool'],detail:['Глубина 1,26 м','1.26 m deep'],
   caption:['Утопленная чаша 6,14 × 5,32 м с шестью ступенями под водой. Объём воды около 22 м³. Основание и осушение требуют отдельного расчёта.','A recessed 6.14 × 5.32 m basin with six submerged steps holds about 22 m³ of water. The foundation and humidity control need separate design.']},
  {id:'water',cover:'panels',example:22,kind:'wellness',code:'HD8',
   title:['Бассейн и баня','Pool and sauna'],detail:['Парная 8,1 м²','8.1 m² sauna'],
   caption:['На верхнем полке два места 2 × 0,62 м. Парная обшита деревом изнутри и керамикой снаружи. Рядом бассейн глубиной 91 см и лежак.','The upper tier has two 2 × 0.62 m reclining spaces. Timber lines the sauna inside. Ceramic cladding faces the 91 cm deep pool.']},
  {id:'plunge',cover:'panels',example:18,kind:'wellness',code:'HD7',
   title:['Купель на двоих','Plunge pool for two'],detail:['2 места','2 places'],
   caption:['У купели шириной около двух метров есть поручень и ступени с полками для полотенец. Лежак стоит у окна.','This compact two-metre plunge pool has a handrail and towel cubbies built into the steps. A lounger sits by the window.']}
 ]},
 {title:['Чтение и йога','Reading and yoga'],items:[
  {id:'library',example:26,kind:'studio',code:'ZD8',
   title:['Читальня под сводом','Vaulted reading room'],detail:['4 кресла','4 armchairs'],
   caption:['Восемь стеллажей идут по кругу. К столу с атласами в центре можно подойти с двух сторон. Свет дают 68 ромбовидных оконных панелей.','Eight bookcases line the perimeter. Browse atlases on both sides of the central table under 68 diamond-shaped panes.']},
  {id:'practice',example:27,kind:'wellness',code:'TRIA 11 × 7',
   title:['Йога на шестерых','Yoga for six'],detail:['6 мест','6 places'],
   caption:['Вдоль стен лежат шесть ковриков. Высокие окна освещают середину зала, где можно показывать упражнения.','High windows light an open teaching area between six mats around the edge.']},
  {id:'yoga',example:6,kind:'wellness',code:'HD6',
   title:['Студия йоги','Yoga studio'],detail:['4 места','4 places'],
   caption:['Открытый центр и четыре места для занятий.','An open centre and space for four mats.']}
 ]},
 {title:['Общая комната','Living spaces'],items:[
  {id:'kitchen',cover:'panels',example:14,kind:'home',code:'HD8',
   title:['Кухня под ярусом','Kitchen below the loft'],detail:['Семейный дом','Family home'],
   caption:['Под спальным ярусом помещается кухня. Высокая часть купола остаётся гостиной.','The kitchen fits below the loft, leaving the full height of the dome for the living room.']},
  {id:'blue',cover:'panels',example:16,kind:'home',code:'HD6',
   title:['Синий диван','Blue sofa'],detail:['3 секции','3 sections'],
   caption:['Три секции вдоль стены прямо под окнами. Под сиденьями спрятаны ящики.','Three seats fit the wall just below the windows, with drawers tucked underneath.']},
  {id:'timber',cover:'panels',example:17,kind:'home',code:'HD6',
   title:['Диван с ящиками','Sofa with storage'],detail:['Встроенное хранение','Built-in storage'],
   caption:['Модульный диван повторяет стену. Под сиденьями выдвигаются ящики.','A sofa follows the wall. Drawers slide out from under the seats.']}
 ]},
 {title:['Спальни и детская','Bedrooms and nursery'],items:[
  {id:'loft',cover:'panels',example:20,kind:'home',code:'HD8',
   title:['Спальня под крышей','Loft bedroom'],detail:['4 спальных места','Sleeps four'],
   caption:['Двуспальная кровать наверху. Ещё два места для сна на нижнем уровне.','A double bed in the loft and room for two more downstairs.']},
  {id:'kids',cover:'panels',pair:true,example:11,kind:'home',code:'HD6 Duo',
   title:['Детская в своём куполе','Children’s room'],detail:['2 кровати','2 beds'],
   caption:['Через короткий переход из общей комнаты дети попадают в свою половину дома.','A short passage leads from the living room to a separate space for the children.']},
  {id:'bedroom',cover:'panels',pair:true,example:13,kind:'home',code:'HD6 Duo',
   title:['Спальня во втором куполе','Bedroom in the second dome'],detail:['2 спальни','2 bedrooms'],
   caption:['Во втором куполе есть двуспальная кровать у окна, встроенное хранение и место для чтения.','The second dome has a double bed below the window, built-in storage and a reading nook.']}
 ]},
 {title:['Для встреч','Places to gather'],items:[
  {id:'cells',cover:'panels',example:15,kind:'home',code:'HD6',
   title:['Подиум со столом','Platform and folding table'],detail:['Складная мебель','Folding furniture'],
   caption:['За откидным столом можно сесть на подиум или на два складных табурета. На ночь подиум превращается в гостевую кровать.','Sit on the platform or use the two folding stools. At night, fold away the table to make a guest bed.']},
  {id:'lounge',example:19,kind:'home',code:'HD7',
   title:['Чайная у окна','Tea corner'],detail:['4 места','4 places'],
   caption:['Две пары низких кресел у окон. Чайник и посуда помещаются в невысокий буфет с раздвижными дверцами.','Two pairs of low chairs face the windows. The teapot and cups fit in a low cabinet with sliding doors.']},
  {id:'salon',cover:'panels',pair:true,example:12,kind:'home',code:'HD6 Duo',
   title:['Гостиная в саду','Garden lounge'],detail:['Отдельная гостиная','Second living room'],
   caption:['Из кухни в соседний купол ведёт короткий переход. В гостиной есть диван с ящиками, кресла и стеллаж с книгами.','A short passage links the kitchen and the second dome. The lounge has a storage sofa, armchairs and a bookcase.']}
 ]},
 {title:['Сады и оранжереи','Gardens and greenhouses'],items:[
  {id:'tropical',example:28,kind:'garden',code:'TD7',
   title:['Подвесной сад','Hanging garden'],detail:['3 места','3 places'],
   caption:['Кашпо висят на отдельной раме над проходом. Внизу растут цитрусовые и бананы.','A freestanding frame holds planters above the path. Citrus and banana plants grow below.']},
  {id:'plants',example:7,kind:'garden',code:'HD7',
   title:['Зимний сад','Winter garden'],detail:['4 места','4 places'],
   caption:['Посадки у окон и подвесные кашпо под сводом.','Plants by the windows and hanging planters under the dome.']},
  {id:'seedlings',example:10,kind:'garden',code:'HD6',cover:'film',
   title:['Огород в два яруса','Two-tier kitchen garden'],detail:['Под плёнкой','Film cover'],
   caption:['Лёгкий плёночный тент пропускает свет и к подвесным ящикам, и к грядкам на земле.','The translucent film lets daylight reach both hanging trays and raised beds.']}
 ]}
];

export const houses=formsIndex.flatMap(c=>c.items);
export const interiors=roomsIndex.flatMap(c=>c.items);
export const chaptersFor=group=>group===houses?formsIndex:roomsIndex;

const all=['Все','All'];
const forms={all,single:['Один купол','Single'],joined:['Составные','Joined'],light:['Лёгкие','Lightweight']};
const uses={all,home:['Дом','Home'],studio:['Работа','Work'],wellness:['Йога и спа','Yoga & spa'],garden:['Сады','Gardens']};
export const filtersFor=group=>group===houses?forms:uses;

// Look up the opposite shot by project number. Shape-only studies have no fitted interior.
export function otherView(item){
 if(!item.example)return;
 return (houses.includes(item)?interiors:houses).find(v=>v.example===item.example);
}

// Match the editor's inexpensive eligibility checks. The spatial solver
// still checks the doorway, walkways and capacity before applying a room.
export function canOfferFit(item,parts,cover){
 return (parts===2||parts===1&&!item.pair)&&(!item.cover||item.cover===cover);
}
export function exampleLink(item,inside=false){
 const key=item.shape?'shape='+item.shape:'example='+item.example;
 return './editor.html?'+key+(inside?'#group-space':'#group-house');
}
export const fitLink=item=>'./editor.html?fit='+item.example+'#group-space';
