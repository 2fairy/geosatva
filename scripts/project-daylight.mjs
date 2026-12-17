import {basis,catalogue} from '../src/sheets.js';
import {faceArea} from '../src/space-daylight.js';
import {windowSection} from '../src/window-section.js';
import {zomeSkin} from '../src/zome-skin.js';

// The facade gasket terminates at the front polygon. Its mitres, including
// the reduced inset on narrow panes, belong to windowSection, not the bill.
function measure(surface){
 const points=windowSection(surface).front.map(p=>p.toArray());
 const q=points.map(basis(surface.n));
 const xs=q.map(p=>p[0]),ys=q.map(p=>p[1]);
 const left=Math.min(...xs),top=Math.max(...ys);
 const widthCm=100*(Math.max(...xs)-left),heightCm=100*(top-Math.min(...ys));
 const area=faceArea(points);
 if(!(area>0&&widthCm>0&&heightCm>0))throw Error('Degenerate window '+surface.faceKey);
 // Front view, x right and y down. This is the polygon of the first pane
 // in a size group. A mirrored installation can share the same dimensions.
 const outlineCm=q.map(([x,y])=>[100*(x-left),100*(top-y)]);
 return {widthCm,heightCm,area,outlineCm};
}

// The drawing catalogue groups congruent parts regardless of rotation.
// Compare installed spans within 1 µm and areas within 1 mm². Never use
// rounded display values to combine module marks or sum the actual panes.
const sameSize=(a,b)=>Math.abs(a.widthCm-b.widthCm)<1e-4&&
 Math.abs(a.heightCm-b.heightCm)<1e-4&&Math.abs(a.area-b.area)<1e-6;

// Input: projectSource(item), projectDetails(source). Areas are m² of one
// visible face per pane, excluding the entrance, frame and seals. Spans are
// the bounding dimensions in the plane of the glass, not a cut specification.
export function projectDaylight({model,plan},{snapshot}){
 const result={count:0,area:0,groups:[]};
 if(plan?.canopy||!snapshot.glassCells?.size)return result;
 const excluded=new Set(snapshot.opening?.excludedCells);
 // Match ExteriorStage.buildPanels, including the offset ZOME weather seat.
 // Use the cut model for the same Мnn codes as the facade map and frame PDF.
 const {panels}=zomeSkin(model,excluded);
 const surfaces=new Map();
 for(const f of model.faces){
  if(f.bottom||!snapshot.glassCells.has(f.faceKey)||excluded.has(f.faceKey))continue;
  if(surfaces.has(f.faceKey))throw Error('Split window surface '+f.faceKey);
  surfaces.set(f.faceKey,panels.get(f.faceKey)??f);
 }
 for(const {label,sample,items} of catalogue(snapshot).groups){
  if(!sample.glass)continue;
  const sizes=[];
  for(const {faceKey,kind} of items){
   if(excluded.has(faceKey))continue;
   const surface=surfaces.get(faceKey);
   if(!surface)throw Error('Missing window surface '+faceKey);
   const pane=measure(surface);
   let group=sizes.find(g=>sameSize(g,pane));
   if(!group){
    group={id:label+'-'+(sizes.length+1),label,kind,...pane,count:0,totalArea:0,faceKeys:[]};
    sizes.push(group);
    result.groups.push(group);
   }
   group.faceKeys.push(faceKey);
   group.count++;
   group.totalArea+=pane.area;
   result.count++;
   result.area+=pane.area;
  }
 }
 return result;
}
