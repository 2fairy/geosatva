// Adapted from the current Travinki source, 2026-12-12. See docs/realism-mode.md.
import {spruceFrame} from './quality-nature-assets.js';
import {Box3,BufferGeometry,Float32BufferAttribute,Vector3} from 'three';

// Blend normals at coincident corners once, retaining the crease at caps and cuts.
export function roundedNormals(geometry,strength){
  const {position,normal}=geometry.attributes;
  const corners=new Map(),groups=new Array(position.count);
  for(let i=0;i<position.count;i++){
    const key=Math.round(position.getX(i)*1e5)+','+Math.round(position.getY(i)*1e5)+','+Math.round(position.getZ(i)*1e5);
    let group=corners.get(key);
    if(!group){group=[];corners.set(key,group);}
    groups[i]=group;
    const direction=new Vector3().fromBufferAttribute(normal,i);
    if(!group.some(n=>n.dot(direction)>.9999))group.push(direction);
  }
  const result=normal.clone(),base=new Vector3(),sum=new Vector3();
  for(let i=0;i<position.count;i++){
    base.fromBufferAttribute(normal,i);
    sum.set(0,0,0);
    for(const n of groups[i])if(base.dot(n)>.28)sum.add(n);
    if(sum.lengthSq()>0){
      base.lerp(sum.normalize(),strength).normalize();
      result.setXYZ(i,base.x,base.y,base.z);
    }
  }
  return result;
}

// Flat-shaded assets repeat vertices across faces. Join those positions for
// the averaging calculation only, retaining the original UVs, colours and indices.
function splitFaces(source){
  // Identical edge midpoints on adjacent triangles keep the shell closed.
  const g=new BufferGeometry(),idx=source.index;
  const count=idx?.count??source.attributes.position.count;
  for(const [name,attr] of Object.entries(source.attributes)){
    const size=attr.itemSize,values=new Float32Array(count*4*size);
    const read=(i,k)=>attr.getComponent(idx?idx.getX(i):i,k);
    for(let i=0;i<count;i+=3)for(let k=0;k<size;k++){
      const a=read(i,k),b=read(i+1,k),c=read(i+2,k);
      const ab=(a+b)/2,bc=(b+c)/2,ca=(c+a)/2;
      let j=i*4*size+k;
      for(const v of [a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca]){
        values[j]=v;j+=size;
      }
    }
    g.setAttribute(name,new Float32BufferAttribute(values,size));
  }
  return g;
}

