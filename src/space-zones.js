import {clip} from './room-envelope.js';
import {profiles,area,cutBox} from './space-contours.js';

// These are editable-study datums in metres, not regulatory minima.
export const counterTop=.90,seatHead=1.55,standingHead=2;
export const soffit=2.1,deckTop=2.28,mattress=.2,landingMin=1.2;
export const mirror=(s,[l,r,a,b])=>s===1?[l,r,a,b]:[-r,-l,a,b];
export const mid=([l,r,a,b])=>[(l+r)/2,(a+b)/2];
export const overlaps=([l,r,a,b],[L,R,A,B])=>l<R-1e-6&&r>L+1e-6&&a<B-1e-6&&b>A+1e-6;
const far=50;
export function glazingBands(shell,glass){
 // Glazing can intersect an otherwise valid floor slab. Keep the deck
 // clear of the entire band of glass, including its splayed returns.
 const windows=[];
 for(const {p,key} of shell.triangles){
  if(!glass.has(key))continue;
  const edge=clip(clip(p,1,soffit-.06,1),1,deckTop+.06,-1);
  if(!edge.length)continue;
  const x=edge.map(p=>p[0]),z=edge.map(p=>p[2]);
  windows.push([Math.min(...x)-.06,Math.max(...x)+.06,Math.min(...z)-.06,Math.max(...z)+.06]);
 }
 return windows;
}
export function spaceBands(shell,glass){
 const profile=profiles(shell),{clear}=profile;
 const windows=glazingBands(shell,glass);
 return {profile,windows,counter:clear(0,counterTop),seated:clear(0,seatHead),
  standing:clear(0,standingHead),wet:clear(0,soffit),slab:clear(soffit,deckTop),
  upperSeat:clear(soffit,deckTop+landingMin),upperStand:clear(soffit,deckTop+standingHead)};
}

// The front edge and return share the HD6 wet wall and ladder datum.
// Extend sideways and rearwards up to the facets, stopping at windows.
export function upperZone(bands,shell,sign,z,bed,stair,{edge,front,depth,compact=false}){
 const {ceiling}=shell;
 const deck=compact?mirror(sign,[mirror(sign,bed)[0]-.016,edge,Math.min(bed[2]-.016,z-.6),z+front]):
  mirror(sign,[Math.min(-1.1,mirror(sign,bed)[0]-.06),edge,z-Math.max(depth,2.08),z+front]);
 const landing=mirror(sign,[edge-.66,edge,z-.6,z+.06]);
 const landingHead=ceiling(landing)-deckTop;
 if(landingHead<landingMin||ceiling(deck)<deckTop||ceiling(stair)<deckTop+landingMin)return;
 let bounds=mirror(sign,[-far,edge,-far,z+front]);
 for(const window of bands.windows){
  if(!overlaps(bounds,window))continue;
  const [l,r,a,b]=bounds;
  const choices=[[l,window[0],a,b],[window[1],r,a,b],[l,r,window[3],b]]
   .filter(([u,v,f])=>u<=deck[0]&&v>=deck[1]&&f<=deck[2]);
  if(!choices.length)return;
  const value=box=>area(cutBox(bands.upperSeat,box));
  bounds=choices.sort((a,b)=>value(b)-value(a))[0];
 }
 const deckShape=cutBox(bands.slab,bounds),usable=cutBox(bands.upperSeat,bounds);
 const high=cutBox(bands.upperStand,bounds);
 // The sleeping footprint is counted once, even where above-mattress
 // clearance is enough to sit. Exclude it from clear standing floor.
 const bedArea=(bed[1]-bed[0])*(bed[3]-bed[2]);
 const upperArea=area(usable)-area(cutBox(usable,bed))+bedArea;
 const highArea=area(high)-area(cutBox(high,bed));
 const level=landingHead>=standingHead&&ceiling(stair)>=deckTop+standingHead&&highArea>=1?'standing':'loft';
 return {deck,deckBox:bounds,deckShape,usable,upperArea,high,highArea,landing,landingHead,level};
}

