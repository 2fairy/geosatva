import {spaceSettings} from './space-settings.js';
import {finishes} from './facade-finish.js';
import {structuralSettings} from './structural-settings.js';
import {tubeSizes} from './profile-estimate.js';
import {normalizeAccessories} from './accessory-state.js';
import {migrateComposition} from './design-state.js';
import {materialDefaults,woods} from './timber.js';
import {areaSetting,grids} from './modular-shell.js';

const templates=new Set(grids());
export const defaults = {width: 95, depth: 45, proportional: false, compensate: false};

export function projectFile({c,active,material}){
  return JSON.stringify({format:'gran',version:1,c,active,material},null,2);
}

export function readProject(text){
  const saved=JSON.parse(text);
  if(saved?.format!=='gran'||saved.version!==1)throw new Error('Unsupported project');
  if(saved.c?.nodes?.[0]?.dir!=='root'||saved.c.nodes[0].parent!==0)throw new Error('Invalid root');
  return restoreScene(saved);
}

export function restoreScene(saved){
  if(!saved?.c)throw new Error('Missing composition');
  const composition = migrateComposition(saved.c);
  if (composition && ['row', 'court', 'temple'].includes(composition.type)
      && composition.nodes?.length >= 1 && composition.nodes.length <= 8
      && composition.nodes.every((n, i) => Number.isSafeInteger(n.id) && n.id>0 && !composition.nodes.slice(0,i).some(p=>p.id===n.id)
        && [n.shiftX,n.shiftZ,n.fixedYaw].every(v=>v==null||Number.isFinite(v))
        && (n.frontBay==null||Number.isFinite(n.frontBay)&&n.frontBay>0&&n.frontBay<=5)
        && (n.fitGrid==null||templates.has(n.fitGrid))
        && (n.bearing == null || Number.isFinite(n.bearing) && Math.abs(n.bearing) <= 180)
        && (n.depth == null || Number.isFinite(n.depth))
        && (n.offset == null || Number.isFinite(n.offset))
        && ['w', 'l', 'h'].every(k => Number.isFinite(n[k]) && n[k] >= .1)
        && (i === 0 || ['left', 'right', 'top', 'back', 'front'].includes(n.dir)
          && composition.nodes.slice(0, i).some(p => p.id === n.parent)))) {
    const c = {...composition,freePlacement:true,strictPanels:true};
    if(c.space!=null)c.space=spaceSettings(c.space);
    if(c.engineering!=null)c.engineering=structuralSettings(c.engineering);
    if(c.serviceHeight!=null&&(!Number.isFinite(c.serviceHeight)||c.serviceHeight<0||c.serviceHeight>3))throw new Error('Invalid service reserve');
    if(c.firstFloor!=null&&typeof c.firstFloor!=='boolean')throw new Error('Invalid first floor mode');
    for(const key of ['savedSkirtHeight','savedFloorHeight'])if(c[key]!=null&&(!Number.isFinite(c[key])||c[key]<(key==='savedFloorHeight'?1:0)||c[key]>3))throw new Error('Invalid saved wall height');
    if(c.firstFloor&&!(c.skirtHeight>=1))throw new Error('Invalid first floor height');
    if(c.autoSkirt!=null&&typeof c.autoSkirt!=='boolean')throw new Error('Invalid skirt mode');
    if(c.cutHeight!=null&&(!Number.isFinite(c.cutHeight)||c.cutHeight<0||c.cutHeight>1.5||c.nodes.some(p=>p.dir!=='top'&&p.h<=c.cutHeight)))throw new Error('Invalid lower cut');
    if(c.skirtHeight!=null&&(!Number.isFinite(c.skirtHeight)||c.skirtHeight<0||c.skirtHeight>3))throw new Error('Invalid skirt height');
    if(c.system!=null && !['hexa','tria','zome'].includes(c.system))throw new Error('Invalid dome system');
    if(c.accessories!=null)c.accessories=normalizeAccessories(c.accessories);
    if(c.maxCellArea!=null)c.maxCellArea=areaSetting(c.maxCellArea);
    c.serial = Math.max(Number.isInteger(c.serial) ? c.serial : 1, ...c.nodes.map(n => n.id));
    const valid = (value, min, max, fallback) => Number.isFinite(value) && value >= min && value <= max ? value : fallback;
    c.stock = {
      width: valid(c.stock?.width, 20, 300, defaults.width),
      depth: valid(c.stock?.depth, 10, 300, defaults.depth),
      proportional: c.stock?.proportional === true,
      compensate: c.stock?.compensate === true
    };
    const material={...materialDefaults};
    const finish=saved.material?.finish;
    if(typeof finish==='string'&&Object.hasOwn(finishes,finish))material.finish=finish;
    const tube=saved.material?.tube;
    if(tubeSizes.includes(tube?.size)&&['steel','aluminium'].includes(tube.kind))material.tube={kind:tube.kind,size:tube.size};
    for (const [k, hi] of Object.entries({from: 30, to: 30, kw: .8, kt: .8, kl: .1}))
      material[k] = valid(saved.material?.[k], k === 'from' || k === 'to' ? 5 : 0, hi, materialDefaults[k]);
    if(Object.hasOwn(woods,saved.material?.species))material.species=saved.material.species;
    material.density=material.species==='custom'?valid(saved.material?.density,100,1500,500):woods[material.species][2];
    const active = c.nodes.some(n => n.id === saved.active) ? saved.active : c.nodes[0].id;
    return {c,active,material};
  }
  throw new Error('Invalid composition');
}
