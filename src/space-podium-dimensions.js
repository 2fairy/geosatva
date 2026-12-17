// All vertical datums refer to the room floor. The seated person's feet,
// the folding stools and the deployed table legs rest on the same deck.
export const BASE=Object.freeze({count:3,inset:.007,gap:.003,z:-.09,depth:.884,top:.158,skin:.018,bottom:.006});
export const CELL=Object.freeze({height:.094,board:.012,pad:.036,seat:.374,folded:.016});
const leaf=.432,top=BASE.top+CELL.seat+.270,axisY=top-.012;
export const TABLE=Object.freeze({width:.75,leaf,gap:.003,axisY,axisZ:-.552,top,mountTop:axisY+leaf+.029,
 legX:.343,legZ:leaf-.029,drop:.034,folded:.378,legDepth:.016});