export function softenCrown(source,levels=0,fir=false){
  let geometry=source.clone();
  for(let i=0;i<levels;i++)geometry=splitFaces(geometry);
  const position=geometry.attributes.position;
  const vertices=[],byPosition=new Map(),ids=[];
  for(let i=0;i<position.count;i++){
    const point=new Vector3().fromBufferAttribute(position,i);
    const key=[point.x,point.y,point.z].map(v=>Math.round(v*10000)).join(',');
    if(!byPosition.has(key)){
      byPosition.set(key,vertices.length);
      vertices.push({point,neighbours:new Map(),normal:new Vector3()});
    }
    ids.push(byPosition.get(key));
  }
  const index=geometry.index;
  const vertexAt=i=>ids[index?index.getX(i):i];
  const count=index?.count??position.count;
  function edge(a,b){
    const links=vertices[a].neighbours;
    links.set(b,(links.get(b)??0)+1);
  }
  for(let i=0;i<count;i+=3){
    const a=vertexAt(i),b=vertexAt(i+1),c=vertexAt(i+2);
    if(a===b||a===c||b===c)continue;
    edge(a,b);edge(b,a);edge(b,c);edge(c,b);edge(c,a);edge(a,c);
  }
  for(const v of vertices){
    v.rounded=v.point.clone();
    // Preserve the shared rim between a crown and its separate underside.
    if(!v.neighbours.size || [...v.neighbours.values()].some(n=>n!==2))continue;
    const mean=new Vector3();
    for(const id of v.neighbours.keys())mean.add(vertices[id].point);
    v.rounded.lerp(mean.divideScalar(v.neighbours.size),.26);
  }
  // Use tree-local coordinates shared by all material parts and LODs. This
  // keeps the underside attached even when it lives in a separate mesh.
  for(const {point,rounded} of vertices){
    const radius=Math.hypot(point.x,point.z);
    const angle=Math.atan2(point.z,point.x);
    const lobe=Math.sin(3*angle+.6)+.55*Math.cos(5*angle-.3);
    const weight=Math.min(1,radius/2);
    const spread=1+weight*(.045*lobe-.035);
    rounded.x*=spread;
    rounded.z*=spread;
    rounded.y+=weight*radius*.055*lobe;
    // Stagger the tips vertically. The same field drives every level of detail.
    const phase=point.y*1.73;
    const tuft=Math.sin(9*angle+phase)*.56+Math.cos(14*angle-phase)*.28
      +.16*Math.sin(23*angle+point.y*4);
    const fringe=Math.min(1,radius/(fir?1.35:2.4));
    const reach=1+fringe*(fir?.16:.075)*tuft;
    rounded.x*=reach;rounded.z*=reach;
    rounded.y+=fringe*((fir?-.34:.21)*tuft+.13*Math.sin(point.x*4+point.z*3+phase));
  }
  const face=new Vector3(),side=new Vector3();
  for(let i=0;i<count;i+=3){
    const a=vertices[vertexAt(i)],b=vertices[vertexAt(i+1)],c=vertices[vertexAt(i+2)];
    face.subVectors(b.rounded,a.rounded).cross(side.subVectors(c.rounded,a.rounded));
    a.normal.add(face);b.normal.add(face);c.normal.add(face);
  }
  for(const v of vertices)v.normal.normalize();
  const normal=geometry.attributes.normal,color=geometry.attributes.color,n=new Vector3();
  ids.forEach((id,i)=>{
    const v=vertices[id];position.setXYZ(i,v.rounded.x,v.rounded.y,v.rounded.z);
    // The source stores a different neutral tint on every triangle.
    if(color)color.setXYZ(i, .8+.2*color.getX(i), .8+.2*color.getY(i), .8+.2*color.getZ(i));
    if(v.normal.lengthSq()){
      n.fromBufferAttribute(normal,i).lerp(v.normal,.94).normalize();
      normal.setXYZ(i,n.x,n.y,n.z);
    }
  });
  geometry.computeBoundingSphere();geometry.computeBoundingBox();
  return geometry;
}

// Folded sprays share one draw with the darker interior. Keep UVs in tree
// space so the needle pattern stays stationary when a fork is simplified.
function foliageBatch(source,detail){
  const xyz=[],colors=[],depth=[];
  function face(a,b,c,tone,inside=false){
    xyz.push(...a,...b,...c);
    for(let i=0;i<3;i++){
      colors.push(tone,tone,tone);
      if(detail)depth.push(inside?1:0);
    }
  }
  function finish(){
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new Float32BufferAttribute(colors,3));
    if(detail)geo.setAttribute('innerLeaves',new Float32BufferAttribute(depth,1));
    if(source.attributes.uv){
      const uv=[];
      for(let i=0;i<xyz.length;i+=3)uv.push(xyz[i]+.37*xyz[i+2],xyz[i+1]+.28*xyz[i+2]);
      geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
    }
    geo.computeVertexNormals();
    geo.setAttribute('normal',roundedNormals(geo,.78));
    geo.computeBoundingBox();geo.computeBoundingSphere();
    return geo;
  }
  return {face,finish};
}

