import {add, cross, dist, dot, mag, mean, mul, sub, unit} from './geometry.js';

const EPS = 1e-9;
const NODE_TOLERANCE = 1e-6;
const CONTACT_AREA_TOLERANCE = NODE_TOLERANCE ** 2 * 1e6;
const DEGREES = 180 / Math.PI;
const INVALID_SECTION = new Set(['depth', 'fold', 'faces']);
const WORLD_Y = [0, 1, 0];
const clamp = x => Math.max(-1, Math.min(1, x));
const bad = (issue, endAPlanes = [], endBPlanes = []) => ({
 surfaces: [], pieces: [], valid: false, issues: [issue], endAPlanes, endBPlanes, groundCut: false
});

function groupEnds(rails) {
 const bins = new Map();
 return rails.map((rail, index) => {
  const d = sub(rail.b, rail.a);
  const u = mag(d) > NODE_TOLERANCE ? unit(d) : null;
  if (!u) return [];
  return [rail.a, rail.b].map((p, end) => {
   const cell = p.map(x => Math.floor(x / NODE_TOLERANCE));
   let node;
   for (let x = -1; x <= 1 && !node; x++) for (let y = -1; y <= 1 && !node; y++) for (let z = -1; z <= 1 && !node; z++) {
    const bin = bins.get(add(cell, [x, y, z]).join('/'));
    node = bin?.find(n => dist(n.p, p) <= NODE_TOLERANCE);
   }
   if (!node) {
    node = {p, rays: []};
    const key = cell.join('/');
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(node);
   }
   const ray = end === 0 ? u : mul(u, -1);
   node.rays.push({index, ray, end: end === 0 ? 'A' : 'B'});
   return {node, ray};
  });
 });
}

function endPlanes({node, ray}, index) {
 const others = node.rays.filter(r => r.index !== index);
 if (!others.length) return [{normal: mul(ray, -1), cut: 0, point: node.p, neighbour: null, neighbourEnd: null}];
 return others.map(({ray: neighbourDirection, index: neighbour, end: neighbourEnd}) => {
  const d = sub(neighbourDirection, ray);
  if (mag(d) <= 1e-8) return null;
  const normal = unit(d);
  return {normal, cut: Math.acos(clamp(-dot(normal, ray))) * DEGREES, point: node.p, neighbour, neighbourEnd};
 });
}

// On an upright perimeter rail, the original face starts at floor level.
// Opposing mitres can meet inside its upper edge and leave a continuous body
// at the floor. Keep the actual cut for inspection and report the lost section.
function perimeterSection(rail) {
 const {side, n} = rail.frame, floor = rail.floorY;
 return Number.isFinite(floor) && Math.abs(rail.a[1] - floor) <= NODE_TOLERANCE &&
  Math.abs(rail.b[1] - floor) <= NODE_TOLERANCE && Math.abs(n[1]) <= NODE_TOLERANCE &&
  Math.abs(Math.abs(side[1]) - 1) <= NODE_TOLERANCE &&
  rail.section.length === 4 && rail.section.every(([s]) => s * side[1] >= -NODE_TOLERANCE) &&
  rail.section.some(([s]) => Math.abs(s) <= NODE_TOLERANCE);
}

function tidy(poly) {
 const kept = poly.filter((p, i) => dist(p, poly[(i + 1) % poly.length]) > EPS);
 if (kept.length < 3) return [];
 return kept.filter((p, i) => {
  const a = sub(p, kept[(i + kept.length - 1) % kept.length]);
  const b = sub(kept[(i + 1) % kept.length], p);
  return mag(cross(a, b)) > EPS * Math.max(mag(a), mag(b));
 });
}

function clipRing(poly, signed, onCut = () => {}) {
 const out = [];
 for (const [i, p] of poly.entries()) {
  const q = poly[(i + 1) % poly.length], a = signed(p), b = signed(q);
  if (a <= EPS) out.push(p);
  if (Math.abs(a) <= EPS) onCut(p);
  if ((a < -EPS && b > EPS) || (a > EPS && b < -EPS)) {
   const intersection = add(p, mul(sub(q, p), a / (a - b)));
   out.push(intersection);
   onCut(intersection);
  }
 }
 return tidy(out);
}

function convex(poly) {
 return poly.every((p, i) => {
  const q = poly[(i + 1) % poly.length], r = poly[(i + 2) % poly.length];
  const a = sub(q, p), b = sub(r, q);
  return a[1] * b[2] - a[2] * b[1] >= -EPS * Math.max(mag(a), mag(b));
 });
}

