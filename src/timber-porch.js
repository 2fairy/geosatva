// Wide terrace treads. Slats, shadow recesses and the supports stay in
// the same assembly and share the nominal floor elevation of the portal.
export function porch(b,x,z,floor,span=1.94){
 const going=.15,depth=going*6;
 for(let tier=0;tier<2;tier++){
  const y=floor*(1-tier/2),n=tier?2:6,w=span+.36*tier;
  const a=z+depth*tier;
  for(let i=0;i<n;i++){
   const t=a+going*(i+.5);
   b.beam([x-w/2,y-.022,t],[x+w/2,y-.022,t],going-.004,.044,'deck','Доска крыльца');
  }
  for(const s of [-1,0,1]){
   const u=x+s*(w/2-.16);
   b.beam([u,y-.079,a+.02],[u,y-.079,a+n*going-.045],.09,.07,'base','Лага крыльца');
   for(const v of n>2?[a+.09,a+n*going-.11]:[a+n*going/2]){
    b.beam([u,0,v],[u,y-.114,v],.086,.092,'steel','Опора крыльца');
   }
  }
  const front=a+n*going-.039;
  b.beam([x-w/2+.065,y-.09,front],[x+w/2-.065,y-.09,front],.012,.092,'dark','Теневой подступенок');
 }
}
