import {trailFlowers} from './trail-flowers.js';
import {doorstep} from './estate-garden.js';
import {shapeSetting,populate} from './setting-scene.js';
import {gardenPlan} from './garden-plan.js';
import {setGardenGround,furnish} from './garden-site.js';
import * as THREE from 'three';
import {surfaceMap,addWoodlandDetail} from './forest-assets.js';
import {forestClearance,forestLayout} from './forest-layout.js';
import sample from './forest-sample.js';
import {meadow,surfaceHeight} from './meadow.js';
import {relief as ground} from './terrain.js';

// Adapted from the WR-05 woodland and depth-forest layers. The source plane
// rotates as a mesh, whereas this editor rotates its vertices before shading.
const tau=2*Math.PI;
function stream(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const baseColors=new WeakMap(),detailed=new WeakSet();
// A few tree crowns leave an irregular, broken projection on the existing
// terrain colour grid. The same tree ID always gives the same footprint.
export function crownFootprint(id){
 let seed=2166136261;
 for(const c of String(id))seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
 const next=stream(seed),present=next()<.42;
 if(!present)return null;
 return Array.from({length:6},(_,i)=>{
  const angle=i*tau/6+(next()-.5)*.4;
  return {x:Math.cos(angle)*(.28+next()*.22),z:Math.sin(angle)*(.28+next()*.22),radius:.28+next()*.16};
 });
}
export function crownWeight(x,z,lobes){
 if(!lobes)return 0;
 let weight=0;
 for(const l of lobes){
  const d=Math.hypot(x-l.x,z-l.z)/l.radius;
  const edge=Math.max(0,Math.min(1,(1-d)*3));
  weight=Math.max(weight,edge*edge*(3-2*edge));
 }
 return weight;
}
// Bake habitat-scale colour into the existing grid. Neighbouring clearings
// share the field, so crossing a site boundary cannot restart a pattern.
function tintForestFloor(geometry,seed){
  let hash=2166136261;
  for(const c of String(seed))hash=Math.imul(hash^c.charCodeAt(0),16777619);
  const phase=(hash>>>0)/4294967296*Math.PI*2;
  const {position,color}=geometry.attributes;
  const stride=geometry.parameters.widthSegments+1;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i),h=position.getY(i);
    const left=i%stride===0?i:i-1,right=i%stride===stride-1?i:i+1;
    const up=i<stride?i:i-stride,down=i+stride>=position.count?i:i+stride;
    const hollow=(position.getY(left)+position.getY(right)+position.getY(up)+position.getY(down))*.25-h;
    const patch=Math.sin(.24*x+phase+.9*Math.sin(.13*z))*.24+Math.cos(.16*z-.10*x)*.20;
    const moss=Math.min(1,Math.max(0,.40+patch+3*hollow));
    // Broad exposed soil reads between the strips even at walking height.
    const cover=moss*moss*(3-2*moss);
    // KASANE moss, broken by the original warm soil at exposed ridges.
    const blend=.38+.49*cover;
    color.setXYZ(i,color.getX(i)*(1-blend)+.065*blend,
      color.getY(i)*(1-blend)+.091*blend,color.getZ(i)*(1-blend)+.038*blend);
  }
  color.needsUpdate=true;
}

// Stamp soft contact and moon-side shade directly into the existing terrain grid.
function shadeGround(geometry,base,descriptors,night=false){
  const {width,height,widthSegments:nx,heightSegments:nz}=geometry.parameters;
  const stepX=width/nx,stepZ=height/nz,stride=nx+1;
  const colors=geometry.attributes.color;
  colors.array.set(base);
  for(const d of descriptors){
    const tree=d.familyId.startsWith('T'), rock=d.familyId.startsWith('R');
    if(!tree && !rock)continue;
    const scale=d.scale??1;
    const widthMetres=tree?3.6*scale:Math.max(.85,(d.proxy?.radius??1.2)*1.55)*scale;
    const depthMetres=widthMetres*(tree?1.24:.95);
    const cx=d.x+widthMetres*.2,cz=d.z-depthMetres*.27;
    const crown=tree?crownFootprint(d.id):null;
    const x0=Math.max(0,Math.ceil((cx-widthMetres+width/2)/stepX));
    const x1=Math.min(nx,Math.floor((cx+widthMetres+width/2)/stepX));
    const z0=Math.max(0,Math.ceil((cz-depthMetres+height/2)/stepZ));
    const z1=Math.min(nz,Math.floor((cz+depthMetres+height/2)/stepZ));
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
      const dx=(x*stepX-width/2-cx)/widthMetres,dz=(z*stepZ-height/2-cz)/depthMetres;
      const weight=Math.max(0,1-dx*dx-dz*dz);
      const crownShade=crownWeight(dx,dz,crown)*(night?.035:.20);
      const shade=1-(tree ? .45 : .36)*weight*weight-crownShade;
      const at=(z*stride+x)*3;
      const contact=weight*weight;
      // Warm fallen needles under trees; damp green margins around stones.
      const r=tree?1+.09*contact:1-.08*contact;
      const g=tree?1-.035*contact:1+.10*contact;
      colors.array[at]=Math.max(base[at]*.46,colors.array[at]*shade*r);
      colors.array[at+1]=Math.max(base[at+1]*.46,colors.array[at+1]*shade*g);
      colors.array[at+2]=Math.max(base[at+2]*.42,colors.array[at+2]*shade*(1-.12*contact));
    }
  }
  colors.needsUpdate=true;
}

