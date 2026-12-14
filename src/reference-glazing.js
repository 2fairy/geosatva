// Initial glazing for the two reference systems. Saved user selections take precedence.
export function referenceGlazing(model){
 const system=model.system;
 if(system!=='tria'&&system!=='zome')return null;
 const part=model.parts?.find(p=>p.dir!=='top')??model.parts?.[0];
 if(!part)return null;
 const faces=model.faces.filter(f=>f.id===part.id&&f.p?.length>=3&&!f.trimmed);
 const centre=f=>f.p.reduce((sum,p)=>sum.map((v,i)=>v+p[i]/f.p.length),[0,0,0]);
 const local=f=>{const [x,y,z]=centre(f);return {f,x:x-part.x,y:y-part.y,z:z-part.z}};
 if(system==='tria'){
  // The reference labels the glazed elevation as the rear view; the
  // configurator's entrance occupies the opposite (+Z) side.
  const chosen=faces.filter(f=>f.kind==='triangle'&&f.n?.[2]<-.64).map(local)
   .filter(({x,y})=>Math.abs(x)<part.w*.31&&y>part.h*.13&&y<part.h*.67)
   .sort((a,b)=>Math.hypot(a.x/(part.w*.23),(a.y-part.h*.36)/(part.h*.27))-
    Math.hypot(b.x/(part.w*.23),(b.y-part.h*.36)/(part.h*.27)));
  return new Set(chosen.slice(0,10).map(({f})=>f.faceKey));
 }
 // One upper rhombus is the small ZOME window cassette, clear of the door.
 const chosen=faces.filter(f=>f.kind==='diamond'&&f.n?.[2]>.4).map(local)
  .filter(({y})=>y>part.h*.67&&y<part.h*.87)
  .sort((a,b)=>Math.abs(a.x+part.w*.08)+2*Math.abs(a.y-part.h*.7)-
   Math.abs(b.x+part.w*.08)-2*Math.abs(b.y-part.h*.7))[0];
 return new Set(chosen?[chosen.f.faceKey]:[]);
}
