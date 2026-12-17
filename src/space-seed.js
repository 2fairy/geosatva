// Fixed 32-bit mixing makes the project file portable across browsers.
// Seed 0 keeps the straight HD6 study as the reference layout.
export function spaceDNA(seed){
 let state=seed>>>0;
 if(!state)return {angle:0,edge:1.35,left:.92,depth:1.68,front:.26,across:false,turn:1.2,prefer:0,focus:0,returning:true};
 function roll(){
  let n=state=(state+0x9e3779b9)>>>0;
  n=Math.imul(n^(n>>>16),0x21f0aaad);
  n=Math.imul(n^(n>>>15),0x735a2d97);
  return ((n^(n>>>15))>>>0)/4294967296;
 }
 const pick=(min,max)=>Math.floor(roll()*(max-min+1)+min);
 return {angle:pick(-52,52),edge:pick(126,149)/100,left:pick(80,132)/100,depth:pick(153,200)/100,
  front:pick(10,59)/100,across:roll()<.48,turn:[0,.7,1,1.3][pick(0,3)],prefer:roll()<.5?1:-1,focus:pick(0,2),returning:roll()<.55};
}
