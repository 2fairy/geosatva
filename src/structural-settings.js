// Explicit concept scenario. Loads are user-adjustable design envelopes, NOT
// site snow/wind values or code load combinations. Resistances are a C24
// reference reduction (0.6/1.3); they do not grade the user's timber.
export const structuralDefaults=Object.freeze({auto:true,dead:.5,snow:1.5,wind:.5,E:11000,G:690,E05:7400,fm:24*.6/1.3,fc:21*.6/1.3,ft:14.5*.6/1.3,fv:4*.6/1.3,density:500,limit:250});
export const structuralRanges={dead:[0,10],snow:[0,20],wind:[0,10],E:[1000,30000],G:[50,3000],E05:[500,30000],fm:[.1,100],fc:[.1,100],ft:[.1,100],fv:[.1,20],density:[100,1500],limit:[100,1000]};
export function structuralSettings(value={}){
 if(!value||typeof value!=='object')value={};
 const s={...structuralDefaults};
 for(const [k,[lo,hi]] of Object.entries(structuralRanges))if(Number.isFinite(value[k]))s[k]=Math.max(lo,Math.min(hi,value[k]));
 if(typeof value.auto==='boolean')s.auto=value.auto;
 return s;
}
