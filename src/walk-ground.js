import {contains,deckGround} from './deck.js';
import {relief} from './terrain.js';
import {stairProfile} from './terrace-descent.js';

export function walkGround(stage,x,z){
 const entry=stage.entryPreview,data=entry?.userData,a=data?.approach;
 if(a){
  const [u,,v]=data.cut.local([x,0,z]),s=v-a.start;
  if(Math.abs(u-a.offset)<=a.width/2&&v>=data.seat-.2){
   if(s<=0)return 0;
   if(a.type==='stairs'){
    const {tread,rise,run}=stairProfile();
    if(s<run)return -(Math.floor(s/tread)+1)*rise;
   }
   if(a.type==='ramp'){
    const path=entry.children.find(c=>c.userData.path)?.userData.path;
    if(path&&s<path.at(-1).z){
     const t=s/path.at(-1).z*(path.length-1),i=Math.floor(t);
     return path[i].y+(path[i+1].y-path[i].y)*(t-i);
    }
   }
  }
 }
 if(stage.plans.some(p=>contains(p.rim,{x,y:z})))return 0;
 const setting=stage.clearing?.setting;
 return deckGround+(setting?.deck?.(x,z)??setting?.height?.(x,z)??relief(x,z));
}
