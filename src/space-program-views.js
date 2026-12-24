import {loungerView} from './space-lounger-plan.js';
import {saunaGeometry,saunaView} from './space-sauna-plan.js';
import {purposes,activityRole} from './space-use.js';
import {byPublicWC} from './space-public-wc-plan.js';

export function islandPose(plan,annex,index=0,layer){
 const room=annex?plan.annex:plan;
 const all=room.best.items.filter(q=>q.purpose==='garden'&&q.kind==='station');
 const q=all[index]??all[0];
 if(!q)return;
 const point=(x,y,z)=>{
  const [a,b]=annex?plan.annexTransform.toMain([x,z]):[x,z];
  return [a,y,b];
 };
 // Fit both the root collar and the actual tallest tip. The height of the
 // planter reservation can be several times that of a low Carex clump.
 const full=room.settings.planting==='tropical',reach=room.best.activity?(full?.74:.93):1;
 const [u,v]=q.approach??[0,0],h=q.h;
 const plants=layer?.children.filter(o=>o.userData.kind==='station'&&o.userData.purpose==='garden');
 const crown=(plants?.[index]??plants?.[0])?.userData.crown;
 if(crown&&room.best.activity){
  const base=h*.171,eye=1.23;
  // Every point along this segment belongs to the validated approach.
  const desired=Math.max(q.w*.88,.44*q.d+(crown-base)*.75);
  const k=Math.max(0,Math.min(reach,(Math.hypot(q.x,q.z)-desired)/Math.max(.001,Math.hypot(u,v))));
  const dist=Math.hypot(q.x-u*k,q.z-v*k);
  const hi=Math.atan2(crown-eye,dist+(crown>eye?-.42:.48)*q.d);
  const lo=Math.atan2(base-eye,dist-.39*q.d);
  const span=Math.max(.96,(hi-lo)/.80,2*Math.atan2(q.w*.54,dist-.14*q.d));
  const aim=eye+dist*Math.tan((hi+lo)/2-span*.032);
  return {eye:point(u*k,eye,v*k),target:point(q.x,aim,q.z),fov:Math.min(96,span*180/Math.PI)};
 }
 return {eye:point(u*reach,1.23,v*reach),target:point(q.x,h*(full?.48:.35),q.z),
  fov:room.best.activity?(full?75:65):91};
}

export function bridgePose(plan,annex,index=0,fraction=0){
 const garden=(annex?plan.annex:plan).best.gantry;
 const t=garden.trays[index]??garden.trays[0];
 const {x,z,bottom,service}=t;
 const point=(x,y,z)=>{
  const [a,b]=annex?plan.annexTransform.toMain([x,z]):[x,z];
  return [a,y,b];
 };
 // The centre is always clear. Follow a single cassette so inspection
 // remains possible both at growing height and at working height.
 const k=-Math.min(.66,Math.hypot(x,z)*.75)/Math.hypot(x,z);
 return {eye:point(x*k,1.51,z*k),target:point(x,bottom+.32+fraction*(service-bottom),z),fov:69};
}