function firSprays(source,reference,lod){
  if(!source.boundingBox)source.computeBoundingBox();
  const top=source.boundingBox.max.y;
  const clearance=reference?1.38:source.boundingBox.min.y;
  // Ease the lowest sprays toward the original clear trunk, without
  // flattening their ends into a horizontal cut.
  const floor=p=>{
    const d=p[1]-clearance;
    if(d<.38)p[1]=clearance+.38*Math.exp((d-.38)/.38);
    return p;
  };
  const {face,finish}=foliageBatch(source,lod===0);
  const frame=spruceFrame(top,reference);
  const leader=frame.at(-1).point(0),apex=[leader[0],top,leader[2]];
  const gap=top-leader[1];
  for(let i=0;i<9;i++){
    const a=2.4*i,r=gap*(.38-.022*i);
    const bud=[leader[0]+r*Math.cos(a),leader[1]+gap*i*.09,leader[2]+r*Math.sin(a)];
    face(leader,apex,bud,.86+.11*Math.cos(a));
  }
  for(const {point:sample,phase,length} of frame){
    // Vary the ends of the lowest whorl without moving the limb socket.
    const lift=.12*(1+Math.sin(phase*3.1));
    const point=(u,w,h)=>{
      const p=floor(sample(u,w,h));
      p[1]+=lift*Math.min(1,u*u)*Math.max(0,1-(p[1]-clearance)/.85);
      return p;
    };
    const tone=.9+.13*Math.cos(phase);
    const root=point(.03),tip=point(1),ridge=point(.54,0,.055);
    for(const sign of [-1,1]){
      const tri=(a,b,c,t,inside)=>sign>0?face(a,c,b,t,inside):face(a,b,c,t,inside);
      // Short inter-whorl shoots cover the bole between older branches.
      // Height follows the spacing of whorls even as the branches shorten.
      const rise=gap/length*(.38+.16*Math.sin(phase*6+sign));
      const shoot=point(.53,sign*.2,rise),joint=point(.14,0,.03);
      tri(root,shoot,point(.34,sign*.22,-.12),tone*.81);
      if(lod===2){
        tri(root,point(1.05,sign*.055,.08),point(.59,sign*.26,-.21),tone);
        continue;
      }
      // A narrow spine with alternating lateral shoots. Their tips hang
      // lower on older whorls, while the central leader turns upwards.
      tri(joint,point(.66,sign*.08,rise*.46),shoot,tone*.91);
      const edge=point(.58,sign*.13,-.09);
      tri(root,ridge,edge,tone*.83);
      tri(ridge,tip,edge,tone);
      for(let k=0;k<5;k++){
        if(lod===1 && k%2)continue;
        const v=Math.sin(phase*7+k*17+sign);
        const u=.13+.147*k+.033*v;
        const w=sign*(.31-.042*k)*(.93+.19*v);
        const drop=(.19-.024*k+.065*v)+.075*gap/length;
        const a=point(u),b=point(u+(lod?.32:.22),0,.05);
        const end=point(u+.21,w,-drop);
        const fold=point(u+.24,w*.62,.018-drop*.32);
        tri(a,fold,end,tone*.88);
        tri(a,b,fold,tone);
        if(!lod){
          tri(fold,point(u+.32,w*.75,-drop*.76),end,tone*1.07);
          tri(a,end,point(u+.09,w*.62,-drop*.98),tone*.76,true);
          const tuft=point(u+.23,w*1.08,-drop*(1.29+.26*v));
          tri(fold,tuft,end,tone*.86);
          tri(fold,point(u+.29,w*.97,-drop*.71),tuft,tone*.93);
        }
      }
    }
  }
  return finish();
}

// Recover individual crown volumes from the exported triangle soup. Shared
// corners connect faces even across UV seams. Never join adjacent leaders
// just because their bounding boxes overlap.
function crownBoxes(source){
  const pos=source.attributes.position,index=source.index;
  const groups=new Map(),vertices=new Map();
  for(let i=0;i<(index?.count??pos.count);i+=3){
    const points=[0,1,2].map(j=>new Vector3().fromBufferAttribute(pos,index?index.getX(i+j):i+j));
    const keys=points.map(p=>p.toArray().join(','));
    const matches=new Set(keys.map(k=>vertices.get(k)).filter(Boolean));
    const group=matches.values().next().value??new Set();
    if(!groups.has(group))groups.set(group,new Box3());
    for(const other of matches)if(other!==group){
      groups.get(group).union(groups.get(other));groups.delete(other);
      for(const k of other){group.add(k);vertices.set(k,group);}
    }
    keys.forEach((key,j)=>{
      vertices.set(key,group);group.add(key);groups.get(group).expandByPoint(points[j]);
    });
  }
  return [...groups.values()];
}

