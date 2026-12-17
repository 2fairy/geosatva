import * as T from 'three';
import {props} from './site-props.js';
import {bedding,pillow} from './space-fabric.js';
import {fittedSolid} from './space-model.js';
import {spaceWardrobe} from './space-wardrobe.js';
import {spaceLiving} from './space-living.js';
import {mid} from './space-zones.js';
import {kidsHeadboard,kidsDesk,playMat} from './space-kids.js';

const oak=0xb9865a,walnut=0x654333,brass=0xb79160,ink=0x372f29;
const cream=0xe6d5bd,moss=0x74774d,linen=0xb5a089;
const paper=[0x5a4a39,0xad7546,0xc0ad8e,0x6a744f,0x895c3a,0xd7c6a9];

function nightstand(part,[l,r,a,b]){
 const x=(l+r)/2,z=(a+b)/2,w=r-l,d=b-a;
 part('stock',walnut,x,.201,z,w-.027,.402,d-.03);
 for(const y of [.133,.312]){
  part('stock',oak,x,y,b-.014,w-.015,.172,.022);
  part('stock',ink,x,y+.05,b-.003,.112,.008,.005,0,0,0,'metal');
 }
 part('stock',oak,x,.414,z,w,.024,d);
 part('barrel',brass,x,.448,z-.016,.077,.044,.077,0,0,0,'metal');
 part('barrel',ink,x,.576,z-.016,.01,.217,.01,0,0,0,'metal');
 part('barrel',0xedcd99,x,.73,z-.016,.103,.155,.103);
 part('barrel',0xffdea6,x,.652,z-.016,.101,.006,.101,0,0,0,'glow');
 for(let i=0;i<2;i++)part('stock',i?linen:walnut,x,.433+i*.015,z+.127,.163,.014,.108,0,i*.084);
}

function bedFrame(q,kit,root,shared,seed){
 const {box:[l,r,a,b],mattress:m,slots,reverse}=q;
 const {part,at}=kit,w=r-l,d=b-a,wide=slots===2;
 const [x,z]=mid(m),theta=reverse?Math.PI:0;
 at(x,0,reverse?b:a,theta,()=>{
  part('stock',ink,0,.076,d/2,w-.141,.152,d-.147);
  part('stock',oak,0,.18,d/2,w,.059,d);
  for(const s of [-1,1]){
   for(let j=0;j<2;j++){
    const u=s*(w/2-.039),v=d*(.25+j*.5);
    part('stock',walnut,u,.093,v,.018,.112,d/2-.013);
    part('stem',brass,u+.011*s,.126,v,.009,.008,.105,0,0,0,'metal');
   }
  }
  part('stock',walnut,0,.583,.029,w,.755,.058);
  const slats=Math.floor(w/.042);
  for(let i=0;i<slats;i++)part('stem',i%3?oak:0xa4764b,w*((i+.5)/slats-.5),.598,.066,
   w/slats-.007,.722,.016);
  part('stock',oak,0,.95,.044,w,.028,.086);
  part('stem',0xffcf88,0,.93,.079,w-.068,.008,.009,0,0,0,'glow');
  if(q.kids)kidsHeadboard(q,part);
  part('upholstery',cream,0,.322,d-1.018,w-.036,.228,2);
  part('upholstery',0xad9a7d,0,.282,d-1.018,w-.031,.009,1.996);
  for(const sign of wide?[-1,1]:[1]){
   const xx=sign*(w/2-.104);
   part('stock',ink,xx,.843,.111,.065,.076,.077,0,0,0,'metal');
   part('barrel',brass,xx,.807,.17,.041,.105,.041,-.58,0,0,'metal');
   part('barrel',0xffd48c,xx,.762,.199,.037,.006,.037,-.58,0,0,'glow');
  }
 });
 // Reuse the dense, stitched bedding meshes across identical mattresses.
 // Single beds have one real pillow stack, independent of the double.
 const key=(m[1]-m[0]).toFixed(3);
 if(!shared.has(key)){
  const cloth=bedding(m[1]-m[0],2,seed);
  if(!wide){
   for(const p of [...cloth.children])if(p.name==='Подушка'){
    cloth.remove(p);p.geometry.dispose();p.material.dispose();
   }
   for(let i=0;i<2;i++){
    const p=pillow(i?.416:.624,.153,.353,i?0xbf8656:cream,seed+i);
    p.position.set(i?.071:0,.092+i*.087,-.748+i*.153);p.rotation.x=.22+i*.45;cloth.add(p);
   }
  }
  shared.set(key,cloth);
 }
 const set=shared.get(key).clone();
 set.name=wide?'Двуспальная кровать':'Одноместная кровать';
 set.position.set(x,.435,z);set.rotation.y=theta;root.add(set);
}

function chair(part,x,z,reading){
 const w=reading?.705:.49,depth=reading?.607:.46;
 for(const u of [-1,1])for(const v of [-1,1]){
  const leg=x+u*(w/2-.054);
  part('stock',walnut,leg,.195,z+v*(depth/2-.067),.034,.39,.034);
 }
 part('upholstery',moss,x,.425,z,w,.118,depth);
 const rear=reading?-1:1;
 part('upholstery',0x5c623c,x,.684,z+rear*(depth/2-.041),w,.49,.114,rear*.12);
 for(const s of [-1,1]){
  if(reading)part('upholstery',moss,x+s*(w/2-.035),.537,z,.089,.29,depth);
  else part('stock',oak,x+s*(w/2-.038),.64,z+.186,.033,.47,.039,.096);
 }
 if(reading)part('upholstery',linen,x-.118,.631,z-.094,.313,.316,.145,-.311,.123,-.124);
}

