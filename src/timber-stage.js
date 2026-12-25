import {makeClearing,lightScene} from './clearing.js';
import {timberSurfaces} from './timber-surfaces.js';
import {gradeLookout} from './timber-lookout-entrance.js';
import {roomDetails} from './timber-details.js';
import {fittedWardrobe,disposeWardrobe,openWardrobe} from './timber-wardrobe.js';
import * as T from 'three';
import {scaleGuide} from './timber-scale.js';
import {Stage} from './scene.js';
import {softwood} from './exterior-materials.js';
import {layerOf,timberMeshes} from './timber-mesh.js';

const vector=a=>new T.Vector3(...a);
const directions={
 saucer:[.56,.29,1],wing:[.54,.4,1],lookout:[.58,.35,1],garden:[.54,.4,1],
 bay:[1,.38,.78],bridge:[.24,.38,1],wings:[.30,.33,1],court:[.24,.58,1],alpine:[.68,.37,1],
 ascent:[-.94,.82,.39],street:[.62,-.13,1],room:[0,1,.002],plan:[0,1,.002],
 side:[1,.013,0],bottom:[.52,-.88,1],top:[.25,1.45,1],front:[0,.06,1],
 stairs:[1,.17,.22],yard:[.025,1,.16],living:[.025,1,.18],drain:[-.72,.85,1]
};

// A low-resolution studio sky for glass and powder-coated sheet. No remote
// environment, no continuous render loop and no site below the lower orbit.
function studioSky(){
 const w=256,h=128,data=new Uint8Array(w*h*4);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const t=j/h,angle=i/w*Math.PI*2;
  const line=.47+.028*Math.sin(angle*5)+.01*Math.cos(angle*21);
  const c=t<line?[51,59,57]:t<.53?[246,234,203]:[160,193,217];
  const k=.74+.25*Math.cos(3*angle)+.17*Math.sin(angle*7);
  const light=angle>2&&angle<3&&t>.54&&t<.8;
  data.set([...c.map(n=>light?255:Math.min(255,n*k)),255],(j*w+i)*4);
 }
 const map=new T.DataTexture(data,w,h);
 map.colorSpace=T.SRGBColorSpace;
 map.mapping=T.EquirectangularReflectionMapping;
 map.needsUpdate=true;
 return map;
}

// Soft contact under the actual shoes, separate from the directional shadow.
// Nothing is added to the pick list or exported to the parts model.
function contactShadows(model){
 const points=[];
 for(const r of model.beams){
  const toe=r.a[1]<r.b[1]?r.a:r.b;
  if(Math.abs(toe[1])<.001&&Math.abs(r.a[1]-r.b[1])>.05)points.push([...toe,Math.max(r.width,r.depth)]);
 }
 const map=document.createElement('canvas');
 map.width=map.height=64;
 const ctx=map.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,32);
 g.addColorStop(0,'rgba(9,14,13,.83)');
 g.addColorStop(.33,'rgba(9,14,13,.46)');
 g.addColorStop(1,'rgba(9,14,13,0)');
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
 const material=new T.MeshBasicMaterial({map:new T.CanvasTexture(map),transparent:true,depthWrite:false});
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,points.length);
 points.forEach(([x,,z,w],i)=>{
  const d=.45+2.35*w;
  mesh.setMatrixAt(i,new T.Matrix4().makeScale(d,1,d).setPosition(x,-.009,z));
 });
 return mesh;
}

// Soft contact at the actual floor level. Shared opacity map, one draw call.
function furnitureShadows(model,map){
 const footprints=[];
 for(const q of model.beams){
  if(!['furniture','fabric','linen'].includes(q.kind))continue;
  const [x,y,z]=q.a,[u,v,w]=q.b;
  const floor=[model.levels.floor,model.levels.roof].find(h=>Math.abs(y-q.depth/2-h)<.025);
  if(floor==null||Math.abs(y-v)>.001)continue;
  footprints.push([Math.abs(x-u)+q.width*Math.abs(q.frame.side[0])+.26,Math.abs(z-w)+q.width*Math.abs(q.frame.side[2])+.26,(x+u)/2,floor+.003,(z+w)/2]);
 }
 const mat=new T.MeshBasicMaterial({map,transparent:true,opacity:.61,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),mat,footprints.length);
 footprints.forEach(([w,d,x,y,z],i)=>mesh.setMatrixAt(i,new T.Matrix4().makeScale(w,1,d).setPosition(x,y,z)));
 return mesh;
}

