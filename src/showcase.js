// Pair each visualisation with a viewport from the same project.
// No editor or geometry imports on the landing page.
export const houses=[
 {id:'wings',shape:'tria-wings',kind:'joined',code:'TRIA',
  title:['Два крыла','Two wings'],
  caption:['Вход в центре, по бокам два крыла на общей террасе. Для трёх куполов доступна только внешняя конструкция.','Two wings flank a central entrance on a shared deck. This three-dome project opens as a shell only.']},
 {id:'glade',example:16,kind:'single',code:'HEXA HD6',
  title:['Дом для двоих','Home for two'],
  caption:['Спальня на антресоли, кухня и гостиная внизу.','A sleeping loft above a kitchen and living room.']},
 {id:'duet',shape:'zome-duet',kind:'joined',code:'ZOME',
  title:['Дуэт','Duet'],
  caption:['Ромбовидные панели образуют два остроконечных свода. В редакторе можно изучить их стык и каркас.','Diamond panels form two pointed vaults. Explore their frame and the joint between them.']},
 {id:'longhall',example:27,kind:'single',code:'TRIA 11 × 7',
  title:['Вытянутая галерея','Oval gallery'],
  caption:['Один купол вытянут в длину. Внутри зал для занятий с окнами на лес.','A single elongated dome houses a yoga hall overlooking the forest.']},
 {id:'film',example:10,kind:'light',code:'HEXA HD6',
  title:['Оранжерея под плёнкой','Film greenhouse'],
  caption:['Лёгкое покрытие и грядки в два яруса.','A light cover and two levels of planting.']},
 {id:'zd7',shape:'zd7',kind:'single',code:'ZOME ZD7',
  title:['Высокий свод','High vaulted dome'],
  caption:['Ромбовидные панели сходятся к вершине.','Diamond-shaped panels meet at the apex.']},
 {id:'pair',example:11,kind:'joined',code:'HD6 Duo',
  title:['Дом с детской','Family home'],
  caption:['Два купола с общим входом и переходом между комнатами.','Two domes with a shared entrance and a connecting passage.']},
 {id:'td6',shape:'td6',kind:'single',code:'TRIA TD6',
  title:['Треугольный каркас','Triangular frame'],
  caption:['Каркас из треугольников и терраса по кругу.','A triangular frame with a wraparound deck.']},
 {id:'tent',example:9,kind:'light',code:'HEXA HD5',
  title:['Тент на поляне','Canvas shelter'],
  caption:['Ткань натянута на рёбра. Вместо настила под ногами ровный грунт.','Fabric stretches over the ribs. The shelter sits directly on level ground.']}
];

