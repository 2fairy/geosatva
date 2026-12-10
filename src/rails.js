import {add, cross, dist, dot, mag, mean, mul, sub, unit, defaults} from './geometry.js';
import {modularShell} from './modular-shell.js';

export const DEFAULT_RAIL_STOCK = Object.freeze({width: defaults.breadth, depth: defaults.thick, proportional: false, compensate: false});
const RAD = 180 / Math.PI;
const EPS = 1e-9;
const GEOMETRY_TOLERANCE = 1e-6; // metres
const without = (v, axis) => sub(v, mul(axis, dot(v, axis)));

function containsEdge(face, a, b) {
 return face.p.some((p, i) => {
  const q = face.p[(i + 1) % face.p.length];
  const span = sub(q, p);
  const length = mag(span);
  if (length <= EPS) return false;
  const axis = mul(span, 1 / length);
  return [a, b].every(v => {
   const offset = sub(v, p);
   const t = dot(offset, axis);
   return t >= -GEOMETRY_TOLERANCE && t <= length + GEOMETRY_TOLERANCE &&
    mag(without(offset, axis)) <= GEOMETRY_TOLERANCE;
  });
 });
}

// Width crosses the seam in the section plane. Depth is along the normal
// bisector. The outside profiles meet exactly along the model edge.
export function railSection(edge, faces, width, depth) {
 const span = sub(edge.b, edge.a);
 const length = mag(span);
 const u = length > EPS ? unit(span) : [1, 0, 0];
 const axes = faces.map(f => f ? without(f.n, u) : [0, 0, 0]);
 const normalSum = axes.reduce(add, [0, 0, 0]);
 const edgeNormal = without(edge.n ?? [0, 0, 0], u);
 const fallback = mag(edgeNormal) > EPS ? edgeNormal : without(Math.abs(u[1]) < .9 ? [0, 1, 0] : [1, 0, 0], u);
 const n = unit(mag(normalSum) > EPS ? normalSum : fallback);
 const side = cross(n, u);
 const halfWidth = width / 2000;
 const bottomDepth = depth / 1000;
 const issues = [];
 const sectionBlank = [[-halfWidth, -bottomDepth], [halfWidth, -bottomDepth], [halfWidth, 0], [-halfWidth, 0]];
 const profile = {frame: {u, n, side}, width, depth, issues, section: sectionBlank, fold: null, bevel: null,
  loss: null, remaining: null, requiredDepth: null, maxWidth: null};
 // Two faces must own and contain the entire edge. The ground perimeter has one face.
 if (!(length > EPS) || faces.length < 1 || faces.length > 2 ||
     axes.some((v, i) => !(mag(v) > EPS) || Math.abs(dot(u, faces[i].n)) > 1e-7) ||
     faces.some(f => !containsEdge(f, edge.a, edge.b))) {
  issues.push('faces');
  return profile;
 }
 let fold = 0;
 if (faces.length === 2) {
  const [a, b] = axes.map(unit);
  const unsigned = Math.atan2(mag(cross(a, b)), dot(a, b));
  if (Math.PI - unsigned < 1e-7) {
   issues.push('fold');
   return profile;
  }
  if (unsigned > EPS) {
   const mid = mean([edge.a, edge.b]);
   const [intoA, intoB] = faces.map(f => without(sub(mean(f.p), mid), u));
   if (mag(intoA) < EPS || mag(intoB) < EPS) {
    issues.push('faces');
    return profile;
   }
   const sideA = dot(side, intoA);
   const sideB = dot(side, intoB);
   const sense = dot(a, unit(intoB)) + dot(b, unit(intoA));
   if (sideA * sideB >= 0 || Math.abs(sense) <= EPS) {
    issues.push('fold');
    return profile;
   }
   fold = sense > 0 ? -unsigned : unsigned;
  }
 }
 const bevel = Math.abs(fold) / 2;
 const slope = Math.tan(bevel);
 const loss = width / 2 * slope;
 const remaining = depth - loss;
 Object.assign(profile, {fold: fold * RAD, bevel: bevel * RAD, loss, remaining, requiredDepth: loss, maxWidth: slope > EPS ? 2 * depth / slope : null});
 if (remaining <= GEOMETRY_TOLERANCE * 1000) {
  issues.push('depth');
  return profile;
 }
 if (faces.length === 1) {
  // Seat a ground rail on the perimeter with all of its width inside the face.
  const positive = dot(side, sub(mean(faces[0].p), edge.a)) > 0;
  const [lo, hi] = positive ? [0, halfWidth * 2] : [-halfWidth * 2, 0];
  profile.section = [[lo, -bottomDepth], [hi, -bottomDepth], [hi, 0], [lo, 0]];
 } else if (bevel > EPS) {
  const shoulder = -Math.sign(fold) * loss / 1000;
  // The convex blank starts at the ridge. The concave blank starts at both shoulders.
  const bottom = Math.max(0, shoulder) - bottomDepth;
  profile.section = [[-halfWidth, bottom], [halfWidth, bottom], [halfWidth, shoulder], [0, 0], [-halfWidth, shoulder]];
 }
 return profile;
}

