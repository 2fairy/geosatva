import * as T from 'three';
import {Stage} from './scene.js';
const v=p=>new T.Vector3(...p);
export class ExteriorStage extends Stage{
 constructor(canvas,onSelect){super(canvas,onSelect);this.unitBox=new T.BoxGeometry(1,1,1);
 this.activeWood=this.wood.map(m=>{const c=m.clone();c.color.multiply(new T.Color(0xffdfaa));return c});
 this.seamWood=this.wood.map(m=>{const c=m.clone();c.color.setHex(0x4bbcaf);return c});
 this.fills=[0x47675c,0x557064].map(color=>new T.MeshStandardMaterial({color,roughness:.96,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}));
 }
 setCutaway(on){
 this.cutaway=on;this.sectionPlane??=new T.Plane();this.r.localClippingEnabled=on;
 const planes=on?[this.sectionPlane]:null;
 for(const mat of [...this.fills,...this.wood,...this.activeWood,...this.seamWood]){mat.clippingPlanes=planes;mat.clipShadows=on}
 this.draw()
 }
 updateSection(){
 const p=this.model?.parts.find(part=>part.id===this.selected);if(!p||!this.cutaway)return;
 // A vertical section through the selected dome, with the near half removed as the view rotates.
 const a=this.controls.getAzimuthalAngle(),n=this.sectionPlane.normal;
 n.set(-Math.sin(a),0,-Math.cos(a));this.sectionPlane.constant=-(n.x*p.x+n.z*p.z);
 }
 setFilled(on){this.filled=on;for(const mat of this.fills){mat.colorWrite=on;mat.depthWrite=on}this.draw()}
 show(m,selected,fit=false){
 this.model=m;this.selected=selected;this.candidates=[];if(this.group){this.scene.remove(this.group);this.group.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry&&o.geometry!==this.unitBox)o.geometry.dispose()})}
 const g=this.group=new T.Group();this.scene.add(g);let ix=0;
 // The same exposed surfaces support picking in either display mode.
 const buffers=new Map();for(const f of m.faces){const arr=buffers.get(f.id)||[];for(let i=1;i<f.p.length-1;i++)arr.push(...f.p[0],...f.p[i],...f.p[i+1]);buffers.set(f.id,arr)}
 for(const [id,arr] of buffers){const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(arr,3));geom.computeVertexNormals();const obj=new T.Mesh(geom,this.fills[+(id===selected)]);obj.userData.id=id;obj.receiveShadow=true;obj.castShadow=false;g.add(obj);this.candidates.push(obj)}
 const batches=new Map(),tmp=new T.Object3D();
 for(const e of m.edges){const a=v(e.a),b=v(e.b),x=b.clone().sub(a).normalize(),n=v(e.n);const z=new T.Vector3().crossVectors(x,n).normalize(),y=new T.Vector3().crossVectors(z,x).normalize();
 const variant=(ix++)%4,key=e.owners.join('/')+'-'+variant;if(!batches.has(key))batches.set(key,{owners:e.owners,variant,matrices:[]});
 tmp.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));tmp.scale.set(a.distanceTo(b),.045,.095);
 tmp.position.copy(a).lerp(b,.5).addScaledVector(y,.023);tmp.updateMatrix();batches.get(key).matrices.push(tmp.matrix.clone())}
 for(const {owners,variant,matrices} of batches.values()){const active=owners.includes(selected),mesh=new T.InstancedMesh(this.unitBox,(active?(owners.length>1?this.seamWood:this.activeWood):this.wood)[variant],matrices.length);
 matrices.forEach((v,i)=>mesh.setMatrixAt(i,v));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.castShadow=mesh.receiveShadow=true;mesh.userData={id:active?selected:owners[0],owners,variant};g.add(mesh);this.candidates.push(mesh)}
 this.fit(!this.started||fit);this.started=true;
 }
 selectDome(id){this.selected=id;for(const obj of this.candidates||[]){const d=obj.userData;if(d.owners){const active=d.owners.includes(id);d.id=active?id:d.owners[0];obj.material=(active?(d.owners.length>1?this.seamWood:this.activeWood):this.wood)[d.variant]}else obj.material=this.fills[+(d.id===id)]}this.draw()}
 pick(x,y){if(!this.candidates)return;this.ray.setFromCamera({x,y},this.cam);return this.ray.intersectObjects(this.candidates,false).find(hit=>!this.cutaway||this.sectionPlane.distanceToPoint(hit.point)>=-1e-7)?.object.userData.id}
 draw(){if(!this.model)return;this.updateSection();this.r.render(this.scene,this.cam)}
 fit(reset){
 const m=this.model;if(!m)return;const c=this.controls,ctr=m.bounds.map(([a,b])=>(a+b)/2),target=v(ctr);target.y*=.9;
 const dir=reset?(this.mode==='plan'?new T.Vector3(0,1,.001):new T.Vector3(.65,.55,1)):this.cam.position.clone().sub(c.target);dir.normalize();
 c.target.copy(target);this.cam.position.copy(target).addScaledVector(dir,14);this.cam.lookAt(target);this.cam.updateMatrixWorld();
 const right=new T.Vector3().setFromMatrixColumn(this.cam.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(this.cam.matrixWorld,1),y=Math.tan(this.cam.fov*Math.PI/360);
 let d=1;for(const f of m.faces)for(const p of f.p){const v0=v(p).sub(target);d=Math.max(d,v0.dot(dir)+Math.max(Math.abs(v0.dot(right))/(y*this.cam.aspect*.78),Math.abs(v0.dot(up))/(y*.82)))}
 c.maxDistance=Math.max(60,d*3);this.cam.far=c.maxDistance*3;this.cam.updateProjectionMatrix();this.cam.position.copy(target).addScaledVector(dir,d);c.update();this.draw()
 }
}
