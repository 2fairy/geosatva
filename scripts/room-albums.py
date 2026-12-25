"""Generate after scripts/room-portraits.mjs and Sculta editions 0 and 1."""
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import simpleSplit
from pypdf import PdfReader
import json,subprocess,os,sys
from svglib.svglib import svg2rlg
from reportlab.graphics import renderPDF

source=Path(os.environ.get('PORTRAIT_DIR','output/room-portraits'))
model_dir=Path(os.environ.get('TIMBER_EDITION_DIR','outputs/timber-lab/sculta-edition-0'))
target=Path('assets/rooms')
target.mkdir(parents=True,exist_ok=True)
base='https://2fairy.github.io/geosatva/'
# The reader and the booklet describe the exact same configurations.
catalog=json.loads(subprocess.check_output(['node','--input-type=module','-e',
 "import {roomHomes} from './src/house-stories.js';import {picks} from './scripts/room-gallery.mjs';"
 "console.log(JSON.stringify(Object.fromEntries(roomHomes.map(({type,items})=>[type,items.map((v,i)=>[picks[type][i],v.name[0],v.id])]))))"]))
pdfmetrics.registerFont(TTFont('Geo','assets/DejaVuSans.ttf'))
W,H=900,600
ink='#20251f';paper='#f7f5ee';olive='#626728';muted='#555c55'
def text(x,y,s,size=13,color=ink,limit=None):
 if limit:assert pdfmetrics.stringWidth(s,'Geo',size)<=limit,s
 c.setFillColor(HexColor(color));c.setFont('Geo',size);c.drawString(x,y,s)
def lines(x,y,s,w,size=14,lead=21):
 for line in simpleSplit(s,'Geo',size,w):
  text(x,y,line,size,ink,w+.01);y-=lead
 return y
def sheet():
 c.setFillColor(HexColor(paper));c.rect(0,0,W,H,stroke=0,fill=1)
def photo(name,x,y,width):
 c.drawImage(str(target/(name+'-photo.jpg')),x,y,width,width*2/3,preserveAspectRatio=True)
 text(x,y-15,'Визуализация по 3D-модели',10,muted)
def plan(name,x,y,width):
 drawing=svg2rlg(str(target/(name+'-plan.svg')))
 size=width*2/3
 drawing.scale(size/drawing.width,size/drawing.height)
 renderPDF.draw(drawing,c,x+(width-size)/2,y)
def folio(number,title):
 text(34,564,'GEOSATVA     /     '+title.upper(),11,olive,550)
 text(754,564,'ЭСКИЗ     /     '+str(number).zfill(2)+' — 04',11,olive)
 c.setStrokeColor(HexColor('#c7c8b7'));c.line(34,546,865,546)
def link(x,y,url,label):
 text(x,y,label+'  ↗',13,olive)
 c.linkURL(url,(x,y-6,x+220,y+16),relative=0)
def generate(ids,file,title):
 global c,key
 c=Canvas(str(target/(file+'.pdf')),pagesize=(W,H),pageCompression=1)
 c.setTitle(title+' · GeoSatva');c.setAuthor('GeoSatva')
 for key in ids:
  (_,t,first),(_,v,_)=catalog[key]
  record=json.loads((source/(key+'.json')).read_text())
  name=record['name']
  f=json.loads((model_dir/(key+'.json')).read_text())
  dims=' × '.join(f'{v:.2f}'.replace('.',',') for v in (f['dim']['w'],f['dim']['l'],f['bounds'][1][1]))+' м'
  sheet();folio(1,'Дома и интерьеры')
  photo(first+'-outside',34,97,648)
  text(710,492,'ИНТЕРЬЕРЫ',12,olive)
  y=lines(710,450,t,156,15);lines(710,y-18,v,156,15)
  if key=='saucer':lines(710,220,'Общественный павильон',150,14,19)
  text(34,41,name,36,ink,580);text(623,55,'ГАБАРИТЫ МОДЕЛИ',10,olive);text(623,34,dims,16)
  c.showPage()
  for i,(frame,label,room) in enumerate(catalog[key]):
   sheet();folio(i+2,name)
   photo(room,34,120,600)
   text(660,500,'ВАРИАНТ  '+str(i+1).zfill(2),11,olive)
   y=lines(660,454,label,205,23,29)
   text(34,76,['Светлая отделка','Деревянная отделка'][i],15)
   link(660,57,base+record['meta'][i][2:]+'#group-space','Открыть вариант в 3D')
   c.showPage()
  sheet();folio(4,name)
  text(34,490,'Сравните расстановки',28)
  for i,(frame,label,room) in enumerate(catalog[key]):
   x=34+i*425
   plan(room,x,190,405)
   text(x,151,label,17,ink,406)
   link(x,114,base+record['meta'][i][2:]+'#group-space','Открыть вариант в 3D')
  c.showPage()
 c.save()
 doc=PdfReader(target/(file+'.pdf'))
 assert len(doc.pages)==4*len(ids)
 for j,page in enumerate(doc.pages):
  assert 'GEOSATVA' in page.extract_text()
  if j%4:assert page.get('/Annots')
for key in sys.argv[1:] or catalog:
 generate([key],key,json.loads((source/(key+'.json')).read_text())['name'])

generate(list(catalog),'collection','Девять проектов и восемнадцать интерьеров')
