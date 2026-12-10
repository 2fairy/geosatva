// Procedural woodland subset of ЛЕС/les-v2/assets.js. All part transforms
// are baked before batching. No editor proxies, loaders or collision state.
import * as THREE from 'three';
import {buildReferenceNature,REFERENCE_NATURE_IDS} from './woods-reference-nature-assets.js';
import {surfaceTextureStyle,textureCoordinates} from './woods-reference-materials.js';
const FAMILY_IDS=['T01','T02','T03',...REFERENCE_NATURE_IDS];

export const MATERIAL_ROLES = Object.freeze({
  bark: { color: '#526a70', roughness: 0.94, metalness: 0 },
  barkPale: { color: '#a7b8b4', roughness: 0.94, metalness: 0 },
  deadWood: { color: '#657476', roughness: 0.98, metalness: 0 },
  foliage: { color: '#275463', roughness: 0.96, metalness: 0, side: 'double' },
  foliageDark: { color: '#1b4652', roughness: 0.98, metalness: 0, side: 'double' },
  foliageLight: { color: '#437c83', roughness: 0.93, metalness: 0, side: 'double' },
  barkRidge: { color: '#405764', roughness: 0.99, metalness: 0 },
  barkSilver: { color: '#a9c4c0', roughness: 0.92, metalness: 0 },
  barkScar: { color: '#243f4b', roughness: 1, metalness: 0, side: 'double' },
  foliagePine: { color: '#316674', roughness: 0.96, metalness: 0, side: 'double' },
  foliageFir: { color: '#295a6a', roughness: 0.98, metalness: 0, side: 'double' },
  foliageBirch: { color: '#4c858b', roughness: 0.96, metalness: 0, side: 'double' },
  foliageUnder: { color: '#142d39', roughness: 0.98, metalness: 0, side: 'double' },
  fernLeaf: { color: '#2f797c', roughness: 0.97, metalness: 0 },
  fernYoungLeaf: { color: '#4c8986', roughness: 0.97, metalness: 0 },
  fernMatureLeaf: { color: '#397e80', roughness: 0.97, metalness: 0 },
  fernUnder: { color: '#143540', roughness: 0.99, metalness: 0 },
  fernStem: { color: '#28616b', roughness: 0.99, metalness: 0 },
  fallenBark: { color: '#375d64', roughness: 0.99, metalness: 0 },
  woodHeart: { color: '#658181', roughness: 0.96, metalness: 0 },
  woodRings: { color: '#546d70', roughness: 0.96, metalness: 0 },
  reed: { color: '#5a7779', roughness: 0.98, metalness: 0, side: 'double' },
  berry: { color: '#698b94', roughness: 0.86, metalness: 0 },
  flower: { color: '#99aab0', roughness: 0.91, metalness: 0 },
  fungus: { color: '#657d80', roughness: 0.98, metalness: 0 },
  fungusUnder: { color: '#82969a', roughness: 0.99, metalness: 0 },
  stone: { color: '#566d76', roughness: 0.98, metalness: 0 },
  stonePale: { color: '#71868b', roughness: 0.97, metalness: 0 },
  stoneSlab: { color: '#59808c', roughness: 0.98, metalness: 0 },
  stoneChip: { color: '#54717d', roughness: 0.99, metalness: 0 },
  litter: { color: '#806b5b', roughness: 1, metalness: 0, side: 'double' },
});

const cache = new Map();

const radial = lod => [10, 7, 5][lod];
const sphereSegments = lod => [[12, 8], [9, 6], [6, 4]][lod];

