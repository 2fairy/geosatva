import * as T from 'three';
import {OrbitControls} from '../node_modules/three/examples/jsm/controls/OrbitControls.js';
const v=p=>new T.Vector3(...p).multiplyScalar(.001);
function timber(){
 const c=document.createElement('canvas');c.width=512;c.height=64;const g=c.getContext('2d');g.fillStyle='#e3be8c';g.fillRect(0,0,512,64);
 let seed=1271;const rand=()=>(seed=seed*16807%2147483647)/2147483647;
 for(let i=0;i<220;i++){const y=rand()*65,x=rand()*510,w=15+rand()*200;g.strokeStyle=rand()>.45?'rgba(105,65,31,.18)':'rgba(255,244,209,.27)';g.lineWidth=.25+rand()*.65;g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+w*.4,y+1.4,x+w*.7,y-1,x+w,y);g.stroke()}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;return t;
}
function solid(b){
 const p=b.verts.map(v),g=new T.BufferGeometry(),positions=[],uv=[];
 for(const face of [[3,2,1,0],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]){
 for(const i of (b.mirrored?[0,2,1,0,3,2]:[0,1,2,0,2,3])){const k=face[i];positions.push(...p[k].toArray());
 uv.push(p[k].clone().sub(p[0]).dot(new T.Vector3(...b.u))*.9,((k===2||k===3||k===6||k===7)?1:0)+(k>=4?.37:0))}}
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}
export class Stage{
 constructor(canvas,select,move,textureFactory=timber){
 this.select=select;this.move=move;this.c=canvas;this.r=new T.WebGLRenderer({canvas,antialias:true,alpha:true});this.r.setPixelRatio(Math.min(devicePixelRatio,this.orbitChanged?1:2));this.r.shadowMap.enabled=true;this.r.shadowMap.type=T.PCFSoftShadowMap;
 this.scene=new T.Scene();this.cam=new T.PerspectiveCamera(36,1,.04,180);this.controls=new OrbitControls(this.cam,canvas);this.controls.enablePan=false;this.controls.maxPolarAngle=Math.PI*.495;this.controls.minDistance=.5;this.controls.maxDistance=60;this.controls.addEventListener('change',()=>this.orbitChanged?this.orbitChanged():this.draw());this.mode='frame';
 this.sky=new T.HemisphereLight(0xfff6e1,0xa0b9ac,2.0);this.scene.add(this.sky);const sun=this.sun=new T.DirectionalLight(0xffe6c6,2.4);sun.position.set(-5,12,8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,far:45});sun.shadow.normalBias=.009;sun.shadow.bias=-.0002;this.scene.add(sun);
 const grid=this.grid=new T.GridHelper(40,80,0x829589,0x829589);grid.position.y=-.018;grid.material.transparent=true;grid.material.opacity=.19;this.scene.add(grid);
 const sh=this.shadowGround=new T.Mesh(new T.PlaneGeometry(60,60),new T.ShadowMaterial({opacity:.22}));sh.rotation.x=-Math.PI/2;sh.position.y=-.021;sh.receiveShadow=true;this.scene.add(sh);
 this.wood=[0xffffff,0xefdfca,0xf6e8d2,0xf7dec8].map(color=>new T.MeshStandardMaterial({color,map:this.texture??=textureFactory(),roughness:.9}));this.chosen=new T.MeshStandardMaterial({color:0xff870e,emissive:0x912800,emissiveIntensity:.3,roughness:.8});
 this.floorMat=new T.MeshStandardMaterial({color:0x7f8273,roughness:.95,side:T.DoubleSide});
 this.dimMat=new T.LineBasicMaterial({color:0xadc2ae,transparent:true,opacity:.72});this.warnMat=new T.LineBasicMaterial({color:0xff9078});this.ray=new T.Raycaster();this.fixedMat=new T.MeshStandardMaterial({color:0x28c5bd});this.clashMat=new T.MeshStandardMaterial({color:0xde715c});this.guideMat=new T.MeshBasicMaterial({color:0xd9a8ff,depthTest:true});
 const loc=e=>[e.clientX,e.clientY];let down=null;
 canvas.addEventListener('pointerdown',e=>{down=e.isPrimary&&e.button===0?loc(e):null});
 canvas.addEventListener('pointermove',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)down=null});
 canvas.addEventListener('pointercancel',()=>down=null);
 canvas.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5){down=null;return}down=null;const r=canvas.getBoundingClientRect();const hit=this.pick(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);if(hit)this.select(hit)});
 // The ground-plane intersection tracks the pointer without changing the camera.
 const ground=new T.Plane(new T.Vector3(0,1,0),0),groundAt=e=>{const r=canvas.getBoundingClientRect();this.ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},this.cam);return this.ray.ray.intersectPlane(ground,new T.Vector3())};
 let drag=null;const restore=()=>{if(drag)for(const [obj,p] of drag.objects)obj.position.copy(p);drag=null;canvas.classList.remove('dragging')};
 this.cancelDrag=restore;
 canvas.addEventListener('pointerdown',e=>{if(!this.dragPlan||e.button!==0||drag)return;e.stopImmediatePropagation();const start=groundAt(e);if(!start)return;
 const objects=this.group.children.filter(o=>o.userData.owner===this.part.pose.id).map(o=>[o,o.position.clone()]);drag={id:e.pointerId,start,objects};canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging')},true);
 canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const p=groundAt(e);if(!p)return;const d=p.sub(drag.start);for(const [obj,base] of drag.objects)obj.position.copy(base).add(d);this.r.render(this.scene,this.cam)},true);
 canvas.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;e.stopImmediatePropagation();const p=groundAt(e),d=p?.sub(drag.start);restore();if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);if(d)this.move(d.x*1000,d.z*1000);else this.draw()},true);
 canvas.addEventListener('lostpointercapture',()=>{if(drag){restore();this.draw()}});canvas.addEventListener('pointercancel',()=>{restore();this.draw()},true);
 this.ro=new ResizeObserver(()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();if(this.model)this.fit(false)});this.ro.observe(canvas);
 }
 pick(x,y){this.ray.setFromCamera({x,y},this.cam);const hit=this.ray.intersectObjects([...this.meshes.filter(m=>m.visible),...this.floorMeshes],false)[0];return hit?.object.userData.board}
 line(points,mat){const o=new T.Line(new T.BufferGeometry().setFromPoints(points),mat);this.group.add(o);return o}
 load(m,s,activePart){
 this.part=activePart;
 this.model=m;this.s=s;if(this.group){this.scene.remove(this.group);this.group.traverse(o=>o.geometry?.dispose())}this.group=new T.Group();this.scene.add(this.group);this.meshes=[];this.invalid=[];this.floorMeshes=[];
 for(const b of m.boards){const mat=this.wood[(Number(b.face.id.split('М').pop())+b.index)%4],o=new T.Mesh(solid(b),mat);o.userData={owner:b.dome,board:b,base:m.hitIds.has(b.uid)?this.clashMat:mat};o.castShadow=o.receiveShadow=true;this.group.add(o);this.meshes.push(o)}
 for(const f of m.panels.filter(f=>!f.valid)){const o=this.line([...f.p,f.p[0]].map(v),this.warnMat);o.userData.face=f;o.userData.owner=f.dome;this.invalid.push(o)}
 for(const [pi,polygon] of m.floors.entries()){const pts=polygon.map(v),arr=[];for(const tri of T.ShapeUtils.triangulateShape(pts.map(p=>new T.Vector2(p.x,p.z)),[]))for(const i of tri.slice().reverse())arr.push(...pts[i].toArray());
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(arr,3));geo.computeVertexNormals();const floor=new T.Mesh(geo,this.floorMat);floor.userData.owner=m.parts[pi].pose.id;floor.position.y=-.012;floor.receiveShadow=true;this.group.add(floor);this.floorMeshes.push(floor)}
 // A dashed survey axis and two rings distinguish optional post studies from timber.
 for(const post of m.posts||[]){
 const h=post.top[1]/1000,x=post.top[0]/1000,z=post.top[2]/1000,guide=new T.Group();guide.userData.owner=post.id;guide.position.set(x,0,z);this.group.add(guide);
 const count=Math.max(2,Math.min(40,Math.ceil(h/.26))),pitch=h/count;
 for(let i=0;i<count;i++){const dash=new T.Mesh(new T.CylinderGeometry(.012,.012,pitch*.58,6),this.guideMat);dash.position.y=(i+.5)*pitch;guide.add(dash)}
 for(const y of [0,h]){const ring=new T.Mesh(new T.TorusGeometry(.065,.009,6,24),this.guideMat);ring.rotation.x=Math.PI/2;ring.position.y=y+.002;guide.add(ring)}
 }
 const z=m.bounds[2][1]/1000+.38,lo=m.bounds[0][0]/1000,hi=m.bounds[0][1]/1000;this.widthTag=new T.Vector3((lo+hi)/2,.01,z+.05);this.line([new T.Vector3(lo,.035,z),new T.Vector3(hi,.035,z)],this.dimMat);
 for(const a of [lo,hi])this.line([new T.Vector3(a,.035,z-.08),new T.Vector3(a,.035,z+.08)],this.dimMat);
 this.applyView();this.fit(!this.started);this.started=true;
 }
 applyView(){for(const o of this.meshes)o.visible=this.mode!=='section'||o.userData.board.face.sectionVisible;for(const o of this.invalid)o.visible=this.mode!=='section'||o.userData.face.sectionVisible}
 setDrag(on){this.cancelDrag?.();this.dragPlan=on;this.controls.enabled=!on;this.c.classList.toggle('drag-plan',on);this.draw()}
 setMode(mode){if(mode!=='plan'&&this.dragPlan)this.setDrag(false);this.mode=mode;this.applyView();this.fit(true)}
 fit(reset){
 const c=this.controls;
 if(this.mode==='inside'){const eye=Math.min(1.65,this.part.dim.h*.53);const target=new T.Vector3(this.part.pose.x/1000,eye,this.part.pose.z/1000),dir=reset?new T.Vector3(.26,-.32,1).normalize():this.cam.position.clone().sub(c.target).normalize();this.cam.fov=78;this.cam.updateProjectionMatrix();c.minDistance=.12;c.maxDistance=.12;c.minPolarAngle=.12;c.maxPolarAngle=Math.PI-.12;c.target.copy(target);this.cam.position.copy(target).addScaledVector(dir,.12);c.update();this.draw();return}
 this.cam.fov=36;this.cam.updateProjectionMatrix();c.minDistance=.5;c.maxDistance=Math.max(60,this.s.w*4,this.s.l*4);this.cam.far=c.maxDistance*3;c.minPolarAngle=.001;c.maxPolarAngle=this.mode==='plan'?.001:Math.PI*.495;const target=new T.Vector3(this.model.center[0]/1000,this.s.h*.4,this.model.center[2]/1000),dir=reset?(this.mode==='plan'?new T.Vector3(0,1,.001):this.mode==='section'?new T.Vector3(.35,.38,1):new T.Vector3(.78,.48,1)):this.cam.position.clone().sub(c.target);dir.normalize();
 c.target.copy(target);this.cam.position.copy(target).addScaledVector(dir,14);this.cam.lookAt(target);this.cam.updateMatrixWorld();const right=new T.Vector3().setFromMatrixColumn(this.cam.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(this.cam.matrixWorld,1);
 const Y=Math.tan(this.cam.fov*Math.PI/360),X=Y*this.cam.aspect;let d=1;
 for(const p of [...this.model.panels.flatMap(f=>f.p.map(v)),this.widthTag]){const a=p.clone().sub(target);d=Math.max(d,a.dot(dir)+Math.max(Math.abs(a.dot(right))/(X*.90),Math.abs(a.dot(up))/(Y*.81)))}
 this.cam.updateProjectionMatrix();this.cam.position.copy(target).addScaledVector(dir,d);c.update();this.draw()
 }
 preferred(id){this.cam.updateMatrixWorld();const points=this.meshes.filter(o=>o.visible&&o.userData.board.dome===id&&!o.userData.board.ground).map(o=>{const b=o.userData.board,p=v(b.center).project(this.cam);const A=v(b.verts[4]).project(this.cam),B=v(b.verts[5]).project(this.cam),len=Math.hypot((A.x-B.x)*this.cam.aspect,A.y-B.y);const front=new T.Vector3(...b.face.n).dot(this.cam.position.clone().sub(v(b.center)).normalize());return {p,b,score:(p.x-.15)**2+(p.y-.06)**2+Math.max(0,.27-len)*6+Math.max(0,.5-front)*2}}).sort((a,b)=>a.score-b.score);for(const {p,b} of points){if(this.pick(p.x,p.y)?.uid===b.uid)return b}return this.meshes.find(o=>o.visible&&o.userData.board.dome===id)?.userData.board}
 active(b,anchor){this.b=b;for(const o of this.meshes)o.material=o.userData.board===b?this.chosen:o.userData.board.uid===anchor?this.fixedMat:o.userData.base;this.draw()}
 zoom(factor){if(this.mode==='inside'){this.cam.fov=T.MathUtils.clamp(this.cam.fov*factor,38,100);this.cam.updateProjectionMatrix();this.draw();return}const c=this.controls,offset=this.cam.position.clone().sub(c.target);offset.setLength(T.MathUtils.clamp(offset.length()*factor,.5,c.maxDistance));this.cam.position.copy(c.target).add(offset);c.update();this.draw()}
 turn(){const c=this.controls,offset=this.cam.position.clone().sub(c.target).applyAxisAngle(new T.Vector3(0,1,0),Math.PI/6);this.cam.position.copy(c.target).add(offset);c.update();this.draw()}
 draw(){if(!this.model)return;this.r.render(this.scene,this.cam);const tags=document.querySelector('#tags');tags.replaceChildren();if(this.dragPlan)return;
 const tag=(v,str,cl)=>{const p=v.clone().project(this.cam);if(p.z<0||p.z>1||Math.abs(p.x)>.98||Math.abs(p.y)>.9)return;const t=document.createElement('span');t.className='tag '+cl;t.textContent=str;t.style.left=(p.x+1)*50+'%';t.style.top=(1-p.y)*50+'%';tags.append(t)};
 for(const post of this.model.posts||[]){const p=v(post.top);p.y*=.44;tag(p,'Опора К'+post.id,'post-tag')}
 if(this.mode!=='inside')tag(this.widthTag,this.s.w.toLocaleString('ru',{maximumFractionDigits:2})+' м','');if(this.b&&this.meshes.find(o=>o.userData.board===this.b)?.visible){const p=v(this.b.center).project(this.cam);if(this.pick(p.x,p.y)?.uid===this.b.uid)for(const [i,l] of [[4,'A'],[5,'B']])tag(v(this.b.verts[i]),l,'end')}
 }
}