function groundCover(free,material,countPatches){
  const positions=[],colors=[];
  const foliage=new THREE.Color(),highlight=new THREE.Color();
  // Keep the original clearing anchors fixed. Expanding a deck can only
  // remove conflicting plants, never re-seed the rest of the clearing.
  const sockets=sample.filter(([,id,x,z])=>Math.hypot(x,z)<16 && /^[TRW]/.test(id))
    .map(([,,x,z])=>({x,z}));
  sockets.push({x:-2,z:7},{x:3,z:8.5},{x:-9,z:4.5},{x:10,z:2});
  function triangle(a,b,c,tint,tip=tint){
    positions.push(...a,...b,...c);colors.push(tint.r,tint.g,tint.b,tint.r,tint.g,tint.b,tip.r,tip.g,tip.b);
  }
  for(let patch=0;patch<countPatches;patch++){
    const random=stream(93761+patch*7919);
    const socket=sockets[Math.floor(random()*sockets.length)];
    const near=patch%3!==0;
    const x=near?socket.x+(random()-.5)*7:(random()-.5)*34;
    const z=near?socket.z+(random()-.5)*7:-5+(random()-.5)*34;
    const type=random(),spread=.25+random()*1.45;
    const count=type<.44?10:type<.7?5:3;
    for(let j=0;j<count;j++){
      const random=stream(93761+patch*7919+j*9973+1);
      const px=x+(random()-.5)*spread,pz=z+(random()-.5)*spread;
      const angle=tau*random(),dx=Math.cos(angle),dz=Math.sin(angle);
      const size=.08+random()*.15;
      // Include the longest tip, so even a slanted leaf or twig stays outside bark.
      if(!free(px,pz,size*2.15))continue;
      const point=(s,w,h)=>{
        const vx=px+s*dx-w*dz,vz=pz+s*dz+w*dx;
        return [vx,ground(vx,vz)+.005+h,vz];
      };
      if(type<.44){ // Folded leaves, warm litter and cooler undersides.
        foliage.set(random()<.5?'#73634e':'#675940').multiplyScalar(.68+random()*.55);
        highlight.copy(foliage).multiplyScalar(1.55);
        const root=point(0,0,0),tip=point(size,0,.018),rib=point(size*.5,0,.034);
        for(const side of [-1,1]){
          const edge=point(size*.4,side*size*.26,.012);
          triangle(root,edge,rib,foliage,highlight);triangle(rib,edge,tip,foliage);
        }
      }else if(type<.70){ // Sedge fans with a shared root and bent tips.
        // A seeded palette per tuft prevents identical green fans without
        // adding materials, meshes or a per-frame random source.
        foliage.set(['#52684d','#647451','#778064','#66704b'][Math.floor(random()*4)]).multiplyScalar(.76+random()*.42);
        highlight.copy(foliage).multiplyScalar(1.35+random()*.25);
        for(let blade=0;blade<5;blade++){
          const w=(blade-2)*size*.27+(random()-.5)*size*.12;
          const tip=point(size*(.25+random()*.6),w,size*(.3+random()*1.1));
          triangle(point(0,-.011,0),point(0,.011,0),tip,foliage,highlight);
        }
      }else if(type<.87){ // Short forked twigs lying on the terrain.
        foliage.set('#675b4f');highlight.set('#847363');
        const end=point(size*2.1,0,.028);
        triangle(point(0,-.018,.012),point(0,.018,.012),end,foliage,highlight);
        triangle(point(size,-.013,.019),point(size,.014,.019),point(size*1.65,size*.44,.036),foliage);
      }else{ // Low moss cushions, each with a slightly uneven silhouette.
        foliage.set('#526249').multiplyScalar(.7+random()*.42);highlight.copy(foliage).multiplyScalar(1.55);
        const top=point(.01,0,size*.35);
        for(let k=0;k<6;k++){
          const a=k*tau/6,b=(k+1)*tau/6;
          triangle(point(size*Math.cos(a),size*.7*Math.sin(a),0),point(size*Math.cos(b),size*.7*Math.sin(b),0),top,foliage,highlight);
        }
      }
    }
  }
  // Bake open sprays into the existing ground-cover batch.
  const floorVertices=positions.length/3;
  const bushes=[];
  for(let n=0;n<150 && bushes.length<(countPatches<60?10:17);n++){
    const r=stream(5723+(5-9)*7919+n*3571);
    const anchor=sockets[Math.floor(r()*sockets.length)],a=r()*tau,d=1.4+3*r();
    const x=anchor.x+Math.cos(a)*d,z=anchor.z+Math.sin(a)*d,y=ground(x,z);
    const kind=n%3,h=[.33,.68,1.12][kind]*(.85+.30*r()),w=[.66,.47,.42][kind];
    if(!free(x,z,w+.14)||bushes.some(p=>(p.x-x)**2+(p.z-z)**2<(w+p.w)**2))continue;
    bushes.push({x,z,w});
    for(let j=0;j<[12,15,10][kind];j++){
      const a=tau*(j*.618+r()*.13),dx=Math.cos(a),dz=Math.sin(a),reach=w*(.5+.5*r()),rise=h*(.55+.45*r());
      const pos=(u,side,lift)=>[x+dx*reach*u-dz*side,y+rise*u**.78+lift,z+dz*reach*u+dx*side];
      foliage.set('#665547');triangle(pos(0,-.013,0),pos(0,.013,0),pos(1,0,0),foliage);
      for(let l=0;l<6;l++){
        const u=.29+l*.105,side=l%2?1:-1,breadth=(.10+.07*r())*(1.15-u*.58);
        foliage.set(l%3?'#667455':'#4c6048').multiplyScalar(.8+r()*.4);highlight.copy(foliage).multiplyScalar(1.45);
        const base=pos(u,0,0),tip=pos(u+.11,side*breadth,.035),rib=pos(u+.08,side*breadth*.48,.052);
        triangle(base,pos(u-.02,side*breadth*.55,.018),rib,foliage,highlight);
        triangle(rib,pos(u-.02,side*breadth*.55,.018),tip,foliage,highlight);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.userData.floorVertices=floorVertices;
  geo.userData.shrubs=bushes.length;
  geo.computeVertexNormals();geo.computeBoundingSphere();
  return new THREE.Mesh(geo,material);
}


export function createCover(plans,entry,night,groundMesh,descriptors=groundMesh.userData.descriptors??forestLayout(plans,entry),setting,stage){
  const {geometry,material:soil}=groundMesh;
  const site=setting?null:gardenPlan(plans,entry);
  setGardenGround(geometry,site);
  if(setting)shapeSetting(geometry,setting);
  if(!baseColors.has(geometry)){
    tintForestFloor(geometry,93761);
    baseColors.set(geometry,geometry.attributes.color.array.slice());
  }
  shadeGround(geometry,baseColors.get(geometry),descriptors,night);
  if(!detailed.has(soil)){
    soil.vertexColors=true;
    soil.color.multiply(night ? new THREE.Color(.42,.58,.72) : new THREE.Color(.64,1,.78));
    addWoodlandDetail(soil,'soil',surfaceMap('forestFloor'),night?2.75:1);
    soil.needsUpdate=true;
    detailed.add(soil);
  }
  const perimeter=forestClearance(plans,entry),approach=forestClearance([],entry);
  const planted=(x,z,r)=>setting?setting.space(x,z)>r*.36:!site||site.distance(x,z)>r*.35;
  const clear=(x,z,r)=>perimeter(x,z,r)&&planted(x,z,r);
  const blockers=descriptors.filter(d=>Math.abs(d.x)<25&&Math.abs(d.z)<25)
    .map(d=>({x:d.x,z:d.z,r:({R06:1.37,R07:.67,R08:1.39,W07:1.82}[d.familyId]??.36)*(d.scale??1)}));
  const free=(x,z,r)=>clear(x,z,r)&&!blockers.some(p=>(p.x-x)**2+(p.z-z)**2<(p.r+r)**2);
  const compact=globalThis.matchMedia?.('(max-width: 700px)')?.matches;
  const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      // Nearby leaves catch a little ambient return; dark litter stays dark.
      float nearCover = 1. - smoothstep(1.0, 5.0, length(vViewPosition));
      float leafReturn = smoothstep(.08, .55, dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)));
      outgoingLight += vec3(.007, .009, .008) * nearCover * leafReturn;
      #include <opaque_fragment>`);
  };

  const tent=stage?.generatedHome?.canopy&&!stage.referenceRoom;
  const group=meadow(geometry,clear,descriptors,compact,tent||stage?.clearGrassUnderFloor?clear:(x,z,r)=>approach(x,z,r)&&planted(x,z,r));
  if(setting||site)group.add(trailFlowers(setting??site,free,surfaceHeight(geometry),compact));
  if(entry&&!tent&&setting?.kind!=='camp')group.add(doorstep(plans,entry));
  if(setting)populate(group,setting,stage,night);
  else furnish(group,site,surfaceHeight(geometry));
  const mesh=groundCover(free,material,compact?48:105);
  mesh.name='WR-05 ground cover';
  mesh.receiveShadow=true;
  group.add(mesh);
  return group;
}
