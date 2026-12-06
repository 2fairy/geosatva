import {railProblem} from './joint-focus.js';
import * as T from 'three';
import {waterOverlay} from './water-view.js';
import {Stage} from './scene.js';
import {scaleBlocks} from './scale-blocks.js';
const v=p=>new T.Vector3(...p);
function buffer(){return {positions:[],uv:[],edgeIds:[]}}
function addRail(batch,r,faces=r.solid.surfaces,offset=0){
 const along=v(r.frame.u),side=v(r.frame.side),normal=v(r.frame.n),origin=v(r.a);
 for(const face of faces)for(let k=1;k+1<face.length;k++){
  for(const p of [face[0],face[k],face[k+1]]){
   const q=v(p).sub(origin);batch.positions.push(...p);batch.uv.push(q.dot(along)+offset,6*(q.dot(side)+.3*q.dot(normal)));
  }batch.edgeIds.push(r.index)
 }
}
function geometry(b){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));g.computeVertexNormals();g.computeBoundingSphere();return g}

export class ExteriorStage extends Stage{
 constructor(canvas,onSelect){super(canvas,hit=>onSelect(hit.id,hit.edge));this.badWood=new T.MeshStandardMaterial({color:0xe75a39,roughness:.9});this.badAxis=new T.LineBasicMaterial({color:0xff6854});
 this.activeWood=this.wood.map(m=>{const c=m.clone();c.color.multiply(new T.Color(0xffdfaa));return c});
 this.jointOutline=new T.LineBasicMaterial({color:0x533116});
 this.selectedAxis=new T.LineBasicMaterial({color:0xffe366,depthTest:false});
 this.contactMaterial=new T.MeshBasicMaterial({color:0x59deff,side:T.DoubleSide,depthTest:false,depthWrite:false,toneMapped:false});
 this.postWood=this.wood[0].clone();this.postWood.color.setHex(0xb28762);this.postWood.side=T.DoubleSide;
 this.seamWood=this.wood.map((m,i)=>{const c=m.clone();c.color.setHex([0x4bbcaf,0x54c5b7,0x389889,0x4bbcaf][i]);return c});
 this.fills=[0x47675c,0x557064].map(color=>new T.MeshStandardMaterial({color,roughness:.96,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}));
 }
 setCutaway(on){
 this.cutaway=on;this.sectionPlane??=new T.Plane();this.r.localClippingEnabled=on;
 const planes=on?[this.sectionPlane]:null;
 for(const mat of [...this.fills,...this.wood,...this.activeWood,...this.seamWood,this.chosen,this.badWood,this.badAxis,this.selectedAxis,this.jointOutline,this.contactMaterial,this.postWood]){mat.clippingPlanes=planes;mat.clipShadows=on}
 this.waterGroup?.traverse(o=>{if(o.material){o.material.clippingPlanes=planes;o.material.needsUpdate=true}});
 this.draw()
 }
 updateSection(){
 const p=this.model?.parts.find(part=>part.id===this.selected);if(!p||!this.cutaway)return;
 // A vertical section through the selected dome, with the near half removed as the view rotates.
 const a=this.controls.getAzimuthalAngle(),n=this.sectionPlane.normal;
 n.set(-Math.sin(a),0,-Math.cos(a));this.sectionPlane.constant=-(n.x*p.x+n.z*p.z);
 }
 showStudy(study){
  if(this.studyGroup){
   this.studyGroup.removeFromParent();
   this.studyGroup.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
   this.studyGroup=null;
  }
  if(study?.mass && this.group){
   const group=this.studyGroup=new T.Group();
   this.group.add(group);
   const overlay={depthTest:false,depthWrite:false,transparent:true};
   const center=new T.Mesh(new T.SphereGeometry(.085,16,12),new T.MeshBasicMaterial({...overlay,color:0x36dcff}));
   center.position.copy(v(study.center));center.renderOrder=101;group.add(center);
   for(const p of study.sites){
    const axis=new T.BufferGeometry().setFromPoints([v(p),v([p[0],0,p[2]])]);
    const line=new T.Line(axis,new T.LineDashedMaterial({...overlay,color:0xffed8b,dashSize:.12,gapSize:.06}));
    line.computeLineDistances();line.renderOrder=100;group.add(line);
   }
  }
  this.draw();
 }
 setScaleVisible(on){
  this.scaleGuide??=scaleBlocks(this);
  this.scaleGuide.group.visible=on;
  this.draw();
 }
 setFilled(on){
  this.filled=on;
  for(const mat of this.fills){mat.colorWrite=on;mat.depthWrite=on}
  // Keep invisible panels available for ray picking, but out of the shadow pass.
  for(const panel of this.panels??[])panel.castShadow=on;
  this.r.shadowMap.needsUpdate=true;
  this.draw()
 }
 clearWaterView(){
  const g=this.waterGroup;if(!g)return;
  g.removeFromParent();g.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});this.waterGroup=null
 }
 setWaterView(on){
  this.waterView=on;this.clearWaterView();
  if(on&&this.model&&this.group){
   this.waterGroup=waterOverlay(this.model);
   if(this.cutaway)this.waterGroup.traverse(o=>{if(o.material)o.material.clippingPlanes=[this.sectionPlane]});
   this.group.add(this.waterGroup)
  }
  this.draw()
 }
 show(m,selected,fit=false,keepView=false){
 this.clearWaterView();
 this.scaleGuide??=scaleBlocks(this);
 this.scaleGuide.update(m.parts);
 this.model=m;this.selected=selected;this.candidates=[];this.highlight=null;this.contacts=null;if(this.group){this.scene.remove(this.group);this.group.traverse(o=>o.geometry?.dispose())}
 const g=this.group=new T.Group();this.scene.add(g);
 // The same exposed surfaces support picking in either display mode.
 this.panels=[];
 const buffers=new Map();for(const f of m.faces){const arr=buffers.get(f.id)||[];for(let i=1;i<f.p.length-1;i++)arr.push(...f.p[0],...f.p[i],...f.p[i+1]);buffers.set(f.id,arr)}
 for(const [id,arr] of buffers){const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(arr,3));geom.computeVertexNormals();const obj=new T.Mesh(geom,this.fills[+(id===selected)]);obj.userData.id=id;obj.receiveShadow=true;obj.castShadow=!!this.filled;this.panels.push(obj);g.add(obj);this.candidates.push(obj)}
 const middle=new Set(m.faces.filter(f=>f.middle).map(f=>f.faceKey));
 const batches=new Map(),bad=buffer();
 for(const r of m.rails.rails){
  if(!r.solid.valid){bad.positions.push(...r.a,...r.b);bad.edgeIds.push(r.index);continue}
  const owners=r.owners,warn=railProblem(r),insert=r.signature.split(',').some(k=>middle.has(k));
  const append=(variant,faces,offset)=>{
   const key=[owners.join('/'),variant,+warn,+insert].join(':');
   if(!batches.has(key))batches.set(key,{...buffer(),owners,variant,warn,insert});
   addRail(batches.get(key),r,faces,offset);
  };
  if(r.bundle){
   const outer=new Set(r.solid.surfaces);
   for(const [i,piece] of r.solid.pieces.entries())append(i,piece.filter(face=>outer.has(face)),i*.37);
  }else append(r.index%4);

 }
 for(const b of batches.values()){const mesh=new T.Mesh(geometry(b),this.wood[b.variant]);mesh.userData={owners:b.owners,variant:b.variant,warn:b.warn,insert:b.insert,edgeIds:b.edgeIds};mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);this.candidates.push(mesh)}
 if(bad.edgeIds.length){const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(bad.positions,3));
  const line=new T.LineSegments(geom,this.badAxis);line.userData={lines:bad.edgeIds};g.add(line);this.candidates.push(line)}
 for(const post of m.postStudy?.posts??[]){
  const b=buffer();for(const f of post.surfaces)for(let i=1;i<f.length-1;i++)for(const p of [f[0],f[i],f[i+1]]){
   b.positions.push(...p);b.uv.push(p[1],(p[0]+p[2])*4)
  }
  const mesh=new T.Mesh(geometry(b),this.postWood);mesh.castShadow=mesh.receiveShadow=true;g.add(mesh)
 }
 this.r.shadowMap.needsUpdate=true;
 this.setWaterView(this.waterView);this.selectDome(selected);if(!keepView||!this.started||fit)this.fit(!this.started||fit);this.started=true;
 }
 selectDome(id){this.selected=id;for(const obj of this.candidates||[]){const d=obj.userData;if(d.lines)continue;
 if(d.owners){const active=d.owners.includes(id);obj.material=d.warn?this.badWood:(active?(d.owners.length>1||d.insert?this.seamWood:this.activeWood):this.wood)[d.variant]}
 else obj.material=this.fills[+(d.id===id)]}this.draw()}
 selectRail(index){
 if(this.contacts){this.group.remove(this.contacts);this.contacts.geometry.dispose();this.contacts=null}
 if(this.highlight){this.group.remove(this.highlight);this.highlight.traverse(o=>o.geometry?.dispose());this.highlight=null}
 const r=this.model?.rails.rails[index];if(r?.solid.valid){const b=buffer();addRail(b,r);this.chosen.polygonOffset=true;this.chosen.polygonOffsetFactor=r.bundle?0:-2;this.chosen.polygonOffsetUnits=r.bundle?0:-2;
 this.highlight=new T.Mesh(geometry(b),this.chosen);this.highlight.renderOrder=1;
 // Preserve the seams between the three blanks even on coplanar faces.
 if(r.bundle){
  const outer=new Set(r.solid.surfaces);
  for(const piece of r.solid.pieces){
   const faces=buffer();addRail(faces,r,piece.filter(f=>outer.has(f)));
   const g=geometry(faces),outline=new T.LineSegments(new T.EdgesGeometry(g,.1),this.jointOutline);
   g.dispose();outline.renderOrder=2;this.highlight.add(outline);
  }
 }
 this.group.add(this.highlight)}else if(r){const g=new T.BufferGeometry().setFromPoints([v(r.a),v(r.b)]);this.highlight=new T.Line(g,this.selectedAxis);this.highlight.renderOrder=3;this.group.add(this.highlight)}
 if(r?.solid.valid){
  const pts=[];
  for(const cap of [...r.solid.endAPlanes,...r.solid.endBPlanes,...(r.solid.sideContacts??[])])for(const p of cap.contactPolygons||[])
   for(let i=1;i<p.length-1;i++)pts.push(...p[0],...p[i],...p[i+1]);
  if(pts.length){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
   this.contacts=new T.Mesh(g,this.contactMaterial);this.contacts.renderOrder=4;this.group.add(this.contacts)
  }
 }
 this.draw()
 }
 capture(model){
  if(this.model!==model||this.r.getContext().isContextLost()||!this.c.width||!this.c.height)return null;
  // Copy immediately after drawing, before WebGL releases its drawing buffer.
  const visible=this.scaleGuide.group.visible;
  this.scaleGuide.group.visible=false;
  try{this.draw()}finally{this.scaleGuide.group.visible=visible;requestAnimationFrame(()=>this.draw())}
  const copy=document.createElement('canvas'),s=Math.min(1,1800/Math.max(this.c.width,this.c.height));
  copy.width=Math.max(1,Math.round(this.c.width*s));copy.height=Math.max(1,Math.round(this.c.height*s));
  const ctx=copy.getContext('2d');if(!ctx)return null;
  ctx.fillStyle='#213f39';ctx.fillRect(0,0,copy.width,copy.height);ctx.drawImage(this.c,0,0,copy.width,copy.height);
  return {data:copy.toDataURL('image/jpeg',.91),width:copy.width,height:copy.height}
 }
 focusRail(index){
  const r=this.model?.rails.rails[index];if(!r)return;
  const target=v(r.a).lerp(v(r.b),.5),dir=v(r.frame.n);dir.y=0;
  if(dir.lengthSq()<.01)dir.copy(this.cam.position).sub(this.controls.target).setY(0);
  dir.normalize().setY(.47).normalize();
  const field=Math.max(2.2,2*v(r.a).distanceTo(v(r.b)));
  target.y+=field*.19;this.controls.target.copy(target);
  this.cam.position.copy(target).addScaledVector(dir,field/(2*Math.tan(this.cam.fov*Math.PI/360)*Math.min(1,this.cam.aspect)));
  this.controls.update();this.draw()
 }
 endPortPick(){
  const tool=this.portTool;if(!tool)return;
  tool.mesh.removeFromParent();tool.mesh.geometry.dispose();tool.mesh.material.dispose();
  this.c.style.cursor='';this.portTool=null;tool.done();this.draw()
 }
 beginPortPick(id,accept,done){
  this.endPortPick();const part=this.model?.parts.find(p=>p.id===id);if(!part)return;
  const pts=[],indices=[],origin=[part.x,part.y,part.z];
  for(const [j,f] of part.local.faces.entries())for(let i=1;i<f.p.length-1;i++){
   for(const p of [f.p[0],f.p[i],f.p[i+1]])pts.push(...p.map((x,k)=>x+origin[k]));indices.push(j)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({color:0x50cde3,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false}));
  this.group.add(mesh);mesh.updateMatrixWorld(true);this.c.style.cursor='crosshair';this.portTool={mesh,indices,accept,done};this.draw()
 }
 pick(x,y){if(!this.candidates)return;this.ray.params.Line.threshold=.045;this.ray.setFromCamera({x,y},this.cam);
 if(this.portTool){const {mesh,indices,accept}=this.portTool,hit=this.ray.intersectObject(mesh)[0];
  if(hit){const index=indices[hit.faceIndex];this.endPortPick();accept(index)}return}
 const hits=this.ray.intersectObjects(this.candidates,false).filter(h=>!this.cutaway||this.sectionPlane.distanceToPoint(h.point)>=-1e-7);
 // In wireframe an invisible, near panel must not mask a visible rear rail.
 const timber=h=>h.object.userData.edgeIds||h.object.userData.lines;
 const hit=this.filled?hits.find(h=>timber(h)&&h.distance<=(hits[0]?.distance??0)+.001)??hits[0]:hits.find(timber)??hits[0];if(!hit)return;
 const d=hit.object.userData,index=d.edgeIds?.[hit.faceIndex]??d.lines?.[Math.floor(hit.index/2)],r=this.model.rails.rails[index];
 return {id:r?(r.owners.includes(this.selected)?this.selected:r.owners[0]):d.id,edge:index??null}
 }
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
