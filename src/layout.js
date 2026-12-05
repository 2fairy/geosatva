// Plan directions use world X and Z. Match whole antiparallel perimeter edges by translation.
export function layoutStep(part,[dx,dz],other=null){
 const sides=part.boards.filter(e=>e.ground),choices=[];
 for(const a of sides)for(const b of sides){
 if(a===b||Math.abs(a.long-b.long)>.001)continue;
 const [p,q]=a.verts,[r,s]=b.verts,vx=p[0]-s[0],vz=p[2]-s[2],len=Math.hypot(vx,vz);
 if(len<.01||Math.hypot(q[0]-r[0]-vx,q[2]-r[2]-vz)>.001)continue;
 const nx=vx/len,nz=vz/len,dir=nx*dx+nz*dz;if(dir<=.2)continue;
 if(other&&Math.abs(nx*other.dz-nz*other.dx)/Math.hypot(other.dx,other.dz)<.40)continue;
 // A common supporting line keeps the two floor polygons on opposite sides.
 const ex=q[0]-p[0],ez=q[2]-p[2],normal=[-ez/a.long,ex/a.long];
 if(normal[0]*vx+normal[1]*vz<0){normal[0]*=-1;normal[1]*=-1}
 if(part.floor.some(t=>(t[0]-p[0])*normal[0]+(t[2]-p[2])*normal[1]>.002||(t[0]-s[0])*normal[0]+(t[2]-s[2])*normal[1]<-.002))continue;
 choices.push({from:a.id,to:b.id,dx:vx,dz:vz,score:dir,length:a.long});
 }
 return choices.sort((a,b)=>Math.abs(a.score-b.score)>1e-8?b.score-a.score:b.length-a.length)[0]||null;
}
