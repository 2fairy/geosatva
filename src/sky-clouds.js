// Project a deterministic cloud layer onto the hemisphere. Sampling in
// horizontal coordinates joins the two sides of the panorama seamlessly.
export function cloudLayer(ctx,evening){
 const {width:w,height:h}=ctx.canvas,top=h/2;
 const image=ctx.getImageData(0,0,w,top);
 const lattice=new Float32Array(65536);
 let seed=823;
 for(let i=0;i<lattice.length;i++)lattice[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
 const fade=t=>t*t*(3-2*t);
 function noise(x,z){
  const u=Math.floor(x),v=Math.floor(z),a=fade(x-u),b=fade(z-v);
  const x0=u&255,x1=(u+1)&255,z0=(v&255)*256,z1=((v+1)&255)*256;
  return (lattice[z0+x0]*(1-a)+lattice[z0+x1]*a)*(1-b)+(lattice[z1+x0]*(1-a)+lattice[z1+x1]*a)*b;
 }
 const tint=evening?[255,192,156]:[248,246,236];
 for(let y=0;y<top;y++){
  const elevation=(top-y)*Math.PI/h,r=1.55/Math.tan(elevation+.025);
  const amount=.84*Math.min(1,elevation*9);
  for(let x=0;x<w;x++){
   const angle=x*Math.PI*2/w;
   let u=r*Math.cos(angle),v=r*Math.sin(angle)*.76,n=0;
   for(let f=.54;f>.012;f*=.53){n+=noise(u,v)*f;u=u*2.08+7;v=v*2.08+5}
   const blend=amount*fade(Math.max(0,Math.min(1,(n-.49)*3.7)));
   for(let c=0;c<3;c++){
    const i=4*(y*w+x)+c;
    image.data[i]+=(tint[c]-image.data[i])*blend;
   }
  }
 }
 ctx.putImageData(image,0,0);
}