function medianSide(faces,kind='hex') {
 const lengths = faces.filter(f => f.kind === kind).flatMap(f => f.p.map((p, i) => dist(p, f.p[(i + 1) % f.p.length]))).sort((a, b) => a - b);
 if (!lengths.length) return null;
 const half = Math.floor(lengths.length / 2);
 return (lengths[half] + lengths[Math.floor((lengths.length - 1) / 2)]) / 2;
}
let baseline;

function stockFor({parts,system}, options) {
 baseline ??= medianSide(modularShell(defaults.w, defaults.l, defaults.h, 1).faces);
 return Object.fromEntries(parts.map(part => {
  // Compare full cell edges to the same physical reference across systems.
  const kind=system==='tria'?'triangle':system==='zome'?'diamond':'hex';
  const median = medianSide(part.local.faces,kind);
  const scale = options.proportional && median ? median / baseline : 1;
  return [part.id, {width: options.width * scale, depth: options.depth * scale, scale}];
 }));
}

// Distance required for a square-ended prism to sit fully on its side of
// each angular bisector at a node. This describes the area for end joinery.
// The untrimmed profile stays visible, with independent end-cut design pending.
function checkEnds(rails) {
 const coordinate = x => Math.floor(x / GEOMETRY_TOLERANCE);
 const nodes = new Map();
 const adj = [-1, 0, 1];
 const near = point => {
  const [x, y, z] = point.map(coordinate);
  const master = [x, y, z].join('/');
  const contains = node => dist(node.point, point) <= GEOMETRY_TOLERANCE;
  const exact = nodes.get(master)?.find(contains);
  if (exact) return exact;
  for (const i of adj) for (const j of adj) for (const k of adj) {
   if (!(i || j || k)) continue;
   const bucket = nodes.get([x + i, y + j, z + k].join('/'));
   const found = bucket?.find(contains);
   if (found) return found;
  }
  const n = {point, entries: []};
  if (!nodes.has(master)) nodes.set(master, []);
  nodes.get(master).push(n);
  return n;
 };
 for (const rail of rails) {
  near(rail.a).entries.push({rail, ray: rail.frame.u, end: 'endA'});
  near(rail.b).entries.push({rail, ray: mul(rail.frame.u, -1), end: 'endB'});
 }
 for (const node of [...nodes.values()].flat()) for (const entry of node.entries) {
  const {rail, ray, end} = entry;
  const section = rail.section.map(([x, y]) => add(mul(rail.frame.side, x), mul(rail.frame.n, y)));
  let setback = 0;
  for (const other of node.entries) {
   if (other === entry) continue;
   const v = sub(ray, other.ray);
   const d = mag(v);
   if (d <= EPS) {
    if (!rail.issues.includes('parallel')) rail.issues.push('parallel');
    continue;
   }
   const split = mul(v, 1 / d);
   setback = Math.max(setback, -Math.min(...section.map(p => dot(split, p))) / (d / 2));
  }
  rail[end] = setback * 1000;
 }
 for (const rail of rails) {
  rail.clearLength = dist(rail.a, rail.b) * 1000 - rail.endA - rail.endB;
  if (rail.clearLength <= GEOMETRY_TOLERANCE * 1000) rail.issues.push('ends');
  rail.fit = rail.issues.length === 0;
 }
}

