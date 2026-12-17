import * as T from 'three';

// Deterministic, local surface maps. Grain follows each existing board's UVs;
// no painted board seams, fake geometry or additional model dimensions.
export function timberSurface(){
 const w=2048,h=256,color=new Uint8Array(w*h*4),height=new Float32Array(w*h),rough=new Uint8Array(w*h*4);
 const tau=Math.PI*2;let seed=9182;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const knots=[[.19,.31,.025],[.68,.78,.018],[.87,.13,.012]];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/w,v=y/h;let warp=0,stain=0;
  for(const [kx,ky,r] of knots){
   const dx=Math.sin(Math.PI*(u-kx))/Math.PI/(r*2),dy=(v-ky)/r,d=dx*dx+dy*dy;
   warp+=dy*r*2.7*Math.exp(-d*.12);
   stain+=.26*Math.exp(-d*1.8)+.06*Math.exp(-Math.abs(d-2)*1.5);
  }
  const fibre=v+warp+.011*Math.sin(u*tau+v*9)+.004*Math.sin(u*tau*3+v*19);
  const bands=Math.pow(.5+.5*Math.sin(fibre*139+3*Math.sin(fibre*21)+.45*Math.sin(fibre*53)),12);
  const fine=Math.sin(fibre*1337+2*Math.sin(u*tau*5));
  const pore=random(),tone=.045*Math.sin(fibre*31)-.095*bands+.009*fine+(pore-.5)*.025-stain;
  const i=y*w+x,j=i*4;
  color[j]=Math.max(0,177+tone*180);color[j+1]=Math.max(0,141+tone*165);color[j+2]=Math.max(0,103+tone*145);color[j+3]=255;
  height[i]=.00009*fine-.00016*bands-.00011*stain+(pore-.5)*.00008;
  rough[j]=rough[j+1]=rough[j+2]=Math.min(255,172+bands*32+pore*18+stain*40);rough[j+3]=255;
 }
 const normal=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const dx=(height[y*w+(x+1)%w]-height[y*w+(x+w-1)%w])/(2/(.7*w));
  const dy=(height[((y+1)%h)*w+x]-height[((y+h-1)%h)*w+x])/(2/(4*h));
  const n=new T.Vector3(-dx,-dy,1).normalize(),i=(y*w+x)*4;
  normal[i]=(n.x*.5+.5)*255;normal[i+1]=(n.y*.5+.5)*255;normal[i+2]=(n.z*.5+.5)*255;normal[i+3]=255;
 }
 return [make(color,w,h,true),make(normal,w,h),make(rough,w,h)];
}

// HDR lighting derived from the existing surroundings, with a bright sky and
// sun in the actual light direction. Used only by house materials, not trees.
export function houseEnvironment(source,sunDirection){
 const w=512,h=256,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');ctx.drawImage(source.image,0,0,w,h);
 const pixels=ctx.getImageData(0,0,w,h).data,data=new Float32Array(w*h*4),color=new T.Color(),direction=new T.Vector3();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,sourceIndex=((h-1-y)*w+x)*4,theta=(x/w-.5)*Math.PI*2,phi=(1-y/h)*Math.PI;
  direction.set(Math.cos(theta)*Math.sin(phi),Math.cos(phi),Math.sin(theta)*Math.sin(phi));
  color.setRGB(pixels[sourceIndex]/255,pixels[sourceIndex+1]/255,pixels[sourceIndex+2]/255,T.SRGBColorSpace);
  const sky=T.MathUtils.smoothstep(direction.y,.03,.5),sun=Math.pow(Math.max(0,direction.dot(sunDirection)),700)*18;
  data[i]=color.r*(1-sky)*.85+sky*(1.15+.45*direction.y)+sun;
  data[i+1]=color.g*(1-sky)*.85+sky*(1.32+.54*direction.y)+sun*.86;
  data[i+2]=color.b*(1-sky)*.85+sky*(1.65+.65*direction.y)+sun*.68;
  data[i+3]=1;
 }
 const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);map.mapping=T.EquirectangularReflectionMapping;map.needsUpdate=true;return map;
}
function make(data,w,h,color=false){
 const t=new T.DataTexture(data,w,h);t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;
 t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
}

// Sliced birch veneer. Tileable fibres without the beam texture's knot
// pattern, which otherwise repeats at every panel's local UV origin.
export function veneer(){
 const w=512,h=512,data=new Uint8Array(w*h*4);
 const tau=Math.PI*2;
 let seed=812;
 const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
 const fibers=Float32Array.from({length:h},noise);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=tau*x/w,v=tau*y/h;
  const grain=v+.035*Math.sin(u+2*Math.sin(v))+.014*Math.sin(3*u+v);
  const a=grain*h/tau,i=Math.floor(a),t=a-i;
  const fiber=fibers[i&511]*(1-t)+fibers[(i+1)&511]*t;
  const tone=2.7*Math.sin(grain*5+Math.sin(3*v))+2*Math.sin(grain*17+2*Math.sin(grain*7))
   +fiber*14+noise()*5-8*(.5+.5*Math.cos(grain*38+3*Math.sin(2*u+v)))**9;
  data.set([213+tone,184+tone,147+tone,255],4*(y*w+x));
 }
 const map=make(data,w,h,true);map.anisotropy=4;return map;
}
