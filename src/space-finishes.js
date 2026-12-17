// sRGB colours for the existing room shaders. Use the quiet, fine-grain
// laminate shader for painted panels and reserve mottled stone for floors.
const finish=(type,color,roughness,metalness=0)=>Object.freeze({type,color,roughness,metalness});
const matte=color=>finish('LAMINATE',color,.79);
const wood=color=>finish('WOOD',color,.67);
const wool=color=>finish('FABRIC',color,.92);
const stone=color=>finish('STONE',color,.74);
const metal=color=>finish('METAL',color,.51,.32);
const palette=(wall,floor,plinth,frame,joint,variation)=>
 Object.freeze({wall,floor,plinth,frame,joint,variation});

const palettes={
 honeycomb:palette(wood(0xdfc79e),matte(0xb9b5a7),wood(0xad8154),metal(0x465659),0xbc9e78,.021),
 pool:palette(stone(0xc3c6bb),stone(0x504f49),stone(0x353b3b),metal(0x293535),0x929689,.022),
 // A mixed studio gets quiet pearl walls and light ash. The painting
 // workshop keeps a washable mineral floor and warm clay-coloured base.
 studio:palette(matte(0xe4e5e0),wood(0xd0bda1),wood(0xa18f76),metal(0x5d6260),0xb3b6af,.013),
 art:palette(matte(0xebe6db),stone(0xc5b6a4),stone(0x978370),metal(0x655b51),0xb8aea1,.016),
 // Pale limestone, grey-green joinery and dark enamel around the glass.
 garden:palette(matte(0xd6e0d5),stone(0xb8bcad),stone(0x7d8b7e),metal(0x38554b),0x92a198,.019),
 yoga:palette(wood(0xe9d9c0),wood(0xd8c19f),wood(0xbfa885),wood(0xa18a70),0xbfb39f,.014),
 work:palette(wood(0xe2d6c1),wood(0xbfa787),wood(0x85725d),metal(0x485357),0x9ea5a4,.018),
 // Timber is the visible skin. Fabric is a separate, optional facing for dry rooms.
 // Keep the seams
 // close in value so they do not turn a vaulted wall into a dark grid.
 music:palette(wood(0xdfc9ad),wood(0xae9b87),wood(0x766c61),metal(0x3e4548),0x91948e,.026),
 library:palette(wood(0xddc9ae),wool(0xb8aa98),wood(0x80634e),wood(0x644d3e),0xa48d76,.031),
 tea:palette(wood(0xe6cfaf),wood(0xb38e6c),wood(0x795b43),wood(0x634b39),0xaa947a,.023)
};

const linings=Object.freeze({
 wood:wood(0xe6c79e),fabric:wool(0xd2cabb),paint:matte(0xf0eee4)
});
// A room can borrow the same saved shell across uses. Water and planting
// programmes keep their mineral or washable surfaces; tents have no lining.
export function liningChoice(settings){
 return settings?.cover==='panels'&&!['pool','garden'].includes(settings.purpose);
}

// Model-space plane [nx, nz, d]. The positive side of the actual joint
// belongs to the annex, even with unequal radii or a reversed entry.
export function finishPlane(plan){
 const seam=plan?.pair?.seam;
 if(!seam||!plan.annex)return null;
 const {normal:[nx,nz],center:[x,z]}=seam;
 return [nx,nz,-(nx*x+nz*z)];
}

// Pass a single room when its geometry is already separate. For a merged
// floor or shell, optional XZ use the same coordinates as shell.world().
export function spaceFinishes(plan,x,z){
 if(Number.isFinite(x)&&Number.isFinite(z)&&plan?.annex){
  const plane=finishPlane(plan);
  if(plane&&plane[0]*x+plane[1]*z+plane[2]>1e-7)plan=plan.annex;
 }
 const settings=plan?.settings;
 if(!settings||plan.canopy||settings.cover&&settings.cover!=='panels')return null;
 const {purpose,mix=[]}=plan.programme??settings;
 const base=settings.style==='honeycomb'&&purpose==='home'?palettes.honeycomb:
  purpose==='art'&&mix.includes('work')&&mix.includes('music')?palettes.studio:
  Object.hasOwn(palettes,purpose)?palettes[purpose]:null;
 const choice=settings.lining;
 if(!liningChoice({...settings,purpose})||!Object.hasOwn(linings,choice))return base;
 // Leave the floor, glass, door leaf and hardware as specified by the room.
 return {...base,wall:linings[choice],joint:choice==='fabric'?0x928977:choice==='paint'?0xc2bdb2:0xb29369,
  variation:choice==='fabric'?.013:.024};
}

// Resolve by source identity before making a material copy. Some exterior
// profiles share trim with the short returns in the door opening.
export function finishRole(stage,mesh){
 const m=mesh?.material;
 if(!stage||!mesh?.isMesh||!m||m.transparent||m===stage.entryGlass||m===stage.fills?.[2])return null;
 if(mesh.name==='interiorFloor')return 'floor';
 if(m===stage.skirtFinish)return 'plinth';
 if(m===stage.innerTrim||m===stage.trim&&mesh.userData?.cutEnd)return 'frame';
 if(m===stage.interiorPlywood||m===stage.lining||m===stage.revealBack)return 'wall';
 return null;
}

// Use an owned copy before surfaces.finish(). The source maps are shared
// by the exterior. Leave clipping, depth offsets, shadows and IBL intact.
export function applyFinish(material,swatch){
 if(!swatch||!material?.color||material.transparent)return null;
 material.color.setHex(swatch.color);
 if('roughness' in material)material.roughness=swatch.roughness;
 if('metalness' in material)material.metalness=swatch.metalness;
 let changed=material.vertexColors;
 material.vertexColors=false;
 for(const key of ['map','normalMap','bumpMap','roughnessMap','metalnessMap']){
  if(material[key]){material[key]=null;changed=true}
 }
 if(changed)material.needsUpdate=true;
 return swatch.type;
}