function sections(section) {
 let ring = tidy(section.map(([s, t]) => [0, s, t]));
 if (ring.length < 3) return [];
 const winding = ring.reduce((s, p, i) => s + cross(p, ring[(i + 1) % ring.length])[0], 0);
 if (Math.abs(winding) < EPS * EPS) return [];
 if (winding < 0) ring = ring.toReversed();
 if (convex(ring)) return [{ring, split: false}];
 // Valley profile has one reentrant corner on the axis. The two sides are convex.
 const halves = [clipRing(ring, p => p[1]), clipRing(ring, p => -p[1])];
 if (!halves.every(h => h.length >= 3 && convex(h))) return [];
 return halves.map(ring => ({ring, split: true}));
}

function prism({ring, split}, min, max) {
 const a = ring.map(p => [min, p[1], p[2]]), b = ring.map(p => [max, p[1], p[2]]);
 return [{p: a.toReversed(), stockEnd: true}, {p: b, stockEnd: true}, ...ring.map((_, i) => {
  const j = (i + 1) % ring.length;
  return {p: [a[i], a[j], b[j], b[i]], interior: split && Math.abs(a[i][1]) < EPS && Math.abs(a[j][1]) < EPS};
 })];
}

function sortedCap(points, normal) {
 if (points.length < 3) return [];
 const mid = mean(points);
 const ref = Math.abs(normal[0]) < .8 ? [1, 0, 0] : [0, 1, 0];
 const u = unit(cross(ref, normal)), v = cross(normal, u);
 const angle = p => Math.atan2(dot(sub(p, mid), v), dot(sub(p, mid), u));
 return tidy(points.sort((p, q) => angle(p) - angle(q)));
}

function area(poly) {
 return poly.slice(2).reduce((sum, p, i) => sum + mag(cross(sub(poly[i + 1], poly[0]), sub(p, poly[0]))) / 2, 0);
}

function profileOverlap(a, b, normal) {
 let common = a;
 for (let i = 0; i < b.length && common.length >= 3; i++) {
  const p = b[i], q = b[(i + 1) % b.length];
  const outward = unit(cross(sub(q, p), normal));
  common = clipRing(common, v => dot(sub(v, p), outward));
 }
 return common;
}

function trim(faces, normal, at, tag) {
 const signed = p => dot(normal, p) - at;
 const ds = faces.flatMap(f => f.p.map(signed));
 if (!ds.some(t => t > EPS)) return faces;
 if (!ds.some(t => t < -EPS)) return [];
 const cuts = [];
 const unique = p => {
  if (!cuts.some(q => dist(p, q) <= EPS)) cuts.push(p);
 };
 const out = faces.map(f => ({...f, p: clipRing(f.p, signed, unique)})).filter(f => f.p.length >= 3);
 const cap = sortedCap(cuts, normal);
 if (cap.length >= 3) out.push({p: cap, tag});
 return out;
}

function finish(rail, ends, index) {
 if (ends.length !== 2) return bad('zero-length');
 if (!rail.section?.length || rail.issues?.some(issue => INVALID_SECTION.has(issue))) return bad('section');
 if (!rail.frame) return bad('section');
 const {u, side, n} = rail.frame, axes = [u, side, n];
 const pieces = sections(rail.section);
 if (!pieces.length) return bad('section');
 const caps = ends.map(e => endPlanes(e, index));
 if (caps.flat().includes(null)) return bad('parallel');
 const length = dist(rail.a, rail.b);
 const limits = caps.map(planes => planes.map(plane => {
  const local = axes.map(axis => dot(plane.normal, axis));
  return {local, at: dot(plane.normal, sub(plane.point, rail.a)), plane};
 }));
 const cutPositions = limits.map(end => rail.section.map(([s, t]) =>
  end.map(({local, at}) => (at - local[1] * s - local[2] * t) / local[0])
 ));
 const [start, finish] = cutPositions;
 // Check clearance along the same fibre. Each pair of cuts is affine across the section.
 if (![...start.flat(), ...finish.flat()].every(Number.isFinite)) return bad('ends', ...caps);
 const limited = start.some((cuts, i) => Math.min(...finish[i]) - Math.max(...cuts) <= NODE_TOLERANCE);
 if (limited && (!perimeterSection(rail) || ends.some(e => e.node.rays.length < 2))) return bad('ends', ...caps);
 // An extreme of an individual plane may lie outside the cut body. Test the
 // overhang limit on the remaining stock after every cut.
 const padding = 4 * EPS / Math.min(...limits.flat().map(({local}) => Math.abs(local[0])));
 const min = Math.max(-length / 2 - NODE_TOLERANCE, Math.min(...start.flat()) - padding);
 const max = Math.min(1.5 * length + NODE_TOLERANCE, Math.max(...finish.flat()) + padding);

 const cutFloor = Number.isFinite(rail.floorY);
 const toWorld = p => axes.reduce((v, axis, i) => add(v, mul(axis, p[i])), rail.a);
 const reverse = dot(cross(u, side), n) < 0;
 const cells = pieces.map(profile => {
  let fs = prism(profile, min, max);
  for (const {local, at, plane} of limits.flat()) fs = trim(fs, local, at, plane);
  if (cutFloor) fs = trim(fs, axes.map(axis => -dot(WORLD_Y, axis)), rail.a[1] - rail.floorY, 'floor');
  return fs.map(f => ({...f, p: (reverse ? f.p.toReversed() : f.p).map(toWorld)}));
 }).filter(piece => piece.length);
 if (!cells.length) return bad(cutFloor ? 'ground' : 'ends', ...caps);
 const all = cells.flat();
 if (all.some(f => f.stockEnd)) return bad('ends', ...caps);
 // A valley half may lie wholly below the floor. If its partner survives, the
 // formerly internal split face can then be exposed by that coincident cut.
 const hidden = cells.length === pieces.length && cells.length > 1;
 const widthLoss = limited ? Math.max(0,
  Math.max(...rail.section.map(([s]) => s * side[1])) -
  Math.max(...all.flatMap(f => f.p.map(p => p[1] - rail.floorY)))) * 1000 : 0;
 const describe = planes => planes.flatMap(plane => {
  const polygons = all.filter(f => f.tag === plane).map(f => f.p);
  return polygons.length ? [{
   ...plane, polygons, area: polygons.reduce((sum, p) => sum + area(p) * 1e6, 0),
   contactArea: plane.neighbour === null ? null : 0,
   contactRatio: plane.neighbour === null ? null : 0,
   contactPolygons: []
  }] : [];
 });
 return {
  surfaces: all.filter(f => !f.interior || !hidden).map(f => f.p),
  pieces: cells.map(fs => fs.map(f => f.p)),
  valid: true,
  issues: limited ? ['trimmed-section'] : [],
  limitedSection: limited,
  sectionWidthLoss: widthLoss,
  endAPlanes: describe(caps[0]),
  endBPlanes: describe(caps[1]),
  groundCut: all.some(f => f.tag === 'floor') || (cutFloor && cells.length < pieces.length)
 };
}

