import {Group,InstancedMesh,MeshStandardMaterial,Object3D,Color} from 'three';
import {component} from './model-details.js';
import {portraitTree,treeTemplate} from './snapshot-trees.js';
import {rng} from './poslesvet.js';
import {relief} from './terrain.js';

// Three metres of screened timber. Reuse the distant birch's leafy sprays
// as irregular understory, rooted below the visible edge of the boards.
export function estateScreen(radius){
 const group=new Group(),rand=rng(476),dummy=new Object3D(),tone=new Color();
 group.name='Зелёный периметр';
 const n=Math.ceil(2*radius/2.5),span=2*radius/n;
 const panel=new InstancedMesh(component('stock',span+.015,3.8,.12,.02),
  new MeshStandardMaterial({color:0x433f32,roughness:.92}),4*n);
 const tree=portraitTree(treeTemplate(2),true);
 const [wood,crown]=tree.children;
 wood.geometry.dispose();wood.material.dispose();
 const g=crown.geometry;
 g.computeBoundingBox();
 const {min,max}=g.boundingBox;
 g.translate(-(min.x+max.x)/2,-min.y,-(min.z+max.z)/2);
 g.scale(1/(max.x-min.x),1/(max.y-min.y),1/(max.z-min.z));
 const screen=new InstancedMesh(g,crown.material,8*n);
 // This screen belongs to the terrain. The quality pass hides only
 // legacy tree proxies after installing its own canopies.
 screen.userData.groundDetail=true;screen.material.map.userData.garden=true;
 panel.count=screen.count=0;
 for(let side=0;side<4;side++){
  const a=side*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
  for(let i=0;i<n;i++){
   const u=(i+.5)*span-radius,x=c*u+s*radius,z=c*radius-s*u;
   dummy.position.set(x,relief(x,z)+1.2,z);dummy.rotation.y=a;dummy.scale.setScalar(1);
   dummy.updateMatrix();panel.setMatrixAt(panel.count++,dummy.matrix);
   for(let j=0;j<2;j++){
    const along=u+j*1.1-.6,off=radius-1.25-j*.8-rand()*.55;
    const px=c*along+s*off,pz=c*off-s*along;
    dummy.position.set(px,relief(px,pz)-.48,pz);dummy.rotation.y=rand()*6.28;
    dummy.scale.set(4.8+rand()*1.8,j?2.2+rand()*1.7:4.7+rand()*2.4,4.4+rand()*1.5);
    dummy.updateMatrix();screen.setMatrixAt(screen.count,dummy.matrix);
    screen.setColorAt(screen.count++,tone.setHex(j?0xa9ce86:0x7d9e71).multiplyScalar(.64+.46*rand()));
   }
  }
 }
 group.add(panel,screen);return group;
}