export const interiors=[
 {id:'music',example:24,kind:'studio',code:'TD7',
  title:['Студия звукозаписи','Recording studio'],
  caption:['Синтезатор, микрофон и полки с винилом под треугольными окнами.','A keyboard, a microphone and shelves of vinyl beneath triangular windows.']},
 {id:'practice',example:27,kind:'wellness',code:'TRIA 11 × 7',
  title:['Йога на шестерых','Yoga for six'],
  caption:['В вытянутом зале шесть ковриков образуют круг. Середина остаётся свободной.','Six mats form a circle in the oval hall, leaving the centre open.']},
 {id:'loft',cover:'panels',example:20,kind:'home',code:'HD8',
  title:['Спальня под крышей','Loft bedroom'],
  caption:['Двуспальная кровать наверху. Ещё два места для сна на нижнем уровне.','A double bed in the loft and room for two more downstairs.']},
 {id:'tropical',example:28,kind:'garden',code:'TD7',
  title:['Подвесной сад','Hanging garden'],
  caption:['Кашпо висят на отдельной раме над проходом. Внизу растут цитрусовые и бананы.','A freestanding frame holds planters above the path. Citrus and banana plants grow below.']},
 {id:'atelier',example:8,kind:'studio',code:'HD8',
  title:['Мастерская художника','Artist’s studio'],
  caption:['Мольберты стоят у окон. Ширмы отделяют место для живописи от рабочих столов.','Easels stand by the windows. Screens separate the painting area from the desks.']},
 {id:'blue',cover:'panels',example:16,kind:'home',code:'HD6',
  title:['Синий диван','Blue sofa'],
  caption:['Три секции вдоль стены прямо под окнами. Под сиденьями спрятаны ящики.','Three seats fit the wall just below the windows, with drawers tucked underneath.']},
 {id:'library',example:26,kind:'studio',code:'ZD8',
  title:['Читальня под сводом','Vaulted reading room'],
  caption:['Между книжными шкафами четыре места для чтения. Над ними смыкаются ромбы из дерева.','Four reading spots between the bookcases, under a vault of wooden diamonds.']},
 {id:'office',example:25,kind:'studio',code:'TD5',
  title:['Кабинет на двоих','Shared office'],
  caption:['Два стола по сторонам от окна и общий шкаф посередине.','Two desks flank a forest window, with a shared bookcase between them.']},
 {id:'kids',cover:'panels',pair:true,example:11,kind:'home',code:'HD6 Duo',
  title:['Детская в своём куполе','A dome for the kids'],
  caption:['Через короткий переход из общей комнаты дети попадают в свою половину дома.','A short passage leads from the living room to a separate space for the children.']},
 {id:'water',cover:'panels',example:22,kind:'wellness',code:'HD8',
  title:['Бассейн и баня','Pool and sauna'],
  caption:['Парная вдоль стены, широкие ступени под водой.','A sauna follows the perimeter and broad steps lead into the pool.']},
 {id:'yoga',example:6,kind:'wellness',code:'HD6',
  title:['Студия йоги','Yoga studio'],
  caption:['Открытый центр и четыре места для занятий.','An open centre and space for four mats.']},
 {id:'kitchen',cover:'panels',example:14,kind:'home',code:'HD8',
  title:['Кухня под ярусом','Kitchen below the loft'],
  caption:['Под спальным ярусом помещается кухня. Высокая часть купола остаётся гостиной.','The kitchen fits below the loft, leaving the full height of the dome for the living room.']},
 {id:'plunge',cover:'panels',example:18,kind:'wellness',code:'HD7',
  title:['Купель у окна','Plunge pool'],
  caption:['Небольшая шестигранная купель со ступенями и поручнем.','A compact six-sided plunge pool with timber steps and a handrail.']},
 {id:'plants',example:7,kind:'garden',code:'HD7',
  title:['Зимний сад','Winter garden'],
  caption:['Посадки у окон и подвесные кашпо под сводом.','Plants by the windows and hanging planters under the dome.']},
 {id:'cells',cover:'panels',example:15,kind:'home',code:'HD6',
  title:['Подиум со столом','Platform and folding table'],
  caption:['Стол складывается к стене, а подиум служит гостевой кроватью.','The table folds against the wall and the platform doubles as a guest bed.']},
 {id:'seedlings',example:10,kind:'garden',code:'HD6',cover:'film',
  title:['Огород в два яруса','Two-tier kitchen garden'],
  caption:['Лёгкий плёночный тент пропускает свет и к подвесным ящикам, и к грядкам на земле.','The translucent film lets daylight reach both hanging trays and raised beds.']},
 {id:'lounge',example:19,kind:'home',code:'HD7',
  title:['Чайная у окна','Tea corner'],
  caption:['Низкий столик и кресла из отдельных модулей повторяют рисунок окон.','A low table and modular chairs echo the shape of the windows.']},
 {id:'timber',cover:'panels',example:17,kind:'home',code:'HD6',
  title:['Диван с ящиками','Sofa with storage'],
  caption:['Модульный диван повторяет стену. Под сиденьями выдвигаются ящики.','A sofa follows the wall. Drawers slide out from under the seats.']}
];

const all=['Все','All'];
const forms={all,single:['Один купол','Single'],joined:['Составные','Joined'],light:['Тенты','Tents']};
const uses={all,home:['Дом','Home'],studio:['Студии','Studios'],wellness:['Йога и спа','Yoga & spa'],garden:['Сады','Gardens']};
export const filtersFor=group=>group===houses?forms:uses;

// Look up the opposite shot by project number. Shape-only studies have no fitted interior.
export function otherView(item){
 if(!item.example)return;
 return (houses.includes(item)?interiors:houses).find(v=>v.example===item.example);
}

// Alternate pairs and triptychs, leaving no orphan when filtering the gallery.
export function spreadColumns(count,reverse=false){
 if(count===1)return [12];
 const columns=[];
 for(let row=0;columns.length<count;row++){
  const left=count-columns.length;
  if(left===3||(left>=5&&row%2))columns.push(4,4,4);
  else{
   columns.push(...(reverse?[5,7]:[7,5]));
   reverse=!reverse;
  }
 }
 return columns;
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
