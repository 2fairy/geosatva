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

// Overlap matching forest edges, with a smooth transition across the join.
// Both the grounded panorama and window reflections use this same image.
export function panorama(image){
 const canvas=document.createElement('canvas');
 const overlap=Math.round(image.width*.028);
 const width=canvas.width=image.width-overlap,height=canvas.height=image.height;
 const ctx=canvas.getContext('2d');
 ctx.drawImage(image,0,0);
 for(let x=0;x<overlap;x++){
  ctx.globalAlpha=.5+.5*Math.cos(Math.PI*x/(overlap-1));
  ctx.drawImage(image,width+x,0,1,height,x,0,1,height);
 }
 const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;
 texture.wrapS=T.RepeatWrapping;
 texture.anisotropy=4;
 return texture;
}

export function cladding(){
 const surface={side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1};
 const panels=[0x393e46,0x484e57].map(color=>new T.MeshStandardMaterial({...surface,color,roughness:.52,metalness:.18}));
 const glass=[0xb6c6ce,0xd4e0e4].map(color=>new T.MeshBasicMaterial({
  ...surface,color,transparent:true,opacity:.42,depthWrite:false
 }));
 return [...panels,...glass];
}