function builder(lod) {
  const parts = [];
  function add(geometry, materialRole, position = [0, 0, 0], scale = [1, 1, 1], rotation = [0, 0, 0]) {
    parts.push({ geometry, materialRole, position, scale, rotation });
  }
  function ellipsoid(role, position, scale, detail = lod, rotation = [0, 0, 0]) {
    const [w, h] = sphereSegments(detail);
    add(new THREE.SphereGeometry(1, w, h), role, position, scale, rotation);
  }
  function cylinder(role, y, height, bottomRadius, topRadius, x = 0, z = 0, segments = radial(lod)) {
    add(new THREE.CylinderGeometry(topRadius, bottomRadius, height, segments, 1), role, [x, y, z]);
  }
  function cone(role, x, y, z, radius, height, segments = radial(lod)) {
    add(new THREE.ConeGeometry(radius, height, segments, 1), role, [x, y, z]);
  }
  function branch(role, a, b, bottomRadius, tipRadius = bottomRadius * 0.55) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), vector = to.clone().sub(from);
    if (vector.lengthSq() < 1e-9) return;
    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vector.clone().normalize());
    const euler = new THREE.Euler().setFromQuaternion(quaternion);
    const midpoint = from.clone().add(to).multiplyScalar(0.5);
    add(new THREE.CylinderGeometry(tipRadius, bottomRadius, vector.length(), radial(lod), 1), role,
      [midpoint.x, midpoint.y, midpoint.z], [1, 1, 1], [euler.x, euler.y, euler.z]);
  }
  function blade(role, position, length, width, bend, yaw = 0) {
    const divisions = lod === 2 ? 1 : lod === 1 ? 2 : 3;
    const vertices = [], indices = [];
    for (let i = 0; i <= divisions; i++) {
      const t = i / divisions, half = width * Math.sin(Math.PI * (0.12 + 0.88 * t)) * (1 - t * 0.82) / 2;
      const center = bend * t * t, y = length * t, thick = Math.max(0.002, width * 0.07 * (1 - t));
      vertices.push(center - half, y, -thick, center + half, y, -thick,
        center - half, y, thick, center + half, y, thick);
      if (i) {
        const p = (i - 1) * 4, q = i * 4;
        for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) indices.push(p + a, p + b, q + a, q + a, p + b, q + b);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    add(geometry, role, position, [1, 1, 1], [0, yaw, 0]);
  }
  function boulder(role, position, scale, faceted = false) {
    const geometry = new THREE.IcosahedronGeometry(1, faceted || lod === 2 ? 0 : 1);
    const points = geometry.getAttribute('position');
    if (!faceted) {
      for (let i = 0; i < points.count; i++) {
        const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
        const warp = 1 + 0.055 * Math.sin(4 * x + 2 * z) + 0.035 * Math.cos(5 * z - y);
        points.setXYZ(i, x * warp, y * warp, z * warp);
      }
      points.needsUpdate = true; geometry.computeVertexNormals();
    }
    add(geometry, role, position, scale);
  }
  function curvedTaper(role, points, rootRadius, tipRadius) {
    const path = new THREE.CubicBezierCurve3(...points.map(p => new THREE.Vector3(...p)));
    const rings = lod === 0 ? 9 : lod === 1 ? 7 : 5, sides = lod === 0 ? 12 : lod === 1 ? 9 : 7;
    const vertices = [], indices = [], up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= rings; i++) {
      const t = i / rings, center = path.getPoint(t), tangent = path.getTangent(t).normalize();
      const orient = new THREE.Quaternion().setFromUnitVectors(up, tangent);
      const radius = rootRadius * (1 - t) ** 1.15 + tipRadius * t;
      for (let j = 0; j < sides; j++) {
        const a = j / sides * Math.PI * 2;
        const offset = new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius).applyQuaternion(orient);
        vertices.push(center.x + offset.x, center.y + offset.y, center.z + offset.z);
        if (i < rings) {
          const n = i * sides + j, next = i * sides + (j + 1) % sides;
          indices.push(n, n + sides, next, next, n + sides, next + sides);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    add(geometry, role);
  }
  function flatFaces(role, faces) {
    const positions=[], normals=[];
    for(const face of faces){
      if(face.length<3)continue;
      const a=new THREE.Vector3(...face[0]),b=new THREE.Vector3(...face[1]),c=new THREE.Vector3(...face[2]);
      const normal=b.sub(a).cross(c.sub(a)).normalize();
      for(let i=1;i<face.length-1;i++)for(const p of [face[0],face[i],face[i+1]]){
        positions.push(...p);normals.push(normal.x,normal.y,normal.z);
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    add(geometry,role);
  }
  function lowpolyTaper(role, points, rootRadius, tipRadius, rootFlare=false) {
    const curve=new THREE.CubicBezierCurve3(...points.map(p=>new THREE.Vector3(...p)));
    const sides=lod===0?8:lod===1?7:5, segments=lod===0?5:lod===1?4:3;
    const up=new THREE.Vector3(0,1,0),rings=[];
    for(let i=0;i<=segments;i++){
      const t=i/segments,center=curve.getPoint(t),tangent=curve.getTangent(t).normalize();
      const orient=new THREE.Quaternion().setFromUnitVectors(up,tangent),radius=rootRadius*(1-t)+tipRadius*t;
      const ring=[];for(let j=0;j<sides;j++){
        const angle=2*Math.PI*j/sides;
        const foot=rootFlare && i===0 ? 1.10+.26*(.5+.5*Math.cos(3*angle+.4)) : 1;
        const offset=new THREE.Vector3(Math.cos(angle)*radius*foot,0,Math.sin(angle)*radius*foot).applyQuaternion(orient);
        ring.push(center.clone().add(offset).toArray());
      }rings.push(ring);
    }
    const faces=[];for(let i=0;i<segments;i++)for(let j=0;j<sides;j++)
      faces.push([rings[i][j],rings[i+1][j],rings[i+1][(j+1)%sides],rings[i][(j+1)%sides]]);
    faces.push([...rings[0]].reverse(),rings.at(-1));
    flatFaces(role,faces);
    return rings;
  }
  function lowpolyCrown(role, {x=0,z=0,bottom,height,rx,rz,rotation=0,sides=10,profile=0,undersideRole}) {
    // Preserve contour directions across LOD and simplify the vertical profile.
    sides=Math.max(sides,lod===0?12:lod===1?10:8);
    const pattern=[1,1.18,.89,1.07,.82,1.13,.94,1.2,.86,1.04];
    bottom-=height*.12;height*=1.12;
    const ring=(level,shrink,offset=0)=>Array.from({length:sides},(_,j)=>{
      const angle=rotation+j*2*Math.PI/sides,shape=1+(pattern[(j+profile+10)%10]-1)*.55;
      const rise=(j%3===0?.065:j%4===0?-.045:0)*height;
      return [x+Math.cos(angle)*rx*shape*shrink+offset*rx,bottom+height*level+rise,z+Math.sin(angle)*rz*shape*shrink-offset*.4*rz];
    });
    const lower=ring(0,.78),shoulder=ring(.24,1),upper=ring(.68,.88,.04),crest=ring(.92,.44,.08);
    const underside=[x,bottom-.025*height,z],peak=[x+.07*rx,bottom+height,z-.05*rz],faces=[],lowerFaces=undersideRole?[]:faces;
    for(let j=0;j<sides;j++){
      const next=(j+1)%sides;
      lowerFaces.push([underside,lower[j],lower[next]]);
      faces.push([lower[j],shoulder[j],shoulder[next],lower[next]]);
      const rings = lod === 0 ? [shoulder, upper, crest] : [shoulder, crest];
      for (let i = 1; i < rings.length; i++) {
        const a = rings[i - 1], b = rings[i];
        faces.push([a[j], b[j], b[next], a[next]]);
      }
      const top = rings.at(-1);
      faces.push([top[j], peak, top[next]]);
    }
    flatFaces(role,faces);
    if(undersideRole)flatFaces(undersideRole,lowerFaces);
  }
  function lowpolyTier(role,{x=0,z=0,bottom,height,radius,sides=7,rotation=0}) {

    const ring=(level,scale)=>Array.from({length:sides},(_,j)=>{
      const angle=rotation+j*2*Math.PI/sides;
      const variation=[1,1.23,.81,1.12,.75,1.2,.88,1.06][j%8];
      // Each long bough dips at its tip. Retain these rim vertices at every LOD.
      const rimHeight = .065 * Math.sin(angle * 2 + rotation) - .47 * (variation - 1);
      return [x+Math.cos(angle)*radius*scale*variation,bottom+height*(level+rimHeight),z+Math.sin(angle)*radius*.9*scale*variation];
    });
    const base=ring(0,1),shoulder=ring(.14,.94),apex=[x+.1*radius,bottom+height,z-.07*radius],faces=[];
    for(let j=0;j<sides;j++){
      const next=(j+1)%sides;
      faces.push([[x,bottom,z],base[j],base[next]]);
      if (lod < 2) {
        faces.push([base[j],shoulder[j],shoulder[next],base[next]]);
        faces.push([shoulder[j],apex,shoulder[next]]);
      } else {
        faces.push([base[j], apex, base[next]]);
      }
    }
    flatFaces(role,faces);
  }
  function lobedCrown(role, position, scale, phase, strength = 0.16) {
    const sides = lod === 0 ? 20 : lod === 1 ? 15 : 10, bands = lod === 0 ? 12 : lod === 1 ? 9 : 6;
    const geometry = new THREE.SphereGeometry(1, sides, bands);
    const p = geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
      const shoulder = Math.sqrt(Math.max(0, 1 - y * y));
      const lobes = 1 + shoulder * (strength * Math.sin(3 * a + phase + y * 0.9) +
        strength * 0.38 * Math.cos(5 * a - phase * 0.6 - y * 1.7));
      p.setXYZ(i, (x * lobes + 0.09 * y) * scale[0],
        (y + 0.08 * shoulder * Math.sin(2 * a + phase)) * scale[1],
        (z * lobes + 0.06 * y) * scale[2]);
    }
    p.needsUpdate = true; geometry.computeVertexNormals();
    add(geometry, role, position);
  }
  function umbrellaCrown(role, position, spread, depth, phase) {
    // One connected, low canopy. Its broad shoulder and rounded top read from
    // eye level as a soft horizontal silhouette rather than a floating ball.
    const sides = lod === 0 ? 40 : lod === 1 ? 24 : 12;
    const profile = lod === 0
      ? [[-0.5,0.02],[-0.43,0.47],[-0.32,0.75],[-0.17,0.94],
        [0.02,1.04],[0.22,0.99],[0.4,0.84],[0.57,0.55],[0.72,0.02]]
      : [[-0.5,0.02],[-0.42,0.55],[-0.24,0.91],[0,1.04],
        [0.28,0.99],[0.53,0.7],[0.7,0.02]];
    const vertices = [], indices = [];
    for (let i = 0; i < profile.length; i++) {
      const [level, width] = profile[i];
      for (let j = 0; j < sides; j++) {
        const angle = j * Math.PI * 2 / sides;
        const wave = 1 + width * (0.14 * Math.sin(3 * angle + phase + level * 0.6)
          + 0.065 * Math.cos(5 * angle - phase * 0.6 + level * 2));
        const rim = width * (0.12 * Math.sin(2 * angle + phase)
          + 0.035 * Math.cos(5 * angle - phase));
        vertices.push(position[0] + Math.cos(angle) * spread[0] * width * wave,
          position[1] + depth * (level + rim),
          position[2] + Math.sin(angle) * spread[1] * width * wave);
        if (i < profile.length - 1) {
          const n = i * sides + j, next = i * sides + (j + 1) % sides;
          indices.push(n, n + sides, next, next, n + sides, next + sides);
        }
      }
    }
    const bottom = vertices.length / 3, top = bottom + 1, last = (profile.length - 1) * sides;
    vertices.push(position[0], position[1] + depth * profile[0][0], position[2],
      position[0], position[1] + depth * profile.at(-1)[0], position[2]);
    for (let j = 0; j < sides; j++) {
      const next = (j + 1) % sides;
      indices.push(bottom, j, next, top, last + next, last + j);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    add(geometry, role);
  }
  function clusterCrown(role, position, size, lobes) {
    // Smooth union is meshed once per cached family/variant/LOD asset.
    const [nx,ny,nz]=lod===0?[10,5,7]:lod===1?[6,4,5]:[5,3,4];
    const min=[Math.min(...lobes.map(l=>l.x-l.rx))-.2,Math.min(...lobes.map(l=>l.y-l.ry))-.2,
      Math.min(...lobes.map(l=>l.z-l.rz))-.2];
    const max=[Math.max(...lobes.map(l=>l.x+l.rx))+.2,Math.max(...lobes.map(l=>l.y+l.ry))+.2,
      Math.max(...lobes.map(l=>l.z+l.rz))+.2];
    const step=[(max[0]-min[0])/nx,(max[1]-min[1])/ny,(max[2]-min[2])/nz];
    const smoothMin=(a,b,k=.22)=>{
      const h=Math.max(0,k-Math.abs(a-b))/k;
      return Math.min(a,b)-h*h*k*.25;
    };
    const field=(x,y,z)=>{
      let value=Infinity;
      for(const l of lobes){
        const v=(Math.hypot((x-l.x)/l.rx,(y-l.y)/l.ry,(z-l.z)/l.rz)-1)*Math.min(l.rx,l.ry,l.rz);
        value=smoothMin(value,v);
      }
      return value;
    };
    const index=(i,j,k)=>(i*(ny+1)+j)*(nz+1)+k;
    const grid=new Float32Array((nx+1)*(ny+1)*(nz+1));
    for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++)for(let k=0;k<=nz;k++)
      grid[index(i,j,k)]=field(min[0]+i*step[0],min[1]+j*step[1],min[2]+k*step[2]);
    const corners=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
    const tetrahedra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
    const vertices=[], normals=[], eps=.012;
    const gradient=p=>{
      const x=field(p[0]+eps,p[1],p[2])-field(p[0]-eps,p[1],p[2]);
      const y=field(p[0],p[1]+eps,p[2])-field(p[0],p[1]-eps,p[2]);
      const z=field(p[0],p[1],p[2]+eps)-field(p[0],p[1],p[2]-eps);
      const length=Math.hypot(x,y,z)||1;return [x/length,y/length,z/length];
    };
    const crossing=(a,b)=>{
      const t=a.v/(a.v-b.v);
      return a.p.map((value,k)=>value+(b.p[k]-value)*t);
    };
    const triangle=(a,b,c)=>{
      const ab=b.map((v,k)=>v-a[k]),ac=c.map((v,k)=>v-a[k]);
      const face=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
      const center=a.map((v,k)=>(v+b[k]+c[k])/3),normal=gradient(center);
      if(face.reduce((sum,v,k)=>sum+v*normal[k],0)<0)[b,c]=[c,b];
      for(const p of [a,b,c]){
        vertices.push(position[0]+p[0]*size,position[1]+p[1]*size,position[2]+p[2]*size);
        normals.push(...gradient(p));
      }
    };
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){
      const cube=corners.map(([di,dj,dk])=>({
        p:[min[0]+(i+di)*step[0],min[1]+(j+dj)*step[1],min[2]+(k+dk)*step[2]],
        v:grid[index(i+di,j+dj,k+dk)]}));
      for(const ids of tetrahedra){
        const inside=ids.map(n=>cube[n]).filter(v=>v.v<0),outside=ids.map(n=>cube[n]).filter(v=>v.v>=0);
        if(!inside.length||!outside.length)continue;
        if(inside.length===1){const a=inside[0];triangle(...outside.map(b=>crossing(a,b)));}
        else if(outside.length===1){const a=outside[0];triangle(...inside.map(b=>crossing(a,b)));}
        else{
          const [a,b]=inside,[c,d]=outside;
          const p=crossing(a,c),q=crossing(a,d),r=crossing(b,d),s=crossing(b,c);
          triangle(p,q,r);triangle(p,r,s);
        }
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    add(geometry,role);
  }
  function contourCrown(role, position, height, widths, phase) {
    const sides = lod === 0 ? 20 : lod === 1 ? 15 : 10;
    const vertices = [], indices = [];
    for (let i = 0; i < widths.length; i++) {
      const t = i / (widths.length - 1), width = widths[i];
      for (let j = 0; j < sides; j++) {
        const a = j * Math.PI * 2 / sides;
        const wave = 1 + 0.14 * Math.sin(3 * a + phase + t * 3.2) + 0.07 * Math.cos(5 * a - t * 4.4);
        const y = height * t + 0.11 * Math.sin(a * 2 + phase + t) * Math.sin(Math.PI * t);
        vertices.push(position[0] + Math.cos(a) * width * wave,
          position[1] + y,
          position[2] + Math.sin(a) * width * (0.76 + 0.11 * Math.sin(2 * a + phase)) * wave);
        if (i < widths.length - 1) {
          const n = i * sides + j, next = i * sides + (j + 1) % sides;
          indices.push(n, n + sides, next, next, n + sides, next + sides);
        }
      }
    }
    const bottom = vertices.length / 3, top = bottom + 1, last = (widths.length - 1) * sides;
    vertices.push(...position, position[0], position[1] + height, position[2]);
    for (let j = 0; j < sides; j++) {
      const next = (j + 1) % sides;
      indices.push(bottom, j, next, top, last + next, last + j);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    add(geometry, role);
  }
  function smoothRock(role, position, scale, phase) {
    const sides = lod === 0 ? 18 : lod === 1 ? 14 : 10, bands = lod === 0 ? 10 : lod === 1 ? 8 : 6;
    const geometry = new THREE.SphereGeometry(1, sides, bands), p = geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
      const uneven = 1 + 0.07 * Math.sin(3 * a + phase) + 0.04 * Math.cos(5 * a - phase);
      p.setXYZ(i, x * scale[0] * uneven,
        y * scale[1] * (y > 0 ? 1 + 0.06 * Math.sin(2 * a + phase) : 0.8),
        z * scale[2] * uneven);
    }
    p.needsUpdate = true; geometry.computeVertexNormals();
    add(geometry, role, position);
  }
  return { parts, add, flatFaces, ellipsoid, cylinder, cone, branch, blade, boulder, curvedTaper, lowpolyTaper, lowpolyCrown, lowpolyTier, lobedCrown, umbrellaCrown, clusterCrown, contourCrown, smoothRock };
}

function sizedLowpolyTree(id, variant, lod, b) {
  const small = variant === 1;
  const curveAt = (points,t) => new THREE.CubicBezierCurve3(...points.map(p=>new THREE.Vector3(...p))).getPoint(t).toArray();
  const fork = (role,trunk,t,controls,root,tip) => b.lowpolyTaper(role,[curveAt(trunk,t),...controls],root,tip);
  const crown = (role,x,z,bottom,height,rx,rz,rotation,profile) =>
    b.lowpolyCrown(role,{x,z,bottom,height,rx,rz,rotation,sides:10,profile});
  if (id === 'T01') {
    if (small) {
      const trunk=[[0,0,0],[0,1.8,0],[-.42,4.0,.13],[-.58,5.28,.18]];
      b.lowpolyTaper('bark',trunk,.29,.085);
      fork('bark',trunk,.69,[[.28,4.37,0],[.72,4.91,-.08],[1.16,5.14,-.07]],.115,.033);
      fork('bark',trunk,.43,[[-.2,2.92,.03],[-.7,3.48,.12],[-1.17,3.82,.14]],.095,.026);
      crown('foliage',-.32,.1,4.53,1.28,1.94,1.5,.32,3);
      crown('foliage',-1.2,.14,3.47,.77,.92,.7,.17,6);
    } else {
      const trunk=[[0,0,0],[0,3.1,0],[1.05,8.1,.22],[.95,11.32,.24]];
      b.lowpolyTaper('bark',trunk,.67,.18);
      fork('bark',trunk,.65,[[.55,8.63,-.16],[1.62,9.91,-.36],[2.9,10.56,-.34]],.25,.065);
      fork('bark',trunk,.72,[[-.47,9.12,.1],[-1.63,10.13,.42],[-2.53,10.6,.5]],.205,.055);
      fork('bark',trunk,.39,[[.46,5.52,.12],[1.51,6.7,.28],[2.68,7.34,.3]],.20,.048);
      fork('bark',trunk,.48,[[-.35,6.37,-.12],[-1.17,7.62,-.26],[-2.05,8.03,-.3]],.18,.044);
      crown('foliage',.82,.19,9.28,2.57,4.23,3.1,.23,6);
      crown('foliage',2.68,.3,6.91,1.51,2.46,1.84,.59,1);
      crown('foliage',-2.07,-.26,7.61,1.22,1.81,1.4,.06,8);
    }
    return;
  }
  if (id === 'T02') {
    const trunk=small?[[0,0,0],[-.02,1.55,0],[.02,4.1,-.02],[.06,5.73,0]]:
      [[0,0,0],[-.03,3.1,0],[.08,8.3,-.04],[.15,11.8,-.08]];
    b.lowpolyTaper('bark',trunk,small?.22:.42,small?.04:.07);
    const tiers=small?[
      [1.57,1.62,1.53],[2.98,1.48,1.12],[4.22,1.72,.71],
    ]:[
      [2.05,2.38,2.82],[4.2,2.25,2.36],[6.23,2.12,1.94],
      [8.16,2.01,1.48],[9.94,2.27,1.02],
    ];
    tiers.forEach(([bottom,height,radius],i)=>b.lowpolyTier('foliageDark',{
      x:(i%2?-.04:.06),z:(i%3-1)*.06,bottom,height,radius,
      sides:i===0?8:7,rotation:.11+i*.37,
    }));
    return;
  }
  const trunk=small?[[0,0,0],[.03,1.8,.01],[.13,4.12,.01],[.23,5.35,.04]]:
    [[0,0,0],[.09,3.4,.02],[.3,8.13,-.02],[.48,10.76,.04]];
  const rings=b.lowpolyTaper('barkPale',trunk,small?.16:.3,small?.05:.085);
  if (small) {
    fork('barkPale',trunk,.74,[[.31,4.61,.03],[.73,5.06,-.12],[1.08,5.27,-.13]],.061,.019);
    fork('barkPale',trunk,.46,[[-.25,2.94,.05],[-.7,3.54,.14],[-1.1,3.86,.14]],.052,.016);
    crown('foliageLight',.15,.02,4.65,1.18,1.72,1.33,.18,3);
    crown('foliageLight',-1.1,.13,3.42,.8,.91,.72,.36,7);
  } else {
    fork('barkPale',trunk,.76,[[.67,9.19,-.07],[1.38,10.05,-.24],[1.93,10.55,-.24]],.12,.031);
    fork('barkPale',trunk,.74,[[.02,9.05,.12],[-.87,10.02,.38],[-1.69,10.49,.4]],.12,.031);
    fork('barkPale',trunk,.51,[[-.34,5.86,.06],[-1.24,6.91,.23],[-2.02,7.36,.24]],.105,.025);
    fork('barkPale',trunk,.43,[[.58,5.0,-.07],[1.47,5.9,-.27],[2.18,6.47,-.29]],.092,.022);
    fork('barkPale',trunk,.6,[[.72,7.19,.1],[1.41,8.09,.34],[2.03,8.56,.39]],.085,.02);
    crown('foliageLight',.36,.04,9.39,2.36,3.14,2.4,.24,6);
    crown('foliageLight',-2.02,.22,7.12,1.48,1.83,1.39,.14,1);
    crown('foliageLight',2.19,-.29,6.2,1.35,1.78,1.32,.51,8);
    crown('foliageLight',2.03,.39,8.23,1.19,1.33,1.0,.05,4);
  }
  if (lod < 2) {
    const faces=[],sides=rings[0].length,count=small?8:18;
    for(let i=0;i<count;i++){
      const t=(.09+.78*i/count)*(rings.length-1),band=Math.min(rings.length-2,Math.floor(t));
      const j=(i*5+variant)%sides,next=(j+1)%sides;
      const point=(u,d)=>{
        const v=Math.max(.005,Math.min(.995,t-band+d));
        const a=new THREE.Vector3(...rings[band][j]).lerp(new THREE.Vector3(...rings[band+1][j]),v);
        const c=new THREE.Vector3(...rings[band][next]).lerp(new THREE.Vector3(...rings[band+1][next]),v);
        const p=a.lerp(c,u),angle=(j+u)*Math.PI*2/sides;
        p.x+=.002*Math.cos(angle);p.z+=.002*Math.sin(angle);return p.toArray();
      };
      faces.push([point(.12,0),point(1,.046),point(1,-.02)]);
      faces.push([point(0,-.02),point(0,.046),point(.83,.007)]);
    }
    b.flatFaces('bark',faces);
  }
}

function lowpolyTree(id, variant, lod, b) {
  if (variant !== 0) return sizedLowpolyTree(id,variant,lod,b);
  const q = 1 + variant * 0.13;
  const side = variant === 1 ? -1 : 1;
  const scale = points => points.map(([x,y,z]) => [x*q,y*q,z*q]);
  const onCurve = (points,t) => new THREE.CubicBezierCurve3(...points.map(p => new THREE.Vector3(...p))).getPoint(t).toArray();
  if (id === 'T01') {
    const trunk = scale([[0,0,0],[0,2.6,0],[.86,6.4,.18],[.76,8.35,.22]]);
    b.lowpolyTaper('bark',trunk,.48*q,.145*q);
    // Forks begin on the actual trunk curve and end within their canopy volumes.
    b.lowpolyTaper('bark',[onCurve(trunk,.66),...scale([[side*.42,6.4,-.12],[side*1.18,7.4,-.22],[side*2.0,7.88,-.2]])],.205*q,.055*q);
    b.lowpolyTaper('bark',[onCurve(trunk,.72),...scale([[-side*.35,6.95,.06],[-side*1.1,7.68,.28],[-side*1.65,7.96,.3]])],.16*q,.047*q);
    b.lowpolyTaper('bark',[onCurve(trunk,.43),...scale([[side*.4,4.1,.06],[side*1.1,5.05,.16],[side*1.98,5.65,.18]])],.17*q,.04*q);
    b.lowpolyCrown('foliage',{x:.66*q,z:.17*q,bottom:7.15*q,height:1.87*q,rx:3.35*q,rz:2.42*q,rotation:.08+variant*.26,sides:10,profile:variant*3});
    b.lowpolyCrown('foliage',{x:side*2.02*q,z:.18*q,bottom:5.2*q,height:1.2*q,rx:1.98*q,rz:1.42*q,rotation:.2+variant*.2,sides:9,profile:variant*2+4});
  } else if (id === 'T02') {
    const trunk=scale([[0,0,0],[-.03,2.5,0],[.05,6.8,-.03],[.13,8.85,-.08]]);
    b.lowpolyTaper('bark',trunk,.29*q,.045*q);
    const tiers=[
      {bottom:2.22,height:2.02,radius:2.24},
      {bottom:4.08,height:1.83,radius:1.81},
      {bottom:5.78,height:1.68,radius:1.39},
      {bottom:7.28,height:2.02,radius:.94},
    ];
    tiers.forEach((tier,i)=>b.lowpolyTier('foliageDark',{x:(.03+i*.02)*q,z:(i%2?-.05:.03)*q,bottom:tier.bottom*q,height:tier.height*q,radius:tier.radius*q,sides:i===0?8:7,rotation:variant*.19+i*.31}));
  } else {
    const trunk=scale([[0,0,0],[.06,2.9,.01],[.22,6.3,0],[.32,7.6,.03]]);
    const trunkRings = b.lowpolyTaper('barkPale',trunk,.205*q,.07*q);
    b.lowpolyTaper('barkPale',[onCurve(trunk,.77),...scale([[.42,6.65,.02],[.94,7.55,-.15],[1.23,7.95,-.17]])],.085*q,.028*q);
    b.lowpolyTaper('barkPale',[onCurve(trunk,.76),...scale([[.16,6.83,.04],[-.45,7.55,.22],[-1.0,7.9,.28]])],.085*q,.028*q);
    b.lowpolyTaper('barkPale',[onCurve(trunk,.48),...scale([[-side*.36,4.35,0],[-side*.95,5.1,.14],[-side*1.45,5.42,.14]])],.075*q,.023*q);
    b.lowpolyTaper('barkPale',[onCurve(trunk,.39),...scale([[side*.34,3.6,-.02],[side*.87,4.45,-.12],[side*1.55,4.94,-.13]])],.07*q,.02*q);
    b.lowpolyCrown('foliageLight',{x:.16*q,z:.04*q,bottom:7.17*q,height:1.66*q,rx:2.5*q,rz:1.96*q,rotation:.19+variant*.26,sides:10,profile:variant*2+1});
    b.lowpolyCrown('foliageLight',{x:-side*1.46*q,z:.14*q,bottom:5.03*q,height:1.06*q,rx:1.48*q,rz:1.14*q,rotation:variant*.19,sides:8,profile:2+variant});
    b.lowpolyCrown('foliageLight',{x:side*1.55*q,z:-.13*q,bottom:4.58*q,height:1.0*q,rx:1.38*q,rz:1.05*q,rotation:variant*.27,sides:8,profile:5+variant});
    if (lod < 2) {
      const marks = [];
      const sides = trunkRings[0].length;
      for (let i = 0; i < 14; i++) {
        const t = (.07 + .063 * i) * (trunkRings.length - 1);
        const band = Math.floor(t);
        const firstFace = (i * 5 + Math.floor(i / 4) + variant) % sides;
        for (let half = 0; half < 2; half++) {
          const j = (firstFace + half) % sides;
          const next = (j + 1) % sides;
          const mark = (u, dy) => {
            const v = Math.max(.005, Math.min(.995, t - band + dy));
            const edge = k => new THREE.Vector3(...trunkRings[band][k])
              .lerp(new THREE.Vector3(...trunkRings[band + 1][k]), v);
            const vertex = edge(j).lerp(edge(next), u);
            const angle = (j + u) * Math.PI * 2 / sides;
            vertex.x += .002 * q * Math.cos(angle);
            vertex.z += .002 * q * Math.sin(angle);
            return vertex.toArray();
          };
          marks.push(half === 0
            ? [mark(.12, 0), mark(1, .046), mark(1, -.02)]
            : [mark(0, -.02), mark(0, .046), mark(.83, .007)]);
        }
      }
      b.flatFaces('bark', marks);
    }
  }
}

function finalise(id, variant, lod, parts) {

  const byRole = new Map();
  for (const part of parts) {
    part.geometry.computeBoundingBox();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...part.rotation));
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...part.position), q, new THREE.Vector3(...part.scale));
    const baked = (part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone()).applyMatrix4(matrix);
    // Tree parts keep one normal per triangle. Shared vertex normals make the
    // same low-poly mesh read as rounded foliage after GLB export and instancing.
    if (id.startsWith('T')) baked.computeVertexNormals();
    if (!byRole.has(part.materialRole)) byRole.set(part.materialRole, { positions: [], normals: [], colors: [] });
    const target = byRole.get(part.materialRole);
    for (const [attribute, destination] of [['position', target.positions], ['normal', target.normals]]) {
      const data = baked.getAttribute(attribute).array;
      for (let i = 0; i < data.length; i++) destination.push(data[i]);
    }
    if (id.startsWith('T')) {
      const positions=baked.getAttribute('position'),normals=baked.getAttribute('normal');
      for(let i=0;i<positions.count;i+=3){
        const cx=(positions.getX(i)+positions.getX(i+1)+positions.getX(i+2))/3;
        const cy=(positions.getY(i)+positions.getY(i+1)+positions.getY(i+2))/3;
        const cz=(positions.getZ(i)+positions.getZ(i+1)+positions.getZ(i+2))/3;
        const side=.085*normals.getX(i)+.035*normals.getY(i)-.055*normals.getZ(i);
        const facet=.13*Math.sin(cx*3.7+cy*2.3+cz*4.1);
        const tint=Math.max(.78,Math.min(1.22,1+side+facet));
        for(let j=0;j<3;j++)target.colors.push(tint,tint,tint);
      }
    }
    baked.dispose(); part.geometry.dispose();
  }
  const mergedParts = [];
  for (const [materialRole, data] of byRole) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(data.normals, 3));
    if (id.startsWith('T')) geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));
    if (surfaceTextureStyle(materialRole)) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(
      textureCoordinates(materialRole, data.positions, data.normals), 2));
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    if(id.startsWith('T')&&materialRole.startsWith('bark'))roundBarkNormals(geometry);
    mergedParts.push({ geometry, materialRole, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] });
  }
  return {parts:mergedParts};
}

