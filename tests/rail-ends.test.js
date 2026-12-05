import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRailSolids} from '../src/rail-ends.js';
import {otherRailIntersections} from '../src/rail-intersections.js';
import {preset} from '../src/composition.js';
import {buildFrame} from '../src/model.js';
import {add, cross, dist, dot, sub, unit} from '../src/geometry.js';

const at = [0, 0, 0];
const flat = [[-.05, -.04], [.05, -.04], [.05, 0], [-.05, 0]];
function rail(b, {a = at, n = [0, 1, 0], section = flat, ...opts} = {}) {
 const u = unit(sub(b, a));
 return {a, b, section, frame: {u, side: cross(n, u), n}, ...opts};
}
const close = (a, b, tol = 1e-8) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const vertices = solid => solid.surfaces.flat();
function volume(solid) {
 return solid.surfaces.reduce((sum, p) => sum + p.slice(2).reduce((v, _, i) => v + dot(p[0], cross(p[i + 1], p[i + 2])) / 6, 0), 0);
}

test('две рейки под 90° получают одну плоскость 45° и совпадающие торцы', () => {
 const [a, b] = buildRailSolids([rail([1, 0, 0]), rail([0, 0, 1])]);
 for (const solid of [a, b]) {
  assert.ok(solid.valid);
  assert.equal(solid.endAPlanes.length, 1);
  close(solid.endAPlanes[0].cut, 45);
  close(solid.endAPlanes[0].contactArea, solid.endAPlanes[0].area);
  close(solid.endBPlanes[0].cut, 0);
  assert.equal(solid.pieces.length, 1);
  close(volume(solid), .004);
 }
 const n = a.endAPlanes[0].normal;
 close(dist(add(n, b.endAPlanes[0].normal), at), 0);
 const border = solid => vertices(solid).filter(p => Math.abs(dot(n, p)) < 1e-8);
 assert.ok(border(a).every(p => border(b).some(q => dist(p, q) < 1e-8)));
 assert.ok(vertices(a).every(p => dot(n, p) <= 1e-8));
 assert.ok(vertices(b).every(p => dot(n, p) >= -1e-8));
});

test('стык неравных сечений сообщает фактическую общую площадь запилов', () => {
 const narrow = [[-.025, -.04], [.025, -.04], [.025, 0], [-.025, 0]];
 const [a, b] = buildRailSolids([rail([1, 0, 0]), rail([0, 0, 1], {section: narrow})]);
 const wide = a.endAPlanes[0], mate = b.endAPlanes[0];
 close(wide.contactArea, wide.area / 2);
 close(mate.contactArea, mate.area);
 assert.equal(a.endBPlanes[0].contactArea, null);
});

test('запилы совпадают с правильным торцом и дают контур фактического контакта', () => {
 const [a, b] = buildRailSolids([rail([1, 0, 0]), rail(at, {a: [0, 0, 1]})]);
 const own = a.endAPlanes[0], mate = b.endBPlanes[0];
 assert.equal(own.neighbourEnd, 'B');
 assert.equal(mate.neighbourEnd, 'A');
 close(own.contactRatio, 1);
 close(a.endAContact.contactArea, own.contactArea);
 assert.equal(b.endAContact.contactArea, null);
 assert.ok(own.contactPolygons.flat().every(p => Math.abs(dot(own.normal, p)) < 1e-8));
 assert.deepEqual(own.contactPolygons[0], mate.contactPolygons[0].toReversed());
});

test('общая точка, общая кромка и зазор не дают площадку контакта', () => {
 const caps = [
  [[.05, 0], [.1, 0], [.1, .04], [.05, .04]],
  [[-.05, 0], [.05, 0], [.05, .04], [-.05, .04]],
  [[-.05, .01], [.05, .01], [.05, .05], [-.05, .05]]
 ];
 for (const section of caps) {
  const [a, b] = buildRailSolids([rail([1, 0, 0]), rail([0, 0, 1], {section})]);
  assert.ok(a.valid && b.valid);
  for (const s of [a, b]) {
   assert.equal(s.endAPlanes[0].contactArea, 0);
   assert.equal(s.endAPlanes[0].contactRatio, 0);
   assert.deepEqual(s.endAPlanes[0].contactPolygons, []);
   assert.equal(s.endAContact.contactArea, 0);
  }
 }
});

test('узел с тремя лучами режется по парным плоскостям без пересечения тел', () => {
 const rails = [0, 120, 240].map(a => rail([Math.cos(a * Math.PI / 180), 0, Math.sin(a * Math.PI / 180)]));
 const solids = buildRailSolids(rails);
 for (const [i, solid] of solids.entries()) {
  assert.ok(solid.valid);
  assert.equal(solid.endAPlanes.length, 2);
  for (const plane of solid.endAPlanes) {
   close(plane.cut, 30);
   assert.ok(vertices(solid).every(p => dot(plane.normal, p) <= 1e-8));
   assert.ok(vertices(solids[plane.neighbour]).every(p => dot(plane.normal, p) >= -1e-8));
  }
  assert.ok(solids.every(o => o.surfaces.length > 0) && rails[i].b.every(Number.isFinite));
 }
});

