// Each photo is paired with an actual view of the same editor project.
// Keep this manifest independent of the 3D and engineering modules.
export const houses=[
 {id:'glade',example:16,code:'HEXA HD6',
  title:['Дом для двоих','Home for two'],
  caption:['Спальня на антресоли, кухня и гостиная внизу.','A sleeping loft above a kitchen and living room.']},
 {id:'zd7',shape:'zd7',code:'ZOME ZD7',
  title:['Купол с высоким сводом','High vaulted dome'],
  caption:['Ромбовидные панели сходятся к вершине.','Diamond-shaped panels meet at the apex.']},
 {id:'pair',example:11,code:'HD6 Duo',
  title:['Дом с детской','Family home'],
  caption:['Два купола с общим входом и переходом между комнатами.','Two domes with a shared entrance and a connecting passage.']},
 {id:'td6',shape:'td6',code:'TRIA TD6',
  title:['Треугольный каркас','Triangular frame'],
  caption:['Каркас из треугольников и терраса по кругу.','A triangular frame with a wraparound deck.']},
 {id:'film',example:10,code:'HEXA HD6',
  title:['Оранжерея под плёнкой','Film greenhouse'],
  caption:['Лёгкое покрытие и грядки в два яруса.','A light cover and two levels of planting.']}
];

export const interiors=[
 {id:'timber',example:17,code:'HD6',
  title:['Гостиная с хранением','Living room with storage'],
  caption:['Модульный диван повторяет стену. Под сиденьями выдвигаются ящики.','A sofa follows the wall. Drawers slide out from under the seats.']},
 {id:'water',example:22,code:'HD8',
  title:['Бассейн и баня','Pool and sauna'],
  caption:['Парная вдоль стены, широкие ступени под водой.','A sauna follows the perimeter and broad steps lead into the pool.']},
 {id:'cells',example:15,code:'HD6',
  title:['Подиум со столом','Platform and folding table'],
  caption:['Стол складывается к стене, а подиум служит гостевой кроватью.','The table folds against the wall and the platform doubles as a guest bed.']},
 {id:'plants',example:7,code:'HD7',
  title:['Зимний сад','Winter garden'],
  caption:['Посадки у окон и подвесные кашпо под сводом.','Plants by the windows and hanging planters under the dome.']},
 {id:'yoga',example:6,code:'HD6',
  title:['Студия йоги','Yoga studio'],
  caption:['Открытый центр и четыре места для занятий.','An open centre and space for four mats.']}
];

export function exampleLink(item,inside=false){
 const key=item.shape?'shape='+item.shape:'example='+item.example;
 return './editor.html?'+key+(inside?'#group-space':'#group-house');
}
export const fitLink=item=>'./editor.html?fit='+item.example+'#group-space';
