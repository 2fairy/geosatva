import {porch} from './timber-porch.js';

// The meridian at 45° determines both eaves. All cut edges come from the
// dome rings themselves, so the opening follows diameter and height exactly.
export function buildWing({type, diameter, height, length, profile}, b) {
  const garden=type==='garden', closed=garden&&profile==='fine';
  const fine=garden||profile==='fine';
  const floor = .36, supportTop = floor - .2, radius = diameter / 2;
  const half = radius * Math.SQRT1_2, eave = floor + height * Math.SQRT1_2;
  const ridge = eave + .4, lintel = floor + 2.32;
  const door = -length / 2, jamb = .68;
  const sectors = 2 * Math.ceil(Math.PI * radius / (fine ? 2.24 : 3.2));
  const rows = fine ? 6 : 4;
  const up = [0,1,0], cut = [-1,0,0];
  const point = (i,j) => {
    if (j === rows) return [0,floor + height,0];
    const t = Math.PI * i / sectors, a = Math.PI * j / (2 * rows);
    const r = radius * Math.cos(a);
    return [i === sectors ? 0 : r * Math.sin(t), floor + height * Math.sin(a), r * Math.cos(t)];
  };

  function face(p,kind,name,normal,frame = 'wood', outline = p) {
    // Split opaque wall bays into vertical boards, retaining just one frame.
    if (kind === 'siding' && p.length === 4 && p[0][1] === p[1][1] && p[2][1] === p[3][1]) {
      const count = Math.ceil(Math.hypot(p[1][0]-p[0][0],p[1][2]-p[0][2]) / .19);
      const at = (a,d,i) => a.map((v,k) => v + (d[k]-v)*i/count);
      for (let i=0; i<count; i++) {
        const board=b.panel([at(p[0],p[1],i),at(p[0],p[1],i+1),at(p[3],p[2],i+1),at(p[3],p[2],i)],kind,name,{normal});
        if(i)board.skipLining=true;
        else board.liningShell=p;
      }
    } else {
      const sheet=b.panel(p,kind,name,{normal});
      if(outline!==p)sheet.liningShell=outline;
      normal=sheet.n;
    }
    // A long seam and two adjacent short seams must share the same node.
    outline.forEach((v,i) => {
      const w = outline[(i+1)%outline.length];
      if (v[1] === floor && w[1] === floor) return;
      // The jambs are deeper, independent posts inside the opening.
      if (v[2] === half && w[2] === half && v[0] === w[0] &&
          Math.abs(Math.abs(v[0]-door)-jamb) < 1e-8 && Math.min(v[1],w[1]) === floor) return;
      if (Math.max(v[1],w[1]) === floor + height) return b.edge(v,w,normal,frame,'Ребро вершины',.035,.045);
      b.edge(v,w,normal,frame,frame === 'portal' ? 'Обвязка проёма' : 'Ребро кассеты');
    });
  }

  // Alternating diagonals brace planar trapezoids. The crown closes with
  // a single triangle in each sector. No extrapolation of HD6 cut details.
  for (let i=0; i<sectors; i++) {
    const t = Math.PI * (i+.5) / sectors;
    for (let j=0; j<rows; j++) {
      const p = point(i,j), q = point(i+1,j), r = point(i+1,j+1), s = point(i,j+1);
      const normal = [Math.sin(t), (j+.5)/rows, Math.cos(t)];
      const bay = (i+.5)/sectors;
      const glass = garden ? j<rows-1 || i%3!==0 : j < rows/2 && ((bay > .12 && bay < .4) || (bay > .65 && bay < .8));
      const panels = j === rows-1 ? [[p,q,s]] : j >= rows/2 ? [[p,q,r,s]] :
        (i+j)%2 ? [[p,q,s],[q,r,s]] : [[p,q,r],[r,s,p]];
      for (const panel of panels) {
        const name = panel.length === 4 ? 'Трапеция полукупола' : 'Треугольник полукупола';
        face(panel,glass ? 'glass' : 'metal',glass ? 'Панорама полукупола' : name,normal);
      }
    }
  }

  // The only vertical surfaces on X=0 are outside the gable outline.
  const peak = [0,ridge,0];
  for (const side of [-1,1]) {
    const i = side > 0 ? 0 : sectors;
    const cheek = [[0,floor,side*half],point(i,0)];
    for (let j=1; j<=rows/2; j++) cheek.push(point(i,j));
    face(cheek,'siding','Щека стыка',cut,'portal',[...cheek,[0,lintel,side*half]]);
    for (let j=rows/2; j<rows; j++) {
      face([peak,point(i,j),point(i,j+1)],'glass','Верхний свет над коньком',cut,'portal');
    }
  }

  const bays = Math.ceil((length/2-jamb)/(fine ? 1.12 : 1.6));
  const spacing = (length/2-jamb)/bays;
  const xs = Array.from({length:bays+1},(_,i) => -length + i*spacing);
  if (fine) xs.push(door);
  for (let i=bays; i>=0; i--) xs.push(-i*spacing);
  for (const side of [-1,1]) {
    const z = side*half, normal = [0,0,side];
    const end = (y,z) => [-length,y,z];
    const m = z*.54, mid = ridge - .4*.54;
    for (let i=0; i<xs.length-1; i++) {
      const a = xs[i], d = xs[i+1];
      const roof = [[a,eave,z],[d,eave,z],[d,ridge,0],[a,ridge,0]];
      face(roof,'metal','Фальц ската',[0,half,side*.4],'wood',i ? roof : [...roof,end(mid,m)]);
      const entry = side > 0 && Math.abs((a+d)/2-door) < jamb;
      const window = side > 0 ? a > door : i === 1;
      const wall = (lo,hi) => [[a,lo,z],[d,lo,z],[d,hi,z],[a,hi,z]];
      if (!entry) {
        face(wall(floor,lintel),window ? 'glass' : 'siding',window ? 'Окно крыла' : 'Вертикальная доска',normal,window ? 'dark' : 'wood');
      }
      face(wall(lintel,eave),'glass','Фрамуга крыла',normal, entry ? 'portal' : 'dark');
    }

    face([end(floor,z),end(floor,m),end(lintel,m),end(lintel,z)],'siding','Доска торца',cut);
    face([end(floor,m),end(floor,0),end(lintel,0),end(lintel,m)],'glass','Торцевое окно',cut,'dark');
    face([end(lintel,z),end(lintel,m),end(mid,m),end(eave,z)],'glass','Световой фронтон',cut,'dark');
    face([end(lintel,m),end(lintel,0),end(ridge,0),end(mid,m)],'glass','Световой фронтон',cut,'dark');
  }

  // One level deck, carried by a rim and a continuous beam at the joint.
  const arc = Array.from({length:sectors+1},(_,i) => point(i,0));
  b.panel(arc,'floor','Настил полукупола',{normal:up});
  b.panel([[-length,floor,half],[0,floor,half],[0,floor,-half],[-length,floor,-half]],'floor','Настил крыла',{normal:up});
  const base = ([x,,z]) => [x,supportTop+.08,z];
  const bearer = (a,d) => b.beam(base(a),base(d),.14,.16,'base','Балка основания');
  function post(x,z) {
    b.beam([x,0,z],[x,supportTop,z],.14,.14,'steel','Опора настила');
  }
  arc.forEach((p,i) => {
    if (i) {
      const top = ([x,,z]) => [x,floor-.04,z];
      b.edge(top(arc[i-1]),top(p),up,'base','Обвязка полукупола',.14,.16);
    }
    post(p[0],p[2]);
  });
  b.edge([0,floor-.04,radius],[0,floor-.04,-radius],up,'base','Балка стыка',.14,.16);
  post(0,0);
  for (let i=1; i<sectors; i++) {
    const [x,,z] = arc[i];
    const end = x - .07/Math.tan(Math.PI*(Math.min(i,sectors-i)-.5)/(sectors*2));
    if (end > .14) bearer([.07,0,z],[end,0,z]);
  }
  const spans = Math.ceil(length/2.5);
  for (let i=1; i<=spans; i++) {
    const x = -length*i/spans;
    bearer([x,0,-half],[x,0,half]);
    for (const z of [-half+.07,0,half-.07]) post(x,z);
  }
  for (const z of [-half+.07,0,half-.07]) {
    for (let i=0; i<spans; i++) bearer([-length*i/spans-.07,0,z],[-length*(i+1)/spans+.07,0,z]);
  }
  for (const side of [-1,1]) {
    const x = door+side*(jamb-.035);
    b.beam([x,floor,half-.1],[x,lintel-.0375,half-.1],.07,.2,'portal','Откос входа',[0,0,1]);
  }
  // The return of the ridge and the two bargeboards meet the sloped
  // roof planes. A separate cap flashes the glass at the cut meridian.
  for(const side of [-1,1]){
    const end=side*half;
    for(const [x,name] of [[-length-.015,'Торцевая ветровая доска'],[.015,'Фартук над примыканием']]){
      b.panel([[x,ridge+.025,0],[x,eave+.025,end],[x,eave-.13,end],[x,ridge-.13,0]],
        x<0?'trim':'dark',name,{normal:[Math.sign(x),0,0],thickness:.025});
    }
    const ledge=side*(half+.024);
    b.beam([-length,eave-.046,ledge],[0,eave-.046,ledge],.048,.107,'dark','Капельник карниза');
  }
  // Faceted portal with a dark soffit, timber returns and two glazed
  // sliding leaves parked on the outside of the adjacent bays.
  const peakY=lintel+.07, z=half+.012;
  for(const s of [-1,1]){
    const a=door+s*.70, d=door+s*.855;
    b.panel([[a,floor,z],[d,floor,z+.21],[d,peakY-.17,z+.21],[a,peakY-.17,z]],
     'trim','Раскрытый откос',{normal:[-s,0,.7],thickness:.04});
    b.panel([[a,peakY-.17,z],[d,peakY-.17,z+.21],[door,peakY+.17*.155/.70,z+.21],[door,peakY,z]],
     'trim','Скошенный козырёк',{normal:[0,-1,.3],thickness:.065});
    const p=door+s*.885, q=p+s*.55;
    b.panel([[p,floor,z+.04],[q,floor,z+.04],[q,lintel-.08,z+.04],[p,lintel-.08,z+.04]],
     'glass','Сдвинутая створка входа',{normal:[0,0,1]});
    b.beam([p,floor,z+.04],[p,lintel-.08,z+.04],.045,.045,'dark','Профиль створки');
    b.beam([p+s*.075,floor+.78,z+.09],[p+s*.075,floor+1.18,z+.09],.025,.035,'portal','Ручка створки');
    for(const dy of [.8,1.16])b.beam([p+s*.075,floor+dy,z+.04],[p+s*.075,floor+dy,z+.073],.023,.022,'dark','Крепление ручки');
  }
  porch(b,door,half,floor);
  const openings=[{name:'Вход в крыло',from:[door,floor,half+.6],to:[door,floor,half-.8],width:1.02,height:2.1}];
  const transition={name:garden?'Дверь в сад':'Переход в полукупол',from:[-1,floor,0],to:[1,floor,0],width:garden?1.2:2.4,height:2.1};
  if(garden){
    const x=-.13,y=floor+2.25;
    const pane=(a,d,lo,hi,name,px=x)=>b.panel([[px,lo,a],[px,lo,d],[px,hi,d],[px,hi,a]],
      'glass',name,{normal:[1,0,0]});
    for(const s of [-1,1]){
      const near=s*.67,far=s*half;
      pane(near,far,floor,y,'Перегородка сада');
      b.panel([[x,y,0],[x,y,far],[x,eave,far],[x,ridge,0]],'glass','Фрамуга перегородки',{normal:[1,0,0]});
      b.beam([x,floor,near],[x,y-.035,near],.07,.08,'dark','Косяк раздвижной двери');
      const inner=closed?0:s*.71;
      pane(inner,inner+s*.67,floor,y-.04,'Створка сада',x-.065);
      b.beam([x-.065,floor,inner+s*.014],[x-.065,y-.04,inner+s*.014],.024,.028,'dark','Профиль раздвижной створки');
    }
    b.beam([x,y,-half+.135],[x,y,half-.135],.085,.07,'dark','Направляющая двери');
  }
  if(!closed)openings.push(transition);
  return {floor,threshold:floor,supportTop,openings,closed,transition,wingArea:2*half*length};
}