function library(q,{part,at}){
 const {box:[l,r,a],height:h,chairs}=q,w=r-l,reading=q.name==='library';
 const x=(r+l)/2;
 at(x,0,a,0,()=>{
  part('stock',0x946a4a,0,h/2,.017,w,h,.034);
  for(const sign of [-1,1])part('stock',walnut,sign*(w/2-.012),h/2,.138,.024,h,.274);
  const shelves=reading?[.121,.467,.794,1.127,1.469]:[1.568,1.926];
  for(const [j,y] of shelves.entries()){
   part('stock',oak,0,y,.145,w-.048,.028,.268);
   if(j===shelves.length-1)continue;
   const stride=.044,n=Math.floor((w-.12)/stride);
   for(let i=0;i<n;i++){
    const set=(i+5*j)%19;
    if(set>12)continue;
    const tone=paper[(i*5+j)%paper.length],u=(i-(n-1)/2)*stride;
    const height=.166+.018*((i*7+j)%6);
    part('stock',tone,u,y+.014+height/2,.151,.041,height,.167);
    if(i%3)part('stem',cream,u,y+.068,.235,.039,.005,.002);
   }
  }
  part('stem',0xffcd82,0,shelves.at(-2)-.018,.229,w-.086,.009,.016,0,0,0,'glow');
  if(!reading){
   part('stock',oak,0,.738,.397,w-.062,.048,.722);
   for(const sign of [-1,1]){
    const u=sign*(w/2-.189);
    part('stock',walnut,u,.364,.368,.31,.7,.638);
    for(let i=0;i<3;i++){
     part('stock',0x815438,u,.147+i*.213,.692,.304,.204,.031);
     part('stock',brass,u,.199+i*.213,.712,.137,.011,.013,0,0,0,'metal');
    }
   }
  }
  for(let i=0;i<chairs;i++){
   const u=chairs===2?(i-.5)*(reading?1.04:.922):0;
   chair(part,u,reading?.786:1.021,reading);
   if(reading)continue;
   // Desk with a fine-bezel display, keyboard, mouse, cup and task light.
   part('stock',ink,u,.774,.267,.298,.024,.219,0,0,0,'metal');
   part('stock',ink,u,.934,.209,.044,.317,.052,0,0,0,'metal');
   part('stock',ink,u,1.09,.254,.596,.354,.047);
   part('stem',0x28373a,u,1.091,.279,.57,.327,.005,0,0,0,'metal');
   part('stock',0xbfb8ab,u,.773,.561,.393,.021,.132);
   for(let j=0;j<4;j++)part('stem',0x594e41,u,.784,.514+j*.03,.363,.003,.018);
   part('upholstery',cream,u+.259,.781,.565,.064,.038,.105);
   part('barrel',cream,u-.307,.808,.585,.04,.092,.04);
   part('barrel',0x573321,u-.307,.854,.585,.034,.003,.034);
  }
  if(!reading){
   const u=w/2-.165;
   part('barrel',brass,u,.78,.453,.078,.036,.078,0,0,0,'metal');
   part('stock',ink,u,.971,.453,.015,.363,.015,0,0,0,'metal');
   part('stock',ink,u-.072,1.143,.453,.155,.015,.015,0,0,0,'metal');
   part('barrel',walnut,u-.144,1.105,.453,.078,.093,.078);
   part('barrel',0xffd187,u-.144,1.058,.453,.073,.006,.073,0,0,0,'glow');
  }
 });
}

export function spaceAnnex(annex){
 const root=new T.Group(),kit=props('Мебель второго купола'),shared=new Map();
 root.name='Второй купол';
 const {regions,wardrobe,living,seed,mode}=annex;
 let lamp;
 for(const q of regions){
  if(q.name==='bed'){
   bedFrame(q,kit,root,shared,seed);
   if(!lamp)lamp=[mid(q.box)[0],1.085,q.box[2]+.35];
  }
  if(q.name==='nightstand')nightstand(kit.part,q.box);
  if(q.kids&&q.name==='desk'){
   root.add(kidsDesk(q));
   lamp=[mid(q.box)[0]+(q.chairs===2?0:(q.box[1]-q.box[0])*.29),1.028,q.box[2]+.399];
  }else if(q.name==='desk'||q.name==='library'){
   library(q,kit);lamp=[mid(q.box)[0],q.height-.57,q.box[2]+.403];
  }
 }
 root.add(kit.build());
 if(annex.play)root.add(playMat(annex.play,seed));
 if(wardrobe)root.add(spaceWardrobe({...annex,best:{wardrobe}}));
 if(living){
  const lounge=spaceLiving({...annex,best:living,entryCells:new Set()});
  if(mode==='living'||!lamp)lamp=lounge.userData.lamp;
  root.add(lounge);
 }
 for(const {box,height,sill} of annex.returns){
  const top=sill?height-.023:height;
  const g=fittedSolid(annex,box,0,top);
  if(!g.attributes.position.count){g.dispose();continue}
  const piece=new T.Mesh(g,new T.MeshStandardMaterial({color:walnut,roughness:.72}));
  piece.name='Добор по обшивке';piece.castShadow=piece.receiveShadow=true;root.add(piece);
  if(sill){
   const cap=new T.Mesh(fittedSolid(annex,box,top,height),new T.MeshStandardMaterial({color:0xd4ac77,roughness:.65}));
   cap.name='Полка вдоль кровати';cap.castShadow=cap.receiveShadow=true;root.add(cap);
  }
 }
 root.userData.lamp=lamp;
 root.updateMatrixWorld(true);
 return root;
}