// The same identifiers drive the camera strip, projected tags and poses.
// Eye positions use the route to a station, never its occupied footprint.
export function programmeViews(plan,t=(ru)=>ru){
 const views={},titles={},tags=[];
 const add=(id,name,eye,target,fov,point)=>{
  views[id]={eye,target,fov};titles[id]=name;
  if(point)tags.push([id,name,[point[0],point[0],point[2],point[2]],point[1]]);
 };
 const c=plan.best;
 if(c.activity){
  const [x,z]=plan.entry,r=Math.max(...plan.shell.floor.map(([u,v])=>Math.hypot(u,v)));
  const main=c.items.find(q=>q.kind==='station');
  const studio=c.items.some(q=>q.role==='console');
  const library=c.items.some(q=>q.role==='atlas');
  const hall=plan.settings.purpose==='yoga'&&plan.settings.places>4;
  add('entry',t('Вход','Entry'),[x,1.52,z],[0,c.gantry?1.99:hall?1.82:studio||library?1.33:1.07,0],hall?84:studio?87:library?71:80,[x,.07,z]);
  if(studio||library)views.entry.aspect=1.5;
  if(main?.pool){
   const [u,v]=main.approach,[a,b]=main.pool.center;
   if(main.pool.sunken){
    add('centre',t('У воды','Waterside'),[u,.865,v],[a,.58,b-.92],81);
    // This is a fixed camera, not an extension of the walking surface.
    const {innerRadius:r,waterY}=main.pool;
    const [dx,dz]=c.sauna?.outward??[0,-1];
    const [tx,tz]=c.sauna?.door??[a,b-r*.58];
    views.waterLevel={eye:[a-dx*r*.49,waterY+.22,b-dz*r*.49],
     target:[tx,c.sauna?1.13:.74,tz],fov:64};
   }
   else add('centre',t('У ступеней','Steps'),[u,1.57,v],[a,.96,b],80);
  }else add('centre',t('В центре','Centre'),[0,1.49,0],main?[main.x,.92,main.z]:[x,1.12,z],86);
  if(plan.canopy)add('outside',t('Снаружи','Outside'),[-.43*r,Math.max(1.7,r*.67),2.52*r],[0,plan.canopy.peak*.42,0],54);
 }
 function subjects(room,annex=false){
  const map=([x,h,z])=>{
   const [u,v]=annex?plan.annexTransform.toMain([x,z]):[x,z];
   return [u,h,v];
  };
  if(annex&&room.best?.activity){
   const [x,z]=room.entry;
   add('annex',t('Второй купол','Second dome'),map([x,1.5,z]),map([0,1.02,0]),84,map([0,1.15,0]));
  }
  if(room.best?.gantry){
   const {eye,target,fov}=bridgePose(plan,annex);
   add(annex?'annex-bridges':'bridges',t('Мосты','Bridges'),eye,target,fov,map([0,room.best.gantry.height,0]));
  }
  for(const q of room.best?.items??[]){
   const title=activityRole(q.role,t);
   if(q.kind!=='station'&&!title)continue;
   const subject=title&&q.role!=='console'?q.role:q.purpose;
   const id=(annex?'annex-':'use-')+subject;
   if(views[id])continue;
   if(q.pool){
    const {eye,target,fov}=q.pool.view;
    const [x,z]=q.pool.center;
    add(id,room.settings.poolMode==='plunge'?t('Купель','Plunge pool'):t(...purposes.pool),map(eye),map(target),fov,map([x,q.pool.top,z]));
    if(q.lounger&&!annex){
     const {view,recline}=loungerView(q.lounger,q.pool,room.best.paths);
     const [a,b]=q.lounger.centre;
     add('lounger',t('Лежак','Lounger'),view.eye,view.target,view.fov,[a,.49,b]);
     views.recline=recline;
    }
    const s=room.best.sauna;
    if(s){
     const close=saunaView(s),[a,b]=s.approach;
     add('sauna-entry',t('У парной','Sauna door'),map([a,1.43,b]),map([s.x,1.09,s.z]),89);
     add('sauna',t('Парная','Sauna'),map(close.eye),map(close.target),close.fov,map([s.x,1.2,s.z]));
     const g=saunaGeometry(s);
     const [u,v]=g.seats[0];
     views.bench={eye:map([u,Math.max(...g.tops)+.814,v]),target:map([s.door[0],1.21,s.door[1]]),fov:84};
    }
    continue;
   }
   if(q.purpose==='garden'){
    const {eye,target,fov}=islandPose(plan,annex);
    add(id,t(...purposes.garden),eye,target,fov,map([q.x,.8,q.z]));
    continue;
   }
   const near=!room.best.activity;
   const [u,v]=q.approach??[0,0],low=q.low||q.purpose==='tea';
   const eye=near?[u,low?1.12:1.35,v]:[u*.26,low?1.16:1.4,v*.26];
   const aim=[q.x,low?q.h*.55:q.h*.48,q.z];
   if(q.purpose==='tea'&&!near){
    const cabinet=room.best.items.find(i=>i.kind==='wall'&&i.purpose==='tea');
    if(cabinet){
     const dist=Math.hypot(cabinet.x-q.x,cabinet.z-q.z)||1;
     const nudge=Math.min(.18,.46/dist);
     aim[0]+=(cabinet.x-q.x)*nudge;aim[2]+=(cabinet.z-q.z)*nudge;
    }
   }
   if(q.role==='atlas'||q.role==='console'){
    const side=q.role==='atlas'?(room.best.publicWC?.x>0?-1:1):-1;
    eye[0]=room.entry[0]*.52+side*.77;eye[2]=room.entry[1]*.52;
    eye[1]=q.role==='atlas'?1.54:1.46;
    aim[1]=q.role==='atlas'?.97:1.02;
   }
   add(id,title||t(...purposes[q.purpose]),map(eye),map(aim),near?91:title?62:65,map([q.x,Math.min(1.35,q.h+.1),q.z]));
  }
  const wc=room.best?.publicWC;
  if(wc){
   const [x,z]=byPublicWC(wc,.24,.255),[u,v]=byPublicWC(wc,.035,-.145);
   add('public-wc',t('Санузел','WC'),map([x,1.51,z]),map([u,.855,v]),96,map([wc.x,wc.h,wc.z]));
  }
 }
 subjects(plan);
 if(plan.annex)subjects(plan.annex,true);
 return {views,titles,tags};
}
