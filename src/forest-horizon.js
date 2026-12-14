import {generate,rng} from './poslesvet.js';

// Bake the same branch silhouettes as the walkable wood into the sky texture.
// Each row has its own atmospheric tint. The closest matches the terrain fog.
const tile=160,variants=8;
function crownAtlas(colors){
 const atlas=document.createElement('canvas');
 atlas.width=variants*tile;atlas.height=colors.length*tile;
 const ctx=atlas.getContext('2d');
 for(let i=0;i<variants;i++){
  const pine=i%2===0;
  const {branches}=generate(127+i*193,pine?'pine':'birch');
  const limbs=branches.filter(b=>b.depth<=4);
  let top=0,extent=0;
  for(const b of limbs)for(const p of b.points){
   top=Math.max(top,p.y);extent=Math.max(extent,Math.abs(p.x));
  }
  const scale=(tile-26)/Math.max(top,2*extent);
  for(const [k,color] of colors.entries()){
   const random=rng(593+i),x=(i+.5)*tile,y=(k+1)*tile-3;
   ctx.strokeStyle=ctx.fillStyle=color;
   for(const b of limbs){
    if(b.depth<3){
     ctx.lineWidth=Math.max(.65,b.radius*scale*.72);
     ctx.beginPath();
     for(const p of b.points)ctx.lineTo(x+p.x*scale,y-p.y*scale);
     ctx.stroke();
     continue;
    }
    // Project the whole spray instead of stamping a single round blob on
    // the tip. Sparse edges break the silhouette against the sky, while
    // the undersides of adjacent layers have a common atmospheric tint.
    const r=(pine?.34:.32)*scale;
    for(const n of [2,5,6]){
     const p=b.points[n];
     const light=.36+.34*p.y/top+.2*p.x/extent+.18*p.z/top;
     const lit=light+random()*.23>(pine?.93:.83);
     ctx.fillStyle=lit&&k>0?colors[k-1]:color;
     ctx.globalAlpha=lit?.52:.87;
     ctx.beginPath();
     for(let j=0;j<4;j++){
      const angle=2.39996*j+random()*.8;
      const a=x+p.x*scale+Math.cos(angle)*r*.7;
      const c=y-p.y*scale+Math.sin(angle)*r*(pine?.29:.68);
      const width=r*(pine?.93:.57)*(.58+random()*.69);
      ctx.moveTo(a,c);
      ctx.ellipse(a,c,width,width*(pine?.23:.67),pine?random()*.64-.32:angle,0,Math.PI*2);
     }
     ctx.fill();
    }
    ctx.globalAlpha=1;
   }
  }
 }
 return atlas;
}

export function horizon(source,key){
 const canvas=document.createElement('canvas');
 canvas.width=4096;canvas.height=2048;
 const ctx=canvas.getContext('2d'),w=canvas.width,tau=Math.PI*2;
 ctx.drawImage(source,0,0,w,w/2);
 const colors=key==='night'?['#1b3149','#15283b','#102335']:key==='evening'?['#ac8980','#826f69','#555955']:['#93aca6','#64847a','#354f48'];
 const atlas=crownAtlas(colors),random=rng(24673);
 colors.forEach((color,k)=>{
  ctx.fillStyle=color;
  // The ridge closes the lower hemisphere below the canopy. At eye
  // level, overlapping trunks and glades stay visible above the ridge.
  const base=x=>1030+k*37+25*Math.sin(4*x*tau/w+k)+12*Math.sin(11*x*tau/w+2*k)+4*Math.sin(29*x*tau/w+k);
  ctx.beginPath();ctx.moveTo(0,2048);
  for(let x=0;x<=w;x+=4)ctx.lineTo(x,base(x));
  ctx.lineTo(w,2048);ctx.fill();
  // At high orbit angles we see past the ridge into the lower half of
  // the panorama. Fill the transition with overlapping, softer treetops
  // from the same atlas. Baking them here adds no runtime geometry.
  const row=(depth,opacity,step)=>{
   ctx.globalAlpha=opacity;
   for(let x=0;x<w;x+=step+random()*14){
    const i=Math.floor(random()*variants),h=(44+random()*58)*(1+k*.33);
    const width=h*(.74+random()*.36),left=x-width/2;
    const top=base(x)-h*.91+depth*(.83+.17*Math.sin(13*x*tau/w+depth));
    const stamp=u=>ctx.drawImage(atlas,i*tile,k*tile,tile,tile,u,top,width,h);
    stamp(left);
    if(left<0)stamp(left+w);
    if(left+width>w)stamp(left-w);
   }
  };
  row(0,1,6);
  if(k===2){
   row(76,.62,8);row(139,.46,10);row(203,.28,12);row(265,.13,14);
   ctx.globalAlpha=1;
  }
 });
 return canvas;
}
