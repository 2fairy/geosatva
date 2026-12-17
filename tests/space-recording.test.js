import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Matrix4,Vector3} from 'three';
import {cultureModule} from '../src/space-culture.js';

const sizes={console:[2.36,1.94],drums:[2.02,1.88],vocal:[1.72,1.56]};
const close=(a,b)=>Math.abs(a-b)<1e-5;

function measure(role,style,seed){
 const [w,d]=sizes[role],h=1.93;
 const model=cultureModule({kind:'station',purpose:'music',role,w,d,h,style,seed,index:1});
 const limits=new Box3(new Vector3(-w/2,0,-d/2),new Vector3(w/2,h,d/2)).expandByScalar(1e-6);
 const parts=[],bounds=new Box3(),matrix=new Matrix4();
 let triangles=0;
 try{
  assert.ok(model.children.length<=15);
  for(const mesh of model.children){
   const g=mesh.geometry;
   assert.match(g.name,/^Sculta · /);
   assert.ok(mesh.isInstancedMesh);
   g.computeBoundingBox();
   triangles+=mesh.count*(g.index?.count??g.attributes.position.count)/3;
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);
    assert.ok(matrix.determinant()>0);
    const piece=g.boundingBox.clone().applyMatrix4(matrix);
    assert.ok(limits.containsBox(piece),JSON.stringify({role,name:g.name,i,piece}));
    bounds.union(piece);
    const [x,y,z]=new Vector3().setFromMatrixPosition(matrix).toArray();
    const [sx,sy,sz]=new Vector3().setFromMatrixScale(matrix).toArray();
    parts.push({shape:g.name.split(' · ').at(-1),x,y,z,sx,sy,sz,piece});
   }
  }
  assert.ok(triangles<=35000,role+' '+triangles);
  assert.ok(close(bounds.min.y,0)&&bounds.max.y>=1.55);
  assert.ok(bounds.max.x-bounds.min.x>=.8*w);
  assert.ok(bounds.max.z-bounds.min.z>=.75*d);
  return parts;
 }finally{
  for(const m of model.children){m.dispose();m.geometry.dispose();m.material.dispose()}
 }
}

for(const role of Object.keys(sizes))test('recording · '+role+' fits the minimum bay in either finish',()=>{
 for(const style of ['capsule','honeycomb'])for(const seed of [0,57])measure(role,style,seed);
});

test('one mix position has 24 clear channel strips, paired monitors and 49 exposed MIDI keys',()=>{
 const parts=measure('console','capsule',1);
 const woofers=parts.filter(p=>p.shape==='capsuleRim'&&close(p.sx,.098)&&p.y>1);
 assert.equal(woofers.length,2);
 const [a,b]=woofers;
 assert.ok(close(a.x,-b.x)&&close(a.y,b.y)&&close(a.z,b.z));
 assert.ok(Math.abs(a.x-b.x)>1.3);
 const faders=parts.filter(p=>close(p.sx,.033)&&close(p.sy,.019)&&close(p.sz,.027));
 const meters=parts.filter(p=>close(p.sx,.187)&&close(p.sy,.008)&&close(p.sz,.099));
 assert.equal(faders.length,24);
 assert.equal(meters.length,2);
 assert.ok(Math.max(...faders.map(p=>p.piece.max.x))<Math.min(...meters.map(p=>p.piece.min.x)));
 const keys=parts.filter(p=>p.shape==='stem'&&p.y>.63&&p.y<.74&&p.z>0&&p.sx<.025&&p.sz>.075);
 assert.equal(keys.length,49);
 const top=parts.find(p=>p.sx>2&&p.sy<.05);
 assert.ok(top&&keys.every(p=>p.piece.min.z>top.piece.max.z));
 assert.ok(!parts.some(p=>p.piece.max.y>1.55&&p.piece.min.x<.45&&p.piece.max.x>-.45));
});

test('kick faces the aisle and cymbal stands carry plates at multiple playing heights',()=>{
 const parts=measure('drums','capsule',7);
 const circles=parts.filter(p=>p.shape==='capsuleRim');
 const head=circles.find(p=>p.sx>.25&&p.sy<.02&&p.z>.42);
 assert.ok(head&&head.piece.max.z-head.piece.min.z<.02);
 const cymbals=circles.filter(p=>p.y>.9&&p.sx>=.16);
 assert.ok(cymbals.length>=4);
 assert.ok(Math.max(...cymbals.map(p=>p.y))-Math.min(...cymbals.map(p=>p.y))>.2);
});

test('vocal baffle wraps around the mic and leaves the singer side of the filter clear',()=>{
 const parts=measure('vocal','honeycomb',3);
 const panels=parts.filter(p=>p.shape==='upholstery'&&p.sy>1.3).sort((a,b)=>a.x-b.x);
 assert.ok(panels.length>=5);
 const centre=panels[Math.floor(panels.length/2)];
 assert.ok(panels[0].z>centre.z+.18&&panels.at(-1).z>centre.z+.18);
 const filter=parts.find(p=>p.shape==='capsuleRim'&&p.y>1.45&&p.sx>.07);
 assert.ok(filter&&filter.z>centre.z+.4);
 assert.ok(!parts.some(p=>p.piece.max.y>1.1&&Math.abs(p.x-filter.x)<.22&&p.z>filter.z+.03));
});