// Joined normals round the light across existing bark facets. Positions and
// collision proxies stay untouched; the same treatment reaches every LOD.
function roundBarkNormals(geometry){
  const p=geometry.getAttribute('position'),n=geometry.getAttribute('normal'),groups=new Map();
  for(let i=0;i<p.count;i++){
    const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*10000)).join('/');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(i);
  }
  for(const ids of groups.values()){
    if(ids.length<2)continue;
    const normal=new THREE.Vector3();
    for(const i of ids)normal.add(new THREE.Vector3(n.getX(i),n.getY(i),n.getZ(i)));
    normal.normalize();
    for(const i of ids)n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  n.needsUpdate=true;
}

export function createAsset(familyId, { variant = 0, lod = 0, woodland = false } = {}) {
  if (!FAMILY_IDS.includes(familyId)) throw new RangeError(`Unknown nature family: ${familyId}`);
  if (!Number.isInteger(lod) || lod < 0 || lod > 2) throw new RangeError('lod must be 0, 1 or 2');
  const variants = ['T01', 'T02', 'T03'].includes(familyId) ? 3 : REFERENCE_NATURE_IDS.includes(familyId) ? 1 : 2;
  if (!Number.isInteger(variant) || variant < 0 || variant >= variants) throw new RangeError(`variant must be 0–${variants - 1}`);
  const key = `${familyId}:${variant}:${lod}:${woodland}`;
  if (cache.has(key)) return cache.get(key);
  const b = builder(lod);
  if (!buildReferenceNature(familyId,lod,b,woodland)) lowpolyTree(familyId,variant,lod,b);
  const asset = finalise(familyId, variant, lod, b.parts);
  cache.set(key, asset);
  return asset;
}
