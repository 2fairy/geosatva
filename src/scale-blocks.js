import {language,tr} from './locale.js';
import * as T from 'three';

const height = .6;
function label(width, size) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(new T.SpriteMaterial({map, depthWrite:false, toneMapped:false}));
  sprite.scale.set(size * width / 96, size, 1);
  sprite.renderOrder = 5;
  function write(text) {
    ctx.clearRect(0,0,width,96);
    ctx.fillStyle = '#272727';
    ctx.beginPath();
    ctx.roundRect(3,3,width-6,90,24);
    ctx.fill();
    ctx.font = '600 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'white';
    ctx.fillText(text,width/2,50);
    map.needsUpdate = true;
  }
  return {sprite,write};
}

// Scene-only references share their geometry and textures across frame updates.
export function scaleBlocks(stage) {
  const group = new T.Group();
  stage.scene.add(group);
  const box = new T.BoxGeometry(2,height,2);
  const edges = new T.EdgesGeometry(box);
  const fill = new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.14,depthWrite:false});
  const stroke = new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.87,depthWrite:false});
  const size = label(168,.24);
  size.write('2'+tr(' м'));
  const clearance = label(256,.24);
  const line = new T.Line(new T.BufferGeometry().setFromPoints([
    new T.Vector3(),new T.Vector3(0,1,0)
  ]),stroke);
  const ray = new T.Raycaster();
  const up = new T.Vector3(0,1,0);
  const targets = [];
  let active;
  function hover(block) {
    if (active===block) return;
    active=block;
    line.visible=clearance.sprite.visible=false;
    if (block) {
      const start=block.position.clone();
      start.y+=height/2;
      ray.set(start,up);
      const roof=ray.intersectObjects(stage.candidates.filter(o=>o.userData.id!=null),false)[0];
      if (roof && roof.distance>.03) {
        line.position.copy(start);
        line.scale.y=roof.distance;
        clearance.sprite.position.copy(start).addScaledVector(up,roof.distance/2);
        clearance.write(roof.distance.toFixed(2).replace('.',language==='ru'?',':'.')+tr(' м'));
        line.visible=clearance.sprite.visible=true;
      }
    }
    stage.draw();
  }
  stage.c.addEventListener('pointermove',e=>{
    if (e.buttons || stage.portTool || !group.visible) return hover(null);
    const bounds=stage.c.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-bounds.left)/bounds.width-1,y:1-2*(e.clientY-bounds.top)/bounds.height},stage.cam);
    const hit=ray.intersectObjects(targets,false)[0];
    if (hit && stage.filled) {
      const front=ray.intersectObjects(stage.candidates,false).find(h=>!stage.cutaway || stage.sectionPlane.distanceToPoint(h.point)>=0);
      if (front && front.distance<hit.distance) return hover(null);
    }
    hover(hit?.object??null);
  });
  stage.c.addEventListener('pointerleave',()=>hover(null));
  stage.controls.addEventListener('start',()=>hover(null));
  function update(parts) {
    group.clear();
    targets.length=0;
    active=null;
    line.visible=clearance.sprite.visible=false;
    group.add(line,clearance.sprite);
    for (const part of parts) {
      if(part.dir==='top')continue;
      const {x,z}=part.standingArea??part;
      const y=part.y;
      const block=new T.Mesh(box,fill);
      block.position.set(x,y+height/2,z);
      block.renderOrder=2;
      const outline=new T.LineSegments(edges,stroke);
      outline.renderOrder=3;
      const caption=size.sprite.clone();
      caption.position.y=height/2+.02;
      block.add(outline,caption);
      group.add(block);
      targets.push(block);
    }
  }
  function localize(){
    size.write('2'+tr(' м'));
    hover(null);
    stage.draw();
  }
  return {group,update,localize};
}