function leafClusters(source,birch,lod){
  const {face,finish}=foliageBatch(source,lod===0);
  for(const box of crownBoxes(source)){
    const centre=box.getCenter(new Vector3()),size=box.getSize(new Vector3());
    const point=(x,y,z)=>[centre.x+x*size.x,centre.y+y*size.y,centre.z+z*size.z];
    const root=point(0,-.38,0);
    for(let i=0;i<12;i++){
      const a=i*2.4+Math.round(centre.y)*.71,c=Math.cos(a),s=Math.sin(a);
      const v=Math.sin(i*31.7+a),r=(.39-.026*Math.max(0,i-5))*(1+.16*v);
      const y=-.24+i*.058+.135*Math.sin(5*a);
      const at=(d,w,h)=>point(c*d-s*w,y+h,s*d+c*w);
      const end=at(r+.105,0,birch?-.18:.01);
      const peak=at(r*.73,0,.16),tone=.92+.13*v;
      for(const sign of [-1,1]){
        const tri=(a,b,c,t,inside)=>sign>0?face(a,c,b,t,inside):face(a,b,c,t,inside);
        const edge=at(r*.69,sign*.165,lod===2&&birch?-.30:-.08);
        if(lod===2){
          tri(root,peak,edge,tone*.87);
          tri(peak,end,edge,tone);
          continue;
        }
        const pendant=at(r+.045,sign*.09,birch?-.39:-.14);
        tri(peak,pendant,edge,tone*.85);
        tri(peak,end,pendant,tone*.94);
        tri(root,peak,edge,tone*.87);
        tri(peak,end,edge,tone);
        if(!lod){
          const low=at(r*.56,0,-.19);
          tri(low,edge,end,tone*.78,true);
          for(let k=0;k<3;k++){
            const t=Math.sin(13*a+k*7+sign);
            const bud=at(r+.045-.063*k+.035*t,sign*(.055+.065*k),.105*t-(birch?.22:.06));
            const mid=at(r*.85,sign*(.04+.04*k),.08+.07*t);
            tri(peak,mid,bud,tone*1.09);
            tri(mid,edge,bud,tone*.94);
            const spur=at(r+.08-.057*k,sign*(.09+.069*k),.16*t-(birch?.43:.15));
            tri(mid,spur,bud,tone*.89);
            tri(mid,at(r+.11-.06*k,sign*(.045+.063*k),.13*t-.11),spur,tone);
          }
        }
      }
    }
  }
  return finish();
}

// Nest a coarser canopy in the same instanced draw. Rotation and a height
// offset keep the gaps from lining up along rays through the outer leaves.
function nest(outer,inner,fir){
  inner.computeBoundingBox();
  const centre=inner.boundingBox.getCenter(new Vector3());
  inner.translate(-centre.x,-centre.y,-centre.z);
  inner.scale(.78,.93,.74);
  inner.rotateY(fir?.31:.13);
  inner.translate(centre.x,centre.y-.09,centre.z);
  const a=outer.index?outer.toNonIndexed():outer,b=inner.index?inner.toNonIndexed():inner;
  const count=a.attributes.position.count;
  const result=new BufferGeometry();
  for(const [key,attr] of Object.entries(a.attributes)){
    const other=b.attributes[key],size=attr.itemSize;
    const values=new Float32Array((count+other.count)*size);
    values.set(attr.array);values.set(other.array,count*size);
    result.setAttribute(key,new Float32BufferAttribute(values,size));
  }
  const layer=new Float32Array(result.attributes.position.count);
  layer.fill(1,count);
  result.setAttribute('innerLeaves',new Float32BufferAttribute(layer,1));
  return result;
}

// A second, differently oriented leaf layer doubles nearby foliage without
// adding an instanced draw or changing the trunk and distant LOD geometry.
function doubleLeaves(geometry,rotation=1.71){
  const first=geometry.index?geometry.toNonIndexed():geometry;
  const second=first.clone();
  second.computeBoundingBox();
  const centre=second.boundingBox.getCenter(new Vector3());
  second.translate(-centre.x,-centre.y,-centre.z);
  second.rotateY(rotation);
  second.scale(.96,.97,.95);
  second.translate(centre.x,centre.y+.045,centre.z);
  const result=new BufferGeometry();
  for(const [name,attr] of Object.entries(first.attributes)){
    const other=second.attributes[name],values=new Float32Array(attr.array.length+other.array.length);
    values.set(attr.array);values.set(other.array,attr.array.length);
    result.setAttribute(name,new Float32BufferAttribute(values,attr.itemSize));
  }
  result.computeBoundingSphere();
  return result;
}

export function musicCrown(source,family,role,lod,compact=false){
  // These GLBs already carry individual folded sprays at each level.
  if(['T04','T05','T06','T07','T08'].includes(family))return source.clone();
  const fir=family==='T02'||family==='T12';
  if(fir||['T01','T03','T11','T13'].includes(family)){
    if(role==='foliageUnder')return null;
    const level=compact?Math.max(1,lod):lod;
    return fir?firSprays(source,family==='T12',level):
      leafClusters(source,family==='T03'||family==='T13',level);
  }
  const outer=softenCrown(source,lod<2?1:0,role==='foliageDark'||role==='foliageFir');
  const crown=!compact && lod===0?nest(outer,softenCrown(source),false):outer;
  return lod<2?doubleLeaves(crown):crown;
}
