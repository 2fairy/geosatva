import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {dressRoom} from '../src/hd6-surfaces.js';
import {roomSunBands,roomShadows} from '../src/room-shadows.js';

test('only the room sun uses depth-weighted filtering on the original packed shadow map',()=>{
 const group=new T.Group();
 const seat=new T.Mesh(new T.BoxGeometry(.61,.24,.63),new T.MeshStandardMaterial());
 seat.userData.finish='FABRIC';
 group.add(seat);
 const finish=dressRoom(group);
 try{
  const shader={...T.ShaderLib.standard,uniforms:{}};
  seat.material.onBeforeCompile(shader);
  assert.ok(shader.fragmentShader.includes('roomSunShadow( directionalShadowMap[ i ]'));
  assert.ok(shader.fragmentShader.includes('getShadow( spotShadowMap[ i ]'));
  assert.ok(shader.fragmentShader.includes('getPointShadow( pointShadowMap[ i ]'));
  assert.match(shader.fragmentShader,/#define roomSunShadow getShadow/);
  assert.match(shader.fragmentShader,/unpackRGBAToDepth/);
  assert.match(shader.vertexShader,/directionalShadowMatrix\[ 0 \]/);
  assert.ok(!T.ShaderChunk.lights_fragment_begin.includes('roomSunShadow'));
  assert.equal(seat.material.customProgramCacheKey(),'hd6:FABRIC');
  assert.deepEqual(Object.keys(shader.uniforms).sort(),['roomAxis','roomField','roomOrigin','roomSize','roomTile']);
 }finally{
  finish.dispose();seat.geometry.dispose();seat.material.dispose();
 }
});

test('shadow rows recover the actual orthographic scale for both room and site, including zoom',()=>{
 const shader={...T.ShaderLib.standard};
 roomShadows(shader);
 assert.match(shader.vertexShader,/transpose\(mat3\(directionalShadowMatrix/);
 assert.match(shader.vertexShader,/length\(roomProjection\[0\]\),length\(roomProjection\[1\]\)/);
 assert.match(shader.vertexShader,/1\.\/max\(1e-8,length\(roomProjection\[2\]\)\)/);
 const sun=new T.DirectionalLight();
 for(const [w,h,near,far,zoom,x,y,z] of [[28,28,.5,45,1,-10,9,-7],[12,14,.1,36,1.3,1,7,3]]){
  const c=sun.shadow.camera;
  Object.assign(c,{left:-w/2,right:w/2,top:h/2,bottom:-h/2,near,far,zoom});
  c.updateProjectionMatrix();sun.position.set(x,y,z);sun.updateMatrixWorld(true);
  sun.target.position.set(.9,1,-.77);sun.target.updateMatrixWorld(true);
  sun.shadow.updateMatrices(sun);
  const e=sun.shadow.matrix.elements;
  const length=i=>Math.hypot(e[i],e[i+4],e[i+8]);
  assert.ok(Math.abs(length(0)-zoom/w)<1e-10);
  assert.ok(Math.abs(length(1)-zoom/h)<1e-10);
  assert.ok(Math.abs(1/length(2)-(far-near))<1e-10);
 }
 sun.dispose();
});

// Project a row of loft slats onto an RGBA nearest-sampled orthographic
// shadow map. Compare the spatial variation of blocked sunlight at full
// spread to Three r180's original 17 PCF comparisons along the same line.
function profile(size,offsets,width,pitch){
 const pixel=28/size,N=768;
 let sum=0,squares=0;
 for(let i=0;i<N;i++){
  let blocked=0;
  for(const x of offsets){
   const sample=(Math.floor((i*.0007+x)/pixel)+.5)*pixel/pitch;
   if(Math.abs(sample-Math.round(sample))*pitch<width/2)blocked++;
  }
  const shadow=blocked/offsets.length;
  sum+=shadow;squares+=shadow*shadow;
 }
 return {mean:sum/N,contrast:Math.sqrt(squares/N-(sum/N)**2)};
}

test('the 14 mm screen casts a softer pattern at 3.2 m without brightening away its shadow',()=>{
 const {contact,middle,distant,small,wide}=roomSunBands;
 assert.ok(contact>=.15&&contact<middle&&middle<distant&&distant<=3.17);
 assert.ok(small.radius<wide.radius);
 assert.ok(4+2*(small.rows.length+wide.rows.length)<=32);
 const {rows,radius}=wide,n=rows.length;
 const columns=rows.flatMap((_,i)=>[-1,1].map(s=>s*radius*(2*i+1)/(2*n)));
 const vertical=rows.flatMap(y=>[y,-y].map(v=>radius*v/(2*n)));
 assert.deepEqual(columns.toSorted((a,b)=>a-b),vertical.toSorted((a,b)=>a-b));
 const x=7/Math.sqrt(149),z=10/Math.sqrt(149);
 for(const size of [1280,2048,4096]){
  const stock=[-1,0,1,-.5,0,.5,-1,-.5,0,.5,1,-.5,0,.5,-1,0,1].map(i=>i*2.4*28/size);
  for(const [width,pitch] of [[.014,.067],[x*.014+z*.019,x*.072],[z*.014+x*.019,z*.072]]){
   const a=profile(size,stock,width,pitch),b=profile(size,columns,width,pitch);
   assert.ok(b.contrast<a.contrast*.82);
   assert.ok(Math.abs(a.mean-b.mean)<.025);
  }
 }
});

// Depth kernels of different radii are not a partition of unity at
// silhouettes. Even with all samples blocked the medium footprint can
// see the far wall while the broad footprint sees a closer slat.
test('a solid wall cannot transmit light across a change in blocker depth',()=>{
 const shader={...T.ShaderLib.standard};
 roomShadows(shader);
 const stub=shader.fragmentShader;
 assert.match(stub,/roomOpen=dot\(step\(gap,vec4\(0\.\)\)/);
 assert.equal(stub.match(/roomOpen\+=/g)?.length,2);
 assert.match(stub,/max\(blocked,1\.-roomOpen\)/);
 const {wide,small}=roomSunBands;
 // The physical constraint costs no additional depth lookups.
 assert.equal(stub.match(/roomGap\(depthMap,/g)?.length,8);
 assert.equal(4+2*(small.rows.length+wide.rows.length),32);
});
