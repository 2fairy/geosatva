import * as T from './three-runtime.js';
import {serviceModel} from './underfloor-model.js';
import {props} from './site-props.js';

export function serviceView(canvas,data){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,100);
 scene.add(new T.HemisphereLight(0xffffff,0xe5e5e5,2));
 const sun=new T.DirectionalLight(0xffffff,2.4);sun.position.set(-5,9,3);scene.add(sun);
 const {part,build}=props('Опоры и контур пола');
 for(const p of data.supports)part('stem',0x777a70,p.x,(p.top+p.bottom)/2,p.z,2*p.radius,p.top-p.bottom,2*p.radius);
 for(const ring of data.rings)ring.forEach(([x,z],i)=>{
  const [u,v]=ring.at(i-1);
  part('stock',0xb59164,(u+x)/2,-.12,(z+v)/2,.075,.15,Math.hypot(x-u,z-v),0,Math.atan2(x-u,z-v));
 });
 scene.add(build());
 const frame=props('Обвязка');
 for(const {a:[x,z],b:[u,v],top,bottom,width} of data.beams){
  frame.part('stem',0xa17f58,(x+u)/2,(top+bottom)/2,(z+v)/2,width,top-bottom,Math.hypot(x-u,z-v),0,Math.atan2(x-u,z-v));
 }
 const beams=frame.build();
 for(const mesh of beams.children){
  mesh.material.transparent=true;mesh.material.opacity=.32;mesh.material.depthWrite=false;
 }
 scene.add(beams);
 const parked=serviceModel(data),removed=serviceModel(data,true);
 scene.add(parked,removed);
 const bounds=new T.Box3().setFromObject(scene),center=bounds.getCenter(new T.Vector3());
 const span=bounds.getSize(new T.Vector3()).length();
 let yaw=.43;
 function draw(delta=0,extended=false){
  yaw+=delta;parked.visible=!extended;removed.visible=extended;
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);
  const dx=span*.50*Math.max(1,w/h*.61),dy=dx*h/w;
  Object.assign(camera,{left:-dx,right:dx,bottom:-dy,top:dy});
  camera.position.copy(center).add(new T.Vector3(Math.sin(yaw)*17,13,Math.cos(yaw)*17));
  camera.lookAt(center);camera.updateProjectionMatrix();renderer.render(scene,camera);
 }
 const observer=new ResizeObserver(()=>draw(0,removed.visible));removed.visible=false;observer.observe(canvas);
 return {draw,dispose(){
  observer.disconnect();scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();o.dispose?.()}});
  renderer.dispose();
 }};
}
