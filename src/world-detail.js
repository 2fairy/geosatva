// Initial hints are optional (Safari omits deviceMemory). A sequence of
// measured frame intervals overrides them during navigation, never idle gaps.
export class DetailBudget {
 constructor(device={}){
  const cores=device.hardwareConcurrency??8,ram=device.deviceMemory??8;
  this.level=cores<=4||ram<=4?0:cores>=10&&ram>=8?2:1;
  this.slow=0;this.fast=0;
 }
 sample(ms){
  if(ms<4||ms>250){this.slow=this.fast=0;return}
  this.slow=ms>38?this.slow+1:0;
  this.fast=ms<21?this.fast+1:0;
  if(this.slow>=6||this.fast>=45){
   this.level=Math.max(0,Math.min(2,this.level+(this.slow?-1:1)));
   this.fast=this.slow=0;
  }
 }
 get quality(){return [.35,.68,1][this.level]}
 get radius(){return [13,19,26][this.level]}
 get pixels(){return [1300000,2100000,3000000][this.level]}
}
