import {BufferGeometry,Float32BufferAttribute,Vector3} from 'three';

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
    v.rounded.lerp(mean.divideScalar(v.neighbours.size),.34);
  }
  // Use tree-local coordinates shared by all material parts and LODs. This
  // keeps the underside attached even when it lives in a separate mesh.
  for(const {point,rounded} of vertices){
    const radius=Math.hypot(point.x,point.z);
    const angle=Math.atan2(point.z,point.x);
    const lobe=Math.sin(3*angle+.6)+.55*Math.cos(5*angle-.3);
    const weight=Math.min(1,radius/2);
    const spread=1+weight*(.028*lobe-.025);
    rounded.x*=spread;
    rounded.z*=spread;
    rounded.y+=weight*radius*.035*lobe;
    // Stagger the tips vertically. The same field drives every level of detail.
    const phase=point.y*1.73;
    const tuft=Math.sin(9*angle+phase)*.56+Math.cos(14*angle-phase)*.28
      +.16*Math.sin(23*angle+point.y*4);
    const fringe=Math.min(1,radius/(fir?1.35:2.4));
    const reach=1+fringe*(fir?.14:.075)*tuft;
    rounded.x*=reach;rounded.z*=reach;
    rounded.y+=fringe*((fir?-.26:.16)*tuft+.07*Math.sin(point.x*4+point.z*3+phase));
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

// A spiral of overlapping sprays, batched into the existing instanced mesh.
// Keep the original trunk clearance and height for every tree variant.
function firSprays(source,lod){
  if(!source.boundingBox)source.computeBoundingBox();
  const {min,max}=source.boundingBox,h=max.y-min.y,r=(max.x-min.x)*.46;
  const xyz=[],colors=[],rows=12;
  function face(a,b,c,tone){
    xyz.push(...a,...b,...c);
    for(let i=0;i<3;i++)colors.push(tone,tone,tone);
  }
  for(let j=0;j<rows;j++){
    const t=j/rows,y=min.y+h*t;
    const count=10-Math.floor(t*4);
    for(let k=0;k<count;k++){
      const angle=k*2*Math.PI/count+j*2.4+.12*Math.sin(k*17+j);
      const c=Math.cos(angle),s=Math.sin(angle),v=Math.sin(k*43+j*13);
      const length=r*(1-.88*t)*(.91+.10*v),width=length*(.43+.06*t);
      const rise=h*(.22-.12*t),bend=.055*length*v;
      const point=(d,w,dy)=>[c*d*length-s*w*width+.012*h*t,y+dy,s*d*length+c*w*width];
      const root=point(0,0,rise),tip=point(.88,.22*v,bend);
      const ridge=point(.53,0,rise*.55+bend),low=point(.40,0,rise*.09);
      const tone=.77+.12*v+.09*t;
      for(const sign of [-1,1]){
        const edge=point(.66,sign,.20*rise+bend);
        const spur=point(.83,sign*.77,bend-.035*length);
        const tri=(a,b,c,f)=>sign>0?face(a,c,b,f):face(a,b,c,f);
        tri(root,ridge,edge,tone);
        if(lod===0){
          tri(ridge,spur,edge,tone*.94);
          tri(ridge,tip,spur,tone);
        }else tri(ridge,tip,edge,tone);
        if(lod===0){
          tri(low,edge,spur,tone*.65);
          tri(low,spur,tip,tone*.65);
        }else tri(low,edge,tip,tone*.65);
        tri(root,edge,low,tone*.7);
      }
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new Float32BufferAttribute(colors,3));
  if(source.attributes.uv){
    const uv=[];
    for(let i=0;i<xyz.length;i+=3)uv.push(xyz[i]+.37*xyz[i+2],xyz[i+1]+.28*xyz[i+2]);
    geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  }
  geo.computeVertexNormals();
  return geo;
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
function doubleLeaves(geometry){
  const first=geometry.index?geometry.toNonIndexed():geometry;
  const second=first.clone();
  second.computeBoundingBox();
  const centre=second.boundingBox.getCenter(new Vector3());
  second.translate(-centre.x,-centre.y,-centre.z);
  second.rotateY(1.71);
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
  if(lod<2 && (family==='T02'||family==='T12')){
    // The branch mesh already includes its own underside.
    if(role==='foliageUnder')return null;
    const outer=firSprays(source,compact?1:lod);
    return doubleLeaves(!compact && lod===0?nest(outer,firSprays(source,1),true):outer);
  }
  const outer=softenCrown(source,lod<2?1:0,role==='foliageDark'||role==='foliageFir');
  const crown=!compact && lod===0?nest(outer,softenCrown(source),false):outer;
  return lod<2?doubleLeaves(crown):crown;
}