test('входящий скос сохраняет вогнутый профиль без внутренней грани в 3D', () => {
 const section = [[-.05, -.02], [.05, -.02], [.05, .02], [0, 0], [-.05, .02]];
 const [solid] = buildRailSolids([rail([1, 0, 0], {section})]);
 assert.ok(solid.valid);
 assert.equal(solid.pieces.length, 2);
 assert.equal(solid.pieces.flat().length, solid.surfaces.length + 2);
 assert.ok(solid.surfaces.every(p => p.some(v => Math.abs(v[2]) > 1e-8)));
 close(volume(solid), .003);
});

test('граница основания отсекает нижнюю половину рейки на уровне пола', () => {
 const [solid] = buildRailSolids([rail([1, 2, 0], {a: [0, 2, 0], n: [0, 0, 1], floorY: 2})]);
 assert.ok(solid.valid && solid.groundCut);
 assert.ok(vertices(solid).every(p => p[1] >= 2 - 1e-8));
 close(volume(solid), .002);
});

test('непрактичные короткие и параллельные узлы оставляют диагностику вместо призмы', () => {
 const tiny = buildRailSolids([rail([.03, 0, 0]), rail([0, 0, 1])]);
 assert.deepEqual(tiny[0].issues, ['ends']);
 assert.deepEqual(tiny[0].surfaces, []);
 const longTip = buildRailSolids([rail([.06, 0, 0]), rail([0, 0, 1])]);
 assert.deepEqual(longTip[0].issues, ['ends']);
 const duplicates = buildRailSolids([rail([1, 0, 0]), rail([2, 0, 0])]);
 assert.ok(duplicates.every(s => !s.valid && s.issues.includes('parallel')));
 const insufficient = buildRailSolids([rail([1, 0, 0], {issues: ['depth']})]);
 assert.ok(!insufficient[0].valid && !insufficient[0].pieces.length);
});

test('вылет затенённой плоскости не делает реальное тело непригодным', () => {
 const a = Math.PI / 12;
 const [solid] = buildRailSolids([rail([.6, 0, 0]), ...[-1, 1].map(s => rail([2 * Math.cos(a), 0, s * 2 * Math.sin(a)]))]);
 assert.ok(solid.valid);
 assert.ok(vertices(solid).every(p => p[0] >= -1e-8));
 close(solid.endAContact.overhang, 0);
});

test('разные углы могут занимать общий осевой диапазон при раздельных запилах каждого волокна', () => {
 const b = [.08, 0, 0];
 const [solid] = buildRailSolids([
  rail(b), rail([0, 0, 1]), rail([-1, 0, 0]), rail([.08, 0, -1], {a: b}), rail([1.08, 0, 0], {a: b})
 ]);
 assert.ok(solid.valid);
 close(volume(solid), .00022);
});

test('узкая рейка у пола получает два контактных торца при выходе усов на бок', () => {
 const b = [.18523, 0, 0], n = [0, 0, 1];
 const section = [[0, -.045], [.095, -.045], [.095, 0], [0, 0]];
 const rods = [rail(b, {n, section, floorY: 0}), rail([0, 1, 0], {n, floorY: 0}),
  rail([b[0], 1, 0], {a: b, n, floorY: 0})];
 const solids = buildRailSolids(rods), [base] = solids;
 assert.ok(base.valid && base.limitedSection);
 assert.deepEqual(base.issues, ['trimmed-section']);
 assert.ok(base.endAContact.contactArea > 0 && base.endBContact.contactArea > 0);
 close(base.sectionWidthLoss, 2.385);
 assert.ok(vertices(base).every(p => p[1] <= b[0] / 2 + 1e-8));
 assert.deepEqual(otherRailIntersections(rods, solids), []);
 rods[1].issues = ['depth'];
 const [unsupported] = buildRailSolids(rods);
 assert.equal(unsupported.valid, false);
 assert.deepEqual(unsupported.issues, ['ends']);
});

test('стык куполов 9 × 8 и 6 × 6 м сохраняет посадку реек у пола с сечением 95 × 45 мм', () => {
 const c = preset('row', 2, true);
 c.shedCrown = true;
 c.stock = {width: 95, depth: 45};
 Object.assign(c.nodes[0], {w: 9, l: 8, h: 4});
 Object.assign(c.nodes[1], {bearing: 5, depth: 2.8, offset: .4});
 const {rails} = buildFrame(c);
 for (const key of ['invalid', 'clashes', 'noContact', 'unsupportedEnds']) assert.equal(rails.validation[key], 0);
});

test('ряд из трёх сближенных куполов сохраняет тело прежде ошибочно отброшенной рейки', () => {
 const config = preset('row', 3);
 config.stock = {compensate: true};
 for (const node of config.nodes.slice(1)) node.depth = 2.5;
 const {rails, joints} = buildFrame(config);
 assert.equal(joints.length, 2);
 assert.equal(rails.validation.invalid, 0);
 assert.ok(rails.rails[124].solid.valid);
 assert.ok(rails.rails[192].solid.valid);
});

test('общий осевой узел сам по себе не скрывает пересечение тел', () => {
 const rails = [rail([1, 0, 0]), rail([2, 0, 0])];
 const solids = rails.map(r => buildRailSolids([r])[0]);
 assert.deepEqual(otherRailIntersections(rails, solids), [[0, 1]]);
});
