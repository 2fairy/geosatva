import * as T from 'three';

// A repeatable strip of sawn softwood. Bend the growth lines around knots
// in board coordinates so the grain stays aligned on sloping rails.
export function softwood(){
 const canvas=document.createElement('canvas'),w=1024,h=192;
 canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(w,h);
 let seed=1271;
 const random=()=>(seed=seed*16807%2147483647)/2147483647;
 const knots=[[203,48,8],[711,136,5],[928,78,3]];
 for(let x=0;x<w;x++){
  const phase=x*2*Math.PI/w;
  for(let y=0;y<h;y++){
   let v=y+1.8*Math.sin(phase+y*.06)+.6*Math.sin(3*phase+.1*y),stain=0;
   for(const [cx,cy,r] of knots){
    const dx=(x-cx)/(1.7*r),dy=(y-cy)/r,d=dx*dx+dy*dy;
    if(d>80)continue;
    v-=r*dy*5/(d+5);
    stain+=Math.max(0,1-d)*66+Math.exp(-Math.abs(d-1)*3)*25;
   }
   const growth=v*.81+2.6*Math.sin(v*.16)+.3*Math.sin(phase*4+v*.4);
   const shade=5*Math.sin(v*.22)+3*Math.sin(v*3.3)-18*Math.pow(.5+.5*Math.cos(growth),6)+10*(random()-.5)-stain;
   const i=(y*w+x)*4;
   pixels.data[i]=211+shade*.8;pixels.data[i+1]=172+shade;pixels.data[i+2]=129+shade;pixels.data[i+3]=255;
  }
 }
 ctx.putImageData(pixels,0,0);
 const texture=new T.CanvasTexture(canvas);
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.colorSpace=T.SRGBColorSpace;
 texture.anisotropy=4;
 return texture;
}

// A small panoramic light map for the glass only. The reflected horizon
// follows the camera as the user orbits, while the workplane stays visible.
function skyReflection(){
 const canvas=document.createElement('canvas'),w=1024,h=512;
 canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d'),sky=ctx.createLinearGradient(0,0,0,h);
 for(const [stop,color] of [[0,'#526f98'],[.23,'#98aabe'],[.29,'#ffdfb1'],[.345,'#edaa6a'],[.55,'#868273'],[1,'#4d5248']])sky.addColorStop(stop,color);
 ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
 let seed=517;
 const rand=()=>(seed=seed*16807%2147483647)/2147483647;
 for(let i=0;i<100;i++){
  const x=rand()*w,y=68+rand()*152;
  ctx.save();ctx.translate(x,y);ctx.scale(25+rand()*110,2+rand()*12);
  const cloud=ctx.createRadialGradient(0,0,0,0,0,1);
  cloud.addColorStop(0,i%3?'#fff1d96b':'#68564785');cloud.addColorStop(1,'#ffffff00');
  ctx.fillStyle=cloud;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 for(let j=0;j<3;j++){
  ctx.fillStyle=['#6b7063','#404b41','#2b352f'][j];
  ctx.beginPath();ctx.moveTo(0,h);
  for(let x=0;x<=w;x++){
   const a=x/w*Math.PI*2;
   ctx.lineTo(x,181+j*20+8*Math.sin(6*a+j)+6*Math.cos(13*a-j)-rand()*7);
  }
  ctx.lineTo(w,h);ctx.fill();
 }
 // Irregular treetops interrupt the bright band near the horizon.
 for(let i=0;i<270;i++){
  const x=rand()*w,y=218+10*Math.sin(x*.08),height=11+Math.pow(rand(),3)*40;
  ctx.fillStyle=i%3?'#252e2a':'#303930';
  ctx.beginPath();ctx.moveTo(x,y-height);
  for(let j=1;j<=12;j++){
   const dy=height*j/12;
   ctx.lineTo(x+dy*(.08+.15*rand()),y-height+dy);
   ctx.lineTo(x+dy*.06,y-height+dy*.94);
  }
  for(let j=12;j>=1;j--){
   const dy=height*j/12;
   ctx.lineTo(x-dy*(.08+.15*rand()),y-height+dy);
   ctx.lineTo(x-dy*.06,y-height+dy*.94);
  }
  ctx.fill();
 }
 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;
 map.mapping=T.EquirectangularReflectionMapping;
 return map;
}

export function cladding(){
 const envMap=skyReflection();
 const surface={side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1};
 const panels=[0x393e46,0x484e57].map(color=>new T.MeshStandardMaterial({...surface,color,roughness:.52,metalness:.18}));
 const glass=[0xb6b8bb,0xcac6c1].map(color=>new T.MeshBasicMaterial({
  ...surface,color,envMap
 }));
 return [...panels,...glass];
}