export class TimberStage extends Stage{
 constructor(canvas,select){
  super(canvas,select,null,softwood);
  this.skin=true;
  this.angle='overview';
  this.controls.maxPolarAngle=Math.PI-.01;
  this.r.setPixelRatio(Math.min(2,Math.max(1.5,devicePixelRatio)));
  this.controls.enablePan=true;
  this.studio=this.scene.environment=studioSky();
  this.clearGrassUnderFloor=true;
  this.fills=[];this.time="day";
  this.scene.environmentIntensity=.58;
  this.sky.color.setHex(0xe4f0ff);this.sky.groundColor.setHex(0xdbc2ab);
  this.sky.intensity=1.48;
  this.sun.position.set(-7,12,6);
  this.sun.intensity=2.15;
  this.sun.shadow.normalBias=.006;
  this.r.shadowMap.autoUpdate=false;
  this.r.localClippingEnabled=true;
  const rim=new T.DirectionalLight(0xcbe5ff,1.4);
  rim.position.set(6,5,-8);
  this.rim=rim;this.scene.add(rim);
  this.grid.material.opacity=.13;
  this.shadowGround.material.opacity=.29;
  this.chosen.side=T.DoubleSide;
  canvas.addEventListener('keydown',e=>{
   if(this.walk)return;
   const axes={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]};
   if(!Object.hasOwn(axes,e.key))return;
   e.preventDefault();
   const [theta,phi]=axes[e.key],c=this.controls;
   const s=new T.Spherical().setFromVector3(this.cam.position.clone().sub(c.target));
   s.theta+=theta;s.phi+=phi;s.makeSafe();
   this.cam.position.setFromSpherical(s).add(c.target);c.update();
  });
 }
 orbitChanged(){
  if(!this.orbitFrame)this.orbitFrame=requestAnimationFrame(()=>{this.orbitFrame=0;this.draw()});
 }
 async landscape(time){
  this.time=time;
  const ticket=this.ticket=(this.ticket??0)+1;
  const site=await makeClearing(time);
  if(ticket!==this.ticket){site.dispose();return}
  this.clearing?.dispose();
  this.clearing=site;this.scene.add(site.sky);
  this.lightKey=null;
  this.draw();
 }
 show(model){
  const [[a,b],,[c,d]]=model.bounds;
  const ring=[[a,c],[b,c],[b,d],[a,d]].map(([x,z])=>new T.Vector2(x,z));
  this.plot=[{ring,rim:ring}];this.graded=null;
  const reset=this.model?.config.type!==model.config.type;
  const built=timberMeshes(model,this.texture);
  this.surfaces?.dispose();this.surfaces=null;
  if(this.built){this.scene.remove(this.built.group);this.built.dispose()}
  if(this.cabinet){this.scene.remove(this.cabinet);disposeWardrobe(this.cabinet)}
  if(this.details){this.scene.remove(this.details);disposeWardrobe(this.details)}
  this.details=roomDetails(model);
  if(this.details)this.scene.add(this.details);
  this.cabinet=fittedWardrobe(model.levels.room);
  if(this.cabinet)this.scene.add(this.cabinet);
  else if(this.angle==='wardrobe')this.angle='room';
  this.built=built;this.model=model;
  if(this.contact){
   this.scene.remove(this.contact);
   this.contact.geometry.dispose();this.contact.material.map.dispose();this.contact.material.dispose();this.contact.dispose();
  }
  if(this.shade){this.shade.removeFromParent();this.shade.geometry.dispose();this.shade.material.dispose();this.shade.dispose()}
  this.contact=contactShadows(model);
  this.shade=furnitureShadows(model,this.contact.material.map);
  this.scene.add(this.shade);
  this.scene.add(built.group,this.contact);
  this.cam.aspect=this.c.clientWidth/Math.max(1,this.c.clientHeight);
  this.updateParts();
  this.fit(reset);
 }
 updateParts(){
  if(this.interior&&!this.surfaces)this.surfaces=timberSurfaces(this.model,this.built,this.details,this.cabinet);
  this.surfaces?.show(this.interior);
  const type=this.model.config.type;
  const h=this.model.config.height;
  const cuts={volume:[0,-1,0,(this.model.levels.closedRoof?2*h:this.model.levels.floor)+1.62],room:[0,-1,0,(this.model.levels.closedRoof?2*h:this.model.levels.floor)+1.4],section:type==='saucer'?[-1,0,0,0]:[0,0,-1,type==='lookout'?1.66:0],
   stairs:[-1,0,0,3.45],yard:[0,-1,0,1.57],living:[0,-1,0,h+1.48]};
  if(this.angle==='sleep')cuts.sleep=[0,-1,0,this.model.levels.floor+1.94];
  if(this.angle.startsWith('zone-'))cuts[this.angle]=[0,-1,0,this.model.levels.room.y+1.94];
  this.plane=cuts[this.angle]?new T.Plane().setComponents(...cuts[this.angle]):null;
  if(this.flow){
   this.scene.remove(this.flow);
   this.flow.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
   this.flow=null;
  }
  this.scaleView=['scale','profile'].includes(this.angle);
  if(this.scaleView||this.angle==='yard'){
   this.flow=scaleGuide(this.model,this.angle);
   this.scene.add(this.flow);
  }
  if(this.angle==='section'&&this.model.levels.standingWidth){
   const {floor,standingWidth}=this.model.levels;
   const points=[-1,1].map(s=>new T.Vector3(s*standingWidth/2,floor+2,.006));
   const material=new T.LineDashedMaterial({color:0xf9dc5a,dashSize:.14,gapSize:.065,depthTest:false,transparent:true});
   this.flow=new T.Line(new T.BufferGeometry().setFromPoints(points),material);
   this.flow.computeLineDistances();
   this.flow.renderOrder=5;
   this.scene.add(this.flow);
  }
  if(this.angle==='drain'){
   this.flow=new T.Group();
   for(const p of this.model.panels){
    if(p.kind!=='metal'||p.n[1]<.5||p.area<.4)continue;
    const n=vector(p.n),dir=new T.Vector3(0,-1,0).addScaledVector(n,n.y);
    if(dir.lengthSq()<1e-5)continue;
    dir.normalize();
    const center=p.p.reduce((v,q)=>v.add(vector(q)),new T.Vector3()).divideScalar(p.p.length);
    const len=Math.min(1.35,Math.sqrt(p.area)*.63);
    const arrow=new T.ArrowHelper(dir,center.addScaledVector(n,.052).addScaledVector(dir,-len*.5),len,0x027291,len*.32,len*.2);
    this.flow.add(arrow);
   }
   this.scene.add(this.flow);
  }
  if(this.angle==='services'&&this.model.levels.servicePath?.length>1){
   const path=new T.CurvePath();
   const pts=this.model.levels.servicePath.map(vector);
   for(let i=1;i<pts.length;i++)path.add(new T.LineCurve3(pts[i-1],pts[i]));
   this.flow=new T.Mesh(new T.TubeGeometry(path,64,.041,8,false),
    new T.MeshBasicMaterial({color:0x22d0dc,transparent:true,opacity:.94,depthTest:false,depthWrite:false}));
   this.flow.renderOrder=5;
   this.scene.add(this.flow);
  }
  for(const mesh of this.built.group.children){
   mesh.visible=mesh.userData.service?this.angle==='services':mesh.userData.interior?!!this.interior:this.skin||!mesh.userData.cover;
   mesh.material.clippingPlanes=this.plane?[this.plane]:null;
   mesh.material.clipShadows=true;
  }
  for(const group of [this.cabinet,this.details])if(group){
   group.visible=!!this.interior;
   group.traverse(o=>{if(o.isMesh){o.material.clippingPlanes=this.plane?[this.plane]:null;o.material.clipShadows=true}});
  }
  this.shade.visible=!!this.interior;
  this.shade.material.clippingPlanes=this.plane?[this.plane]:null;
  this.chosen.clippingPlanes=this.plane?[this.plane]:null;
  this.r.shadowMap.needsUpdate=true;
  this.highlight();
 }
 setSkin(on){this.skin=on;this.updateParts();this.draw()}
 wardrobe(amount){
  if(!this.cabinet)return;
  openWardrobe(this.cabinet,amount);
  this.r.shadowMap.needsUpdate=true;
  this.view('wardrobe');
 }
 view(angle){
  this.angle=angle;
  this.updateParts();
  this.fit(true);
 }
 fit(reset){
  if(this.walk){this.cam.updateProjectionMatrix();this.draw();return}
  if(!this.model)return;
  const c=this.controls,{bounds,config}=this.model;
  const target=vector(bounds.map(([a,b])=>(a+b)/2));
  const eye=['studio','terrace','seat','lounge','join'].includes(this.angle);
  const ground=config.type==='lookout'&&['garden','flight'].includes(this.angle);
  this.cam.fov=this.angle==='wardrobe'?86:this.angle==='flight'?62:eye||ground?68:32;
  this.cam.updateProjectionMatrix();
  if(this.scaleView){
   // A constant field and datum allow side-by-side comparisons, including
   // the old full-size house. Zoom and orbit still use OrbitControls.
   const dir=reset?vector(this.angle==='scale'?[0,0,1]:[1,0,0]):this.cam.position.clone().sub(c.target).normalize();
   target.y=config.type==='lookout'?4.73:3.64;
   c.target.copy(target);
   this.cam.position.copy(target).addScaledVector(dir,26);
  }else if(this.angle==='sleep'||this.angle.startsWith('zone-')&&this.model.levels.room?.zones?.[this.angle.slice(5)]){
   const {x,y,z,w,d}=this.angle==='sleep'?this.model.levels.fixedBed:this.model.levels.room.zones[this.angle.slice(5)];
   c.target.set(x,y+.42,z);
   const distance=Math.max(w/this.cam.aspect,d,1.55)*3.05;
   this.cam.position.copy(c.target).addScaledVector(vector(this.angle==='sleep'&&config.type==='wings'?[-.56,1,.46]:[.42,.94,.68]).normalize(),distance);
  }else if(this.angle==='wardrobe'){
   const {y,wardrobe:{box:[l,r,a,b],face:[nx,nz]}}=this.model.levels.room;
   c.target.set((l+r)/2,y+1,(a+b)/2);
   this.cam.position.copy(c.target).add(new T.Vector3(nx*1.78,.19,nz*1.78));
  }else if(eye||ground){
   const h=config.height*2,floor=this.model.levels.floor;
   const [position,look]={
    join:[[config.diameter*.31,floor+1.53,.32],[-1,floor+1.24,0]],
    seat:config.interior==='tea'?[[1.17,floor+1.16,.71],[1.54,floor+.81,0]]:
     [[.9,floor+1.16,1.3],[0,floor+.88,-1.31]],
    lounge:this.model.levels.closedRoof?[[-2,h/2+1.28,4.64],[2,h/2+1.08,5.25]]:[[-2.974,h+1.015,1.31],[.35,h+.85,4.40]],
    flight:this.model.levels.closedRoof?[[1.795,h+1.55,-2.2],[1.795,h-.8,-.58]]:[[2.98,h+1.52,.82],[2.9,h-.9,-1.62]],
    terrace:this.model.levels.closedRoof?[[2.74,floor+1.6,5.08],[1.13,floor+1.17,1.56]]:[[3.05,h+1.6,3.25],[-1.66,h+1.08,.32]],
    studio:this.model.levels.closedRoof?[[.68,h+1.6,2.1],[-.35,h+.85,-.8]]:[[-1.66,h+1.6,-1.7],[.48,h+1.05,3.78]],
    garden:[[4.1,1.58,8.35],[-.65,1.8,.1]]
   }[this.angle];
   c.target.set(...look);
   this.cam.position.set(...position);
  }else{
   const section=config.type==='saucer'?[1,.22,.07]:[.12,.28,1];
   let defaultView=this.angle==='volume'?[.54,1,.85]:directions[this.angle]??directions[config.type];
   if(this.angle==='section')defaultView=section;
   if(this.angle==='top'&&config.type==='court')defaultView=[.1,1,.05];
   if(this.angle==='services'){
    if(config.type==='saucer'&&this.model.levels.servicePath?.length){
     const [x,,z]=this.model.levels.servicePath[0];
     defaultView=[.85*x-.53*z,-.3,.53*x+.85*z];
    }else defaultView=[.64,.04,-1];
   }
   const dir=reset?vector(defaultView):this.cam.position.clone().sub(c.target);
   dir.normalize();
   if(config.type==='saucer'){
    target.z=.35;
    if(this.angle==='ascent'){target.x=-1;target.z=1.30}
   }
   if(this.angle==='section'&&config.type==='lookout')target.z=-1.42;
   if(this.angle==='stairs')target.x=2.41;
   if(this.angle==='yard')target.y=.78;
   if(this.angle==='living')target.y=config.height+.72;
   this.cam.position.copy(target).addScaledVector(dir,18);
   this.cam.lookAt(target);this.cam.updateMatrixWorld();
   const right=new T.Vector3().setFromMatrixColumn(this.cam.matrixWorld,0);
   const up=new T.Vector3().setFromMatrixColumn(this.cam.matrixWorld,1);
   const y=Math.tan(this.cam.fov*Math.PI/360),x=y*Math.max(.1,this.cam.aspect);
   const fill=Math.max(.54,Math.min(.78,1-112/Math.max(1,this.c.clientHeight)));
   let d=1;
   const p=new T.Vector3();
   for(const mesh of this.built.group.children){
    const attr=mesh.geometry.attributes.position;
    for(let i=0;i<attr.count;i++){
     p.fromBufferAttribute(attr,i);
     if(this.plane&&this.plane.distanceToPoint(p)<0)continue;
     p.sub(target);
     d=Math.max(d,p.dot(dir)+Math.max(Math.abs(p.dot(right))/(x*.89),Math.abs(p.dot(up))/(y*fill)));
    }
   }
   c.target.copy(target);
   this.cam.position.copy(target).addScaledVector(dir,d);
   if(this.angle==='street')this.cam.position.y=1.62;
  }
  c.update();this.draw();
 }
 pick(x,y){
  if(this.walk)return;
  this.ray.setFromCamera({x,y},this.scaleView?this.elevation:this.cam);
  const objects=this.built.group.children.filter(o=>o.visible&&o.name!=='seams');
  const hit=this.ray.intersectObjects(objects,false).find(h=>!this.plane||this.plane.distanceToPoint(h.point)>=0);
  if(!hit)return;
  const i=hit.object.geometry.userData.scultaCuts.findIndex(end=>end>hit.faceIndex*3);
  return hit.object.userData.parts[i];
 }
 highlight(part){
  if(this.selection){this.scene.remove(this.selection);this.selection.geometry.dispose();this.selection=null;if(!part)this.draw()}
  if(!part)return;
  const mesh=this.built.layers[layerOf(part)],index=mesh.userData.parts.indexOf(part);
  if(index<0||!mesh.visible)return;
  const cuts=mesh.geometry.userData.scultaCuts;
  const start=index?cuts[index-1]:0;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(mesh.geometry.attributes.position.array.slice(start*3,cuts[index]*3),3));
  geometry.computeVertexNormals();
  this.chosen.polygonOffset=true;this.chosen.polygonOffsetFactor=-2;this.chosen.polygonOffsetUnits=-4;
  this.selection=new T.Mesh(geometry,this.chosen);
  this.selection.renderOrder=3;
  this.scene.add(this.selection);
  this.draw();
 }
 draw(){
  if(!this.model)return;
  this.grid.visible=this.shadowGround.visible=this.contact.visible=this.cam.position.y>0;
  const site=this.clearing;
  const show=this.skin&&!this.scaleView&&this.cam.position.y>0&&!['services','drain'].includes(this.angle);
  if(show&&!site&&!this.ticket)this.landscape(this.time);
  if(site){
   site.sky.visible=show;
   this.scene.fog=show?site.fog:null;
   this.scene.environment=show?site.reflection:this.studio;
   if(show){
    this.grid.visible=this.shadowGround.visible=false;
    if(site.refresh(this.plot,null,this.cam,false,this))this.r.shadowMap.needsUpdate=true;
    if(this.model.config.type==='lookout'&&this.graded!==site.ground.geometry){
     this.graded=site.ground.geometry;gradeLookout(this.graded);
    }
   }
   const key=show?this.time:'frame';
   if(this.lightKey!==key){
    this.lightKey=key;
    lightScene(this,key);
    this.rim.intensity=show?(key==='night'?.18:.65):1.4;
   }
  }
  if(this.scaleView){
   const ratio=this.cam.aspect,zoom=this.cam.position.distanceTo(this.controls.target)/26;
   const h=Math.max(6.48,7.6/ratio)*zoom;
   const ortho=this.elevation??=new T.OrthographicCamera(-1,1,1,-1,.01,180);
   Object.assign(ortho,{left:-h*ratio,right:h*ratio,top:h,bottom:-h});
   ortho.position.copy(this.cam.position);ortho.quaternion.copy(this.cam.quaternion);
   ortho.updateProjectionMatrix();
   this.r.render(this.scene,ortho);
  }else this.r.render(this.scene,this.cam);
 }
}