export function fittedZones(c,bands,obstacles){
 const {lounge,dressing,sign:s,kitchen,wing,bath,bed,upper,z}=c;
 // The clear rectangle is retained as a guaranteed minimum. Only extend
 // into the same unoccupied bay, never past another zone or a walkway.
 const outside=(side,box,depth)=>{
  const [l,r,a,b]=mirror(side,box);
  let stop=depth+r;
  for(const other of obstacles){
   const [u,,m,n]=mirror(side,other);
   if(u>=r-1e-6&&a<n-1e-6&&b>m+1e-6)stop=Math.min(stop,u);
  }
  return mirror(side,[l,stop,a,b]);
 };
 const livingSide=c.livingSide;
 const loungeBox=outside(livingSide,lounge,far);
 if(c.frontSeat)loungeBox[3]=far;
 const loungeShape=cutBox(bands.seated,loungeBox);
 const hallSide=c.hallSide;
 const [,edge,a,b]=mirror(hallSide,dressing);
 const [,stop]=mirror(hallSide,outside(hallSide,dressing,.65));
 const storageBox=c.wardrobe?.box??mirror(hallSide,[edge,stop,a,b]);
 // Only the pocket immediately accessible from the dressing area qualifies.
 const shelf=cutBox(bands.counter,storageBox);
 const cabinets=c.wardrobe?.footprint??c.wardrobe?.sections?.map(q=>q.box);
 const storage=c.wardrobe?.shape??(cabinets?[
  ...cabinets.flatMap(box=>[[box[0],box[2]],[box[0],box[3]]]),
  ...[...cabinets].reverse().flatMap(box=>[[box[1],box[3]],[box[1],box[2]]])
 ]:area(shelf)>=.12?shelf:[]);
 const kitchenBox=c.returning||c.tech?kitchen:mirror(s,[-far,c.jamb,z,z+.6]);
 const kitchenShape=cutBox(bands.counter,kitchenBox);
 const wingBox=c.returning?wing:wing&&mirror(s,[-far,mirror(s,wing)[1],wing[2],wing[3]]);
 const wingShape=wing?cutBox(bands.counter,wingBox):[];
 // Preserve the passage behind a peninsula. Only extend a rear wall
 // into an unusably shallow strip below the slope.
 const bathBox=[bath[0],bath[1],c.studio?-far:bath[2]-(c.returning?0:.5),z];
 const bathShape=cutBox(bands.wet,bathBox);
 const sleepBox=upper?null:outside(s,bed,.7);
 const sleepShape=upper?[]:cutBox(bands.profile.clear(0,1.15),sleepBox);
 const [inner,outer,back,front]=mirror(livingSide,loungeBox);
 const seatBox=c.frontSeat?[lounge[0],lounge[1],lounge[3]-.56,far]:
  mirror(livingSide,[Math.max(inner+.52,mirror(livingSide,lounge)[1]-.56),outer,back,front]);
 // Keep knee and side access clear. The table is optional in small bays.
 const seatLine=c.frontSeat?seatBox[2]:mirror(livingSide,seatBox)[0];
 const depth=Math.min(.56,seatLine-(c.frontSeat?back:inner)-.42);
 const length=Math.min(.92,(c.frontSeat?lounge[1]-lounge[0]:front-back)-.54);
 const middle=mid(lounge)[0];
 const coffeeBox=depth>=.35&&length>=.45?(c.frontSeat?
  [middle-length/2,middle+length/2,seatLine-.39-depth,seatLine-.39]:
  mirror(livingSide,[seatLine-.39-depth,seatLine-.39,back+.025,back+.025+length])):null;
 const occupied=[bathBox,kitchenBox,wingBox,c.stair??sleepBox,seatBox,coffeeBox,...(cabinets??[storage.length?storageBox:null])].filter(Boolean);
 const lost=occupied.reduce((sum,box)=>sum+area(cutBox(bands.standing,box)),0);
 return {seatBox,coffeeBox,occupied,loungeBox,loungeShape,kitchenBox,kitchenShape,wingBox,wingShape,bathBox,bathShape,sleepBox,sleepShape,storageBox,storage,
  openArea:area(bands.standing)-lost,comfort:area(loungeShape)};
}
