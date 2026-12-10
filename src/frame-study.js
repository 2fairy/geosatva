// Relative vertical compliance only. Horizontal motion and end rotations
// are restrained. Common E and gravity cancel in the ranking.
import {timberStudy} from './timber.js';
export function frameStudy(model,material) {
  const timber=timberStudy(model,material);
  if(model.opening)return {...timber,upperMass:0,sites:[],resolved:false};
  const nodes = new Map();
  function vertex(p) {
    const key = p.map(x => Math.round(x * 1e6)).join('/');
    if (!nodes.has(key)) nodes.set(key, {p, mass:0, links:[], deflection:0});
    return nodes.get(key);
  }
  let upperMass = 0;
  const upper = new Set(model.parts.filter(p => p.dir === 'top').map(p => p.id));
  for (const rail of model.rails.rails) {
    const a = vertex(rail.a), b = vertex(rail.b);
    const length = Math.hypot(...a.p.map((x,i) => x-b.p[i]));
    if (!length) continue;
    const area = rail.width * rail.depth / 1e6;
    const mass = timber.rails[rail.index].mass;
    a.mass += mass/2;
    b.mass += mass/2;
    if (rail.owners.length && rail.owners.every(id => upper.has(id))) upperMass += mass;
    const vertical = ((a.p[1]-b.p[1])/length)**2;
    // Do not assume composite action between the three blanks. The ranking
    // uses the sum of their individual weak-axis inertias, without fasteners.
    const weak=rail.bundle?.depth??Math.min(rail.width,rail.depth);
    const inertia = area * (weak/1000)**2 / 12;
    const stiffness = vertical*area/length + (1-vertical)*12*inertia/length**3;
    a.links.push({node:b, stiffness});
    b.links.push({node:a, stiffness});
  }
  const all = [...nodes.values()];
  const {mass}=timber;
  const result = {...timber,upperMass,sites:[],resolved:false};
  if(timber.missing)return result;
  const grounded = new Set(all.filter(n => n.p[1] <= 1e-5));
  for (const n of grounded) for (const link of n.links) grounded.add(link.node);
  if (!mass || model.postStudy?.posts.length) return result;
  if (grounded.size !== all.length) {
    result.detached = true;
    // Mark the lower rim of the disconnected component for inspection.
    const floating = all.filter(n => !grounded.has(n));
    const rim = floating.filter(n => n.links.every(l => l.node.p[1] >= n.p[1]-1e-6));
    rim.sort((a,b) => b.mass-a.mass);
    for (const n of rim) {
      if (result.sites.length === 4) break;
      if (result.sites.every(p => Math.hypot(p[0]-n.p[0],p[2]-n.p[2]) >= 1)) result.sites.push(n.p);
    }
    return result;
  }
  const free = all.filter(n => n.p[1] > 1e-5);
  for (const n of free) n.total = n.links.reduce((sum,l) => sum+l.stiffness,0);
  for (let step=0; step<1200; step++) {
    let residual = 0;
    for (const n of free) {
      let load = n.mass;
      for (const l of n.links) load += l.stiffness*l.node.deflection;
      residual += Math.abs(load-n.total*n.deflection);
      n.deflection = load/n.total;
    }
    if (residual < mass*1e-5) { result.resolved=true; break; }
  }
  if (!result.resolved) return result;
  free.sort((a,b) => b.deflection-a.deflection);
  for (const n of free) {
    if (n.deflection < free[0].deflection*.65 || result.sites.length >= 4) break;
    if (result.sites.every(p => Math.hypot(p[0]-n.p[0],p[2]-n.p[2]) >= 1)) result.sites.push(n.p);
  }
  return result;
}
