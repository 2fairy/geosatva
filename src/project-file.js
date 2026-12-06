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
        && (n.fitGrid==null||templates.has(n.fitGrid))
        && (n.bearing == null || Number.isFinite(n.bearing) && Math.abs(n.bearing) <= 180)
        && (n.depth == null || Number.isFinite(n.depth))
        && (n.offset == null || Number.isFinite(n.offset))
        && ['w', 'l', 'h'].every(k => Number.isFinite(n[k]) && n[k] >= .1)
        && (i === 0 || ['left', 'right', 'top', 'back', 'front'].includes(n.dir)
          && composition.nodes.slice(0, i).some(p => p.id === n.parent)))) {
    const c = {...composition,freePlacement:true,strictPanels:true};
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
    for (const [k, hi] of Object.entries({from: 30, to: 30, kw: .8, kt: .8, kl: .1}))
      material[k] = valid(saved.material?.[k], k === 'from' || k === 'to' ? 5 : 0, hi, materialDefaults[k]);
    if(Object.hasOwn(woods,saved.material?.species))material.species=saved.material.species;
    material.density=material.species==='custom'?valid(saved.material?.density,100,1500,500):woods[material.species][2];
    const active = c.nodes.some(n => n.id === saved.active) ? saved.active : c.nodes[0].id;
    return {c,active,material};
  }
  throw new Error('Invalid composition');
}