// A shared node partitions incident rays by their angular bisectors. Each
// neighbour uses the opposite half-space, so their trimmed solids cannot
// overlap by positive volume around that node.
export function buildRailSolids(rails) {
 const ends = groupEnds(rails);
 const solids = rails.map((rail, index) => finish(rail, ends[index], index));
 let lostContact;
 do {
  measureContacts(solids);
  lostContact = false;
  for (const [i, solid] of solids.entries()) {
   if (!solid.limitedSection) continue;
   if ([solid.endAPlanes, solid.endBPlanes].every(planes => planes.some(p => p.contactArea > CONTACT_AREA_TOLERANCE))) continue;
   solids[i] = bad('ends', solid.endAPlanes, solid.endBPlanes);
   lostContact = true;
  }
 } while (lostContact);
 for (const [i, s] of solids.entries()) {
  if (!s.valid) continue;
  const rail = rails[i], length = dist(rail.a, rail.b);
  const axis = s.surfaces.flat().map(p => dot(sub(p, rail.a), rail.frame.u));
  s.endAContact = summarizeEnd(s.endAPlanes, ends[i][0], Math.max(0, -Math.min(...axis)));
  s.endBContact = summarizeEnd(s.endBPlanes, ends[i][1], Math.max(0, Math.max(...axis) - length));
 }
 return solids;
}

function measureContacts(solids) {
 const groups = solids.map(s => s.valid ? [s.endAPlanes, s.endBPlanes] : [[], []]);
 for (const a of groups.flat(2)) if (a.neighbour !== null) {
  a.contactArea = a.contactRatio = 0;
  a.contactPolygons = [];
 }
 for (const [i, group] of groups.entries()) for (const [end, planes] of group.entries()) for (const a of planes) {
  if (a.neighbour === null || a.neighbour <= i) continue;
  const b = groups[a.neighbour][a.neighbourEnd === 'A' ? 0 : 1].find(p =>
   p.neighbour === i && p.neighbourEnd === (end === 0 ? 'A' : 'B'));
  if (!b) continue;
  const common = a.polygons.flatMap(p => b.polygons.map(q => profileOverlap(p, q, b.normal))).filter(p => p.length >= 3);
  const contactArea = Math.min(common.reduce((sum, p) => sum + area(p) * 1e6, 0), a.area, b.area);
  if (contactArea <= CONTACT_AREA_TOLERANCE) continue;
  a.contactArea = b.contactArea = contactArea;
  a.contactRatio = contactArea / a.area;
  b.contactRatio = contactArea / b.area;
  a.contactPolygons = common;
  b.contactPolygons = common.map(p => p.toReversed());
 }
}

function summarizeEnd(planes, end, overhang) {
 const area = planes.reduce((sum, p) => sum + p.area, 0);
 const contactArea = end.node.rays.length === 1 ? null : planes.reduce((sum, p) => sum + p.contactArea, 0);
 return {
  area, contactArea, contactRatio: contactArea === null || !area ? null : contactArea / area,
  overhang: overhang <= EPS ? 0 : overhang * 1000
 };
}
