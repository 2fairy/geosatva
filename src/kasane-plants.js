import * as T from './three-runtime.js';

// Parametric adaptations of Travinki woodland sprays, G04/G07/S04/S05 and installed fibres.
// Distances in metres. Only two baked, indexed meshes including luminous ends.
export const flora=[
 ['fern','Папоротник','Dryopteris',1],['sedge','Осока','Carex',1],
 ['reed','Камыш','Schoenoplectus',2],['berry','Ягодный куст','Vaccinium',1],
 ['bloom','Цветущий куст','Rosa',0],['fibre','Травинки','Оптоволокно',1]
].map(([id,name,latin,season])=>({id,name,latin,season}));
export const isPlant=id=>flora.find(s=>s.id===id);
const V=T.Vector3,up=new V(0,1,0),tau=Math.PI*2,{sin,cos,pow}=Math;
const color=(hex,k=1)=>new T.Color(hex).multiplyScalar(k);
function batch(){
 const xyz=[],rgb=[],idx=[];
 function vertex(v,c){xyz.push(v.x,v.y,v.z);rgb.push(c.r,c.g,c.b);return xyz.length/3-1}
 function quad(a,b,c,d){idx.push(a,b,d,b,c,d)}
 function finish(parent,name,lit=false){
  if(!idx.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);g.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.8,vertexColors:true});
  if(lit){mat.emissive.set('#8effec');mat.emissiveIntensity=2.3}
  mat.name=name;
  const mesh=new T.Mesh(g,mat);mesh.name=name;mesh.castShadow=mesh.receiveShadow=!lit;parent.add(mesh)
 }
 return {vertex,quad,finish}
}
function tube(b,path,radius,tint,steps,sides){
 let normal=new V(1,0,0),prev;
 for(let j=0;j<=steps;j++){
  const t=j/steps,p=path(t),dir=path(Math.min(1,t+.001)).sub(path(Math.max(0,t-.001))).normalize();
  const side=dir.clone().cross(normal).normalize();normal=side.clone().cross(dir).normalize();
  const ring=[],c=tint.clone().multiplyScalar(.48+.65*t);
  for(let k=0;k<sides;k++){
   const a=tau*k/sides,r=radius(t);
   ring.push(b.vertex(p.clone().addScaledVector(normal,r*cos(a)).addScaledVector(side,r*sin(a)),c))
  }
  if(j)for(let k=0;k<sides;k++){const h=(k+1)%sides;b.quad(prev[k],prev[h],ring[h],ring[k])}
  prev=ring
 }
}
function blade(b,curve,side,width,tint,n,fold,grass=false){
 let prev;
 for(let j=0;j<=n;j++){
  const t=j/n,p=curve(t),w=width*(grass?(.99-.98*pow(t,1.8)):(.015+pow(sin(Math.PI*t),.72)*(1.2-.42*t)));
  const c=tint.clone().multiplyScalar(.44+.78*t),row=[];
  for(const s of fold?[-1,0,1]:[-1,1]){
   const pt=p.clone().addScaledVector(side,s*w);pt.y+=w*(s===0?.31:.09*s*sin(t*5));
   row.push(b.vertex(pt,c.clone().multiplyScalar(s===0?1.31:s>0?.96:.86)));
  }
  if(j)for(let k=1;k<row.length;k++)b.quad(prev[k-1],prev[k],row[k],row[k-1]);prev=row
 }
}
function bulb(b,p,w,h,c,n){
 tube(b,t=>p.clone().addScaledVector(up,h*(2*t-1)),t=>w*Math.sqrt(Math.max(.0001,4*t*(1-t))),c,Math.max(3,n-1),n)
}
export function plant(o,parent){
 const {species:id,seed,season}=o,age=o.age/100,q=o.detail/100,fold=q>.37;
 const fern=id==='fern',reed=id==='reed',grass=id==='sedge'||reed,fibre=id==='fibre',rose=id==='bloom';
 const count=Math.round(({fern:14,sedge:17,reed:26,berry:14,bloom:16,fibre:80})[id]*o.density/100);
 const b=batch(),tips=batch(),extent=o.reach/100;
 const leaf=['#84ac49','#477439','#bb7639','#9c885e'][season],sides=3+Math.floor(5*q),steps=3+Math.round(q*10);
 const focus=new V();let front=-Infinity;
 for(let i=0;i<count;i++){
  // Streams belong to individual shoots, independent of tessellation and neighbours.
  let state=(seed^Math.imul(i+1,0x85ebca6b))>>>0;
  const r=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const a=tau*(i*.618034+.117*r()),dir=new V(cos(a),0,sin(a)),side=new V(-sin(a),0,cos(a));
  const maturity=Math.max(.012,Math.min(1,(age-(i%7)*.034)/.796)),g=pow(maturity,.72);
  const v=.12+.88*r(),reach=extent*g*(.46+.54*v)*(fern?.66:grass?.25:fibre?.145:.72);
  const root=dir.clone().multiplyScalar((fibre?.25:reed?.18:grass?.084:fern?.025:.032)*Math.sqrt(r())*extent);
  const height=g*(.71+.46*r())*(!grass&&!fibre&&!fern?1.23-.51*v:1)*(fern?.56:reed?.95:grass?.31:fibre?.42:rose?1.05:.86);
  const bend=(r()-.5)*.24,droop=(fern?.37:grass?.19:.075)*(.42+v)*maturity;
  const raw=t=>root.clone().addScaledVector(dir,reach*pow(t,1.36)).addScaledVector(side,bend*reach*sin(t*4)).addScaledVector(up,height*(pow(t,.78)-droop*t**3));
  // Bind every petiole to the actual polygonal stem at this resolution.
  const path=t=>{
   const f=t*steps,j=Math.min(steps-1,Math.floor(f));
   return raw(j/steps).lerp(raw((j+1)/steps),f-j);
  };
  const tint=color(leaf,.68+.64*r());
  let end=path(1);
  if(fibre){
   const knee=.39+.38*r(),kink=(r()-.5)*.066,sweep=.22+1.68*pow(r(),1.35);
   const arc=t=>root.clone().addScaledVector(dir,.075*sweep*extent*g*t*t).addScaledVector(side,kink*g*Math.max(0,t-knee)**2*4).addScaledVector(up,height*Math.sqrt(1-.17*sweep*sweep)*t);
   end=arc(1);
   tube(b,arc,t=>.0019*g*(1-.39*t),color('#53b8aa',.45+r()),steps,sides);
   bulb(tips,end,.0029*g,.003*g,color('#c0fff5'),sides);
  }else if(grass){
   for(let j=-2;j<=2;j++){
    const len=(1-.14*Math.abs(j))*(.8+.35*r()),slant=.24+.84*r();
    blade(b,t=>root.clone().addScaledVector(dir,reach*slant*t**1.63).addScaledVector(side,j*height*.11*t**1.26).addScaledVector(up,height*len*(t-.46*slant*maturity*t**3)),
     side,g*(reed?.009:.0075),tint,steps,fold,true);
   }
   if(reed||i%4===0){
    tube(b,path,t=>g*.0026*(1-.6*t),color('#91a254'),steps,sides);
    if(maturity>.65&&season!==0)bulb(b,end,(reed?.009:.004)*g,(reed?.055:.018)*g,color(reed?'#9d6d3c':'#b9a764'),sides)
   }
  }else{
   tube(b,path,t=>g*(fern?.005:.012)*(1-.88*t),color(fern?'#748b43':'#694632'),steps,sides);
   const n=fern?15:10;
   for(let j=0;j<n;j++){
    const u=(fern?.16:.13)+.84*(j/n),p=path(u);
    for(const s of [-1,1]){
     const bulk=g*(.86+.25*r())*(fern?.133:.109)*(.28+.86*sin(u*Math.PI));
     const stem=side.clone().multiplyScalar(s*bulk).addScaledVector(dir,bulk*(.31+.46*u)).addScaledVector(up,bulk*(fern?.14:.24+r()*.54));
     const across=stem.clone().cross(up).normalize();
     const curve=t=>p.clone().addScaledVector(stem,t).addScaledVector(up,bulk*.18*sin(Math.PI*t));
     const shade=tint.clone().multiplyScalar((.76+.49*r())*(.73+.54*u));
     if(!fern){
      // Alternating side branches break the vertical silhouette and carry their own leaves.
      if(j%2===(s===1?1:0)&&j<8){
       const length=g*(.19+.23*r())*(1.12-.66*u);
       const arm=side.clone().multiplyScalar(s*length).addScaledVector(dir,length*(r()-.18)).addScaledVector(up,length*(.26+.85*r()));
       const branch=t=>p.clone().addScaledVector(arm,t);
       tube(b,branch,t=>g*.0048*(1-.91*t),color('#865539'),2,3);
       if(season!==3)for(let k=1;k<=5;k++){
        const d=arm.clone().normalize().multiplyScalar(.047*g).addScaledVector(dir,(k%2?1:-1)*.063*g);
        const point=branch(k/5),lateral=d.clone().cross(up).normalize();
        blade(b,t=>point.clone().addScaledVector(d,t).addScaledVector(up,g*.027*sin(t*2.35)),lateral,.023*g,shade,2+Math.floor(q*4),fold)
       }
      }
      tube(b,t=>curve(t*.18),t=>g*.0023*(1-.5*t),color('#745638'),1,3);
     }
     if(fern||season!==3)blade(b,t=>curve(fern?t:.18+.82*t),across,bulk*(fern?.122:.31),shade,2+Math.round(5*q),fold);
     if(!fern&&maturity>.66&&j%3===1&&s===1&&season!==3){
      const center=curve(1),rad=.014*g;
      // The pedicel rises beside the leaf, supporting fruit and blossom.
      center.y+=.037*g;
      tube(b,t=>p.clone().lerp(center,t),t=>g*.0017,color('#72813b'),1,3);
      if(season===0){
       for(let k=0;k<5;k++){
        const d=new V(cos(k*tau/5),0,sin(k*tau/5));
        blade(b,t=>center.clone().addScaledVector(d,rad*t*(rose?2.45:1.28)).addScaledVector(up,rad*t*t),d.clone().cross(up),rad*(rose?1.27:.66),color(rose?'#ffb9ad':'#fff7dd'),3+Math.floor(q*4),fold)
       }
       bulb(b,center,rad*.55,rad*.53,color('#f7bb41'),sides)
      }else bulb(b,center,rad,rad*(rose?1.5:1),color(rose?'#ce5331':'#3e457c'),sides+1)
     }
    }
   }
  }
  const score=end.z+.55*end.x+.5*end.y;if(score>front){front=score;focus.copy(end)}
 }
 b.finish(parent,id);tips.finish(parent,'Luminous tips',true);
 return {count,focus,box:new T.Box3().setFromObject(parent)}
}