function summary(rails, stock) {
 const good = rails.filter(r => Number.isFinite(r.bevel));
 const min = good.length ? Math.min(...good.map(r => r.remaining)) : null;
 return {...stock, count: rails.length, seams: rails.filter(r => r.seam).length,
  insufficient: rails.filter(r => !r.fit).length, insufficientSeams: rails.filter(r => r.seam && !r.fit).length,
  maxBevel: good.length ? Math.max(...good.map(r => r.bevel)) : null,
  maxLoss: good.length ? Math.max(...good.map(r => r.loss)) : null,
  minRemaining: min, maxRequiredDepth: good.length ? Math.max(...good.map(r => r.requiredDepth)) : null,
  maxEnd: Math.max(0, ...rails.map(r => Math.max(r.endA, r.endB)))};
}

export function buildRails(model, settings = {}) {
 const options = {...DEFAULT_RAIL_STOCK, ...settings};
 if (![options.width, options.depth].every(x => Number.isFinite(x) && x > 0)) throw new RangeError('Сечение рейки должно быть положительным');
 const stock = stockFor(model, options);
 // One blank for the whole editor assembly, even when scaling with edge length.
 if(model.strictPanels && options.proportional && model.parts.length>1){
  const scale=Math.max(...Object.values(stock).map(s=>s.scale));
  for(const id in stock)stock[id]={width:options.width*scale,depth:options.depth*scale,scale};
 }
 const faces = new Map(model.faces.map(f => [f.faceKey, f]));
 const inputs = model.edges.map(edge => {
  // A shared rail uses the larger section to represent both adjacent domes.
  const scale = Math.max(...edge.owners.map(id => stock[id].scale));
  return {edge, scale, faces: edge.signature.split(',').map(id => {
   const face=faces.get(id),direction=edge.faceDirections?.[id];
   if(!model.freePlacement||!face||!direction)return face;
   // The union can split a single planar panel into convex fragments. The
   // signed boundary sweep tells which side of this actual interval is inside.
   const mid=mean([edge.a,edge.b]),into=mul(cross(face.n,sub(edge.b,edge.a)),direction/2);
   return {...face,p:[edge.a,edge.b,add(mid,into)]}
  })};
 });
 const profiles = inputs.map(i => railSection(i.edge, i.faces, options.width * i.scale, options.depth * i.scale));
 // One baseline stock depth across the composition. Normalize each loss by
 // its own scale, so compensation still gives the requested retained depth.
 const extra = options.compensate ? Math.max(0, ...profiles.map((p, i) => (p.loss ?? 0) / inputs[i].scale)) : 0;
 const effectiveDepth = options.depth + extra;
 for (const section of Object.values(stock)) section.depth = effectiveDepth * section.scale;
 const upper=new Set(model.parts.filter(p=>p.dir==='top').map(p=>p.id));
 const rails = inputs.map(({edge, scale, faces}, index) => {
  const section = extra > 0 ? railSection(edge, faces, options.width * scale, effectiveDepth * scale) : profiles[index];
  // A deep valley can leave only a sliver below the V. Rotate the same
  // blank about the edge, keeping the panel lines and both outer slopes.
  if(model.strictPanels && edge.seam && !edge.owners.some(id=>upper.has(id)) && section.fold<0 && section.width>section.depth){
   // Two upright blanks form the V. A third lies flat below them, trimmed
   // to their combined width. The groove must stay in the upright pair.
   const {width,depth}=section;
   if(2*depth<=width){
    const beam=railSection(edge,faces,2*depth,width+depth);
    if(beam.fold<0 && beam.remaining>depth+GEOMETRY_TOLERANCE*1000)
     return {...edge,...beam,index,scale,edgewise:true,bundle:{width,depth}};
   }
   const upright=railSection(edge,faces,section.depth,section.width);
   if(upright.remaining>section.remaining && (!options.compensate || upright.remaining>=options.depth*scale))
    return {...edge,...upright,index,scale,edgewise:true};
  }
  return {...edge, ...section, index, scale};
 });
 checkEnds(rails);
 const maxScale = Object.keys(stock).length ? Math.max(...Object.values(stock).map(s => s.scale)) : 1;
 return {rails, settings: options, effectiveDepth, summaries: {
  all: summary(rails, {width: options.width * maxScale, depth: effectiveDepth * maxScale, scale: maxScale}),
  byOwner: Object.fromEntries(model.parts.map(p => [p.id, summary(rails.filter(r => r.owners.includes(p.id)), stock[p.id])]))
 }};
}
