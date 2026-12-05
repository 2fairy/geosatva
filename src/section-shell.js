// Retain length steps of saved compositions as an affine change in length.
export const MAX_BAYS=5;
const BASE=6, STEP=2.8;
export const bayStep=node=>node.l*STEP/BASE;
export const totalLength=node=>node.l+(node.bays?node.bays-1:0)*bayStep(node);
// Stored bays=1 is the original length.
export function lengthControl(node){
 const size=node.size||1,added=(node.bays||1)-1;
 return {added,base:node.l*size,step:bayStep(node)*size,length:totalLength(node)*size,canShorten:added>0,canExtend:added<MAX_BAYS-1};
}
export function stepLength(node,delta){
 const bays=(node.bays||1)+delta;if(![-1,1].includes(delta)||bays<1||bays>MAX_BAYS)return false;
 if(bays===1)delete node.bays;else node.bays=bays;
 return true
}
