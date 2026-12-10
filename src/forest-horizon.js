// Wrap each stand across the panorama seam. No extra scene objects or draw calls.
export function horizon(source,key){
 const canvas=document.createElement('canvas');
 canvas.width=4096;canvas.height=2048;
 const ctx=canvas.getContext('2d'),w=canvas.width,tau=Math.PI*2;
 ctx.drawImage(source,0,0,w,w/2);
 const colors=key==='night'?['#1b3149','#15283b','#102335']:key==='evening'?['#ac8980','#826f69','#555955']:['#a9bcb7','#829d95','#566f68'];
 let seed=24673;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 colors.forEach((color,k)=>{
  ctx.fillStyle=color;
  const base=x=>1005+k*34+32*Math.sin(4*x*tau/w+k)+15*Math.sin(11*x*tau/w+2*k);
  ctx.beginPath();ctx.moveTo(0,2048);
  for(let x=0;x<=w;x+=4)ctx.lineTo(x,base(x));
  ctx.lineTo(w,2048);ctx.fill();
  for(let x=0;x<w;x+=2+random()*5){
   const y=base(x),h=(15+random()*47)*(1+k*.27),r=h*(.12+random()*.14);
   for(const offset of [-w,0,w]){
    const a=x+offset;if(a+r<0||a-r>w)continue;
    ctx.beginPath();ctx.moveTo(a,y-h);
    for(let i=1;i<=5;i++){ctx.lineTo(a+i*r/5,y-h+i*h/5);ctx.lineTo(a+i*r/9,y-h+i*h/5)}
    ctx.lineTo(a,y+6);ctx.lineTo(a-r,y);ctx.closePath();ctx.fill();
   }
  }
 });
 return canvas;
}
