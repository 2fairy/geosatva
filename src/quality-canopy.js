// Adapted from the current Travinki source, 2026-12-12. See docs/realism-mode.md.
import {BufferGeometry,Float32BufferAttribute,Vector3} from 'three';

// Deterministic folded leaves on existing canopy surfaces; no new tree layout.
export function projectorCanopy(source){
 const g=source.index?source.toNonIndexed():source;
 const positions=g.attributes.position,normal=g.attributes.normal;
 const count=positions.count,leaves=[];
 const a=new Vector3(),b=new Vector3(),c=new Vector3(),n=new Vector3(),u=new Vector3(),v=new Vector3(),p=new Vector3();
 const random=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);};
 const stride=Math.max(1,Math.floor(count/3/64));
 for(let t=0;t<count/3;t+=stride){
  const k=t*3;a.fromBufferAttribute(positions,k);b.fromBufferAttribute(positions,k+1);c.fromBufferAttribute(positions,k+2);
  n.fromBufferAttribute(normal,k).add(new Vector3().fromBufferAttribute(normal,k+1)).add(new Vector3().fromBufferAttribute(normal,k+2));
  if(n.lengthSq()<1e-8)continue;n.normalize();
  const r=Math.sqrt(random(t+1)),s=random(t+2);p.copy(a).multiplyScalar(1-r).addScaledVector(b,r*(1-s)).addScaledVector(c,r*s).addScaledVector(n,.025);
  u.crossVectors(n,Math.abs(n.y)<.9?new Vector3(0,1,0):new Vector3(1,0,0)).normalize();v.crossVectors(n,u).normalize();
  const angle=random(t+4)*Math.PI*2;const axis=u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle));
  const side=new Vector3().crossVectors(n,axis).normalize();
  for(let branch=0;branch<2;branch++){
   const centre=p.clone().addScaledVector(axis,(branch-1)*.11);
   const length=.10+.10*random(t*7+branch),width=length*.45;
   const root=centre.clone().addScaledVector(axis,-length),tip=centre.clone().addScaledVector(axis,length);
   const left=centre.clone().addScaledVector(side,width).addScaledVector(n,-.025);
   const right=centre.clone().addScaledVector(side,-width).addScaledVector(n,-.025);
   leaves.push([root,left,centre],[left,tip,centre],[tip,right,centre],[right,root,centre]);
  }
 }
 const added=leaves.length*3,result=new BufferGeometry();
 for(const [name,attr] of Object.entries(g.attributes)){
  const values=new Float32Array((count+added)*attr.itemSize);values.set(attr.array);
  if(name==='position'){
   let i=count*3;for(const tri of leaves)for(const point of tri){values[i++]=point.x;values[i++]=point.y;values[i++]=point.z;}
  }else if(name==='normal'){
   let i=count*3;for(const tri of leaves){const norm=new Vector3().subVectors(tri[1],tri[0]).cross(new Vector3().subVectors(tri[2],tri[0])).normalize();for(let j=0;j<3;j++){values[i++]=norm.x;values[i++]=norm.y;values[i++]=norm.z;}}
  }else if(name==='color'){for(let i=count*attr.itemSize;i<values.length;i++)values[i]=.82+.15*random(Math.floor(i/3));}
  else if(name==='innerLeaves')values.fill(.2,count);
  else if(name==='uv'){let i=count*2;for(const tri of leaves)for(const point of tri){values[i++]=point.x+point.z*.37;values[i++]=point.y;}}
  result.setAttribute(name,new Float32BufferAttribute(values,attr.itemSize));
 }
 const flag=new Float32Array(count+added);flag.fill(1,count);result.setAttribute('projectorLeaf',new Float32BufferAttribute(flag,1));
 result.computeBoundingBox();result.computeBoundingSphere();return result;
}
