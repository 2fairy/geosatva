import test from 'node:test';
import assert from 'node:assert/strict';
import {add, dist, dot, mag, mul, unit} from '../src/geometry.js';
import {exterior, layout, preset} from '../src/composition.js';
import {buildRails, railSection} from '../src/rails.js';

const near = (a, b, tol = 1e-8) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);
const edge = {a: [0, 0, 0], b: [1, 0, 0], n: [0, 1, 0]};
const face = (dy, dz, n) => ({
 n: unit(n), p: [edge.a, edge.b, [1, dy, dz], [0, dy, dz]]
});
const convex = [face(-1, -1, [0, 1, -1]), face(-1, 1, [0, 1, 1])];
const concave = [face(1, -1, [0, 1, 1]), face(1, 1, [0, 1, -1])];
const world = (s, [x, y]) => add(mul(s.frame.side, x), mul(s.frame.n, y));
const model = (dimensions = {}) => {
 const c = preset('row', 1);
 Object.assign(c.nodes[0], dimensions);
 return exterior(layout(c));
};

test('выпуклый и входящий изгиб 90° дают скос 45° и совпадение обеих пласти с панелями', () => {
 for (const [faces, sign] of [[convex, 1], [concave, -1]]) {
  const rail = railSection(edge, faces, 100, 80);
  assert.deepEqual(rail.issues, []);
  near(rail.fold, sign * 90);
  near(rail.bevel, 45);
  near(rail.loss, 50);
  near(rail.remaining, 30);
  near(rail.maxWidth, 160);
  near(dot(world(rail, rail.section[2]), faces[0].n), 0);
  near(dot(world(rail, rail.section[4]), faces[1].n), 0);
  near(rail.section[2][1], -sign * .05);
  near(rail.section[3][1], 0);
  // The outcome is independent of the order of the adjacent faces.
  near(railSection(edge, [...faces].reverse(), 100, 80).fold, rail.fold);
 }
});

test('угол, ширина и глубина дают проверяемую границу допустимого скоса', () => {
 const wider = railSection(edge, convex, 180, 80);
 assert.deepEqual(wider.issues, ['depth']);
 near(wider.remaining, -10);
 near(railSection(edge, convex, 180, 110).remaining, 20);
 const flat = railSection(edge, [face(0, -1, [0, 1, 0]), face(0, 1, [0, 1, 0])], 100, 80);
 near(flat.loss, 0);
 assert.equal(flat.section.length, 4);
 assert.deepEqual(railSection(edge, [convex[0], {...convex[0], n: mul(convex[0].n, -1)}], 100, 80).issues, ['fold']);
 const missing = railSection({...edge, n: [1, 0, 0]}, [null], 100, 80);
 assert.deepEqual(missing.issues, ['faces']);
 assert.ok([...missing.frame.n, ...missing.frame.u, ...missing.frame.side].every(Number.isFinite));
 const overrun = railSection({...edge, b: [2, 0, 0]}, convex, 100, 80);
 assert.deepEqual(overrun.issues, ['faces']);
});

test('глубина пересчитывается при сплющивании по высоте и ширине', () => {
 const a = buildRails(model()).summaries.all;
 const high = buildRails(model({h: 1})).summaries.all;
 const flat = buildRails(model({h: .2})).summaries.all;
 const narrow = buildRails(model({w: 1})).summaries.all;
 assert.ok(a.maxBevel < high.maxBevel && high.maxBevel < flat.maxBevel);
 assert.ok(a.minRemaining > high.minRemaining && high.minRemaining > flat.minRemaining && flat.minRemaining > 0);
 assert.ok(flat.insufficient > 0, 'резерва по скосу может хватать при слишком близких торцах');
 assert.ok(narrow.minRemaining < 0 && narrow.insufficient > 0);
 assert.ok(buildRails(model({w: 1}), {depth: 120}).summaries.all.minRemaining > 0);
});

test('физическое увеличение прежних блоков увеличивает сечение, более частая сетка оставляет близкий размер', () => {
 const options = {proportional: true, width: 95, depth: 45};
 const base = buildRails(model(), options).summaries.all;
 const scaled = buildRails(model({size: 3, growth: 'scale'}), options).summaries.all;
 const densified = buildRails(model({size: 3, growth: 'blocks'}), options).summaries.all;
 near(base.scale, 1);
 near(scaled.scale, 3);
 near(scaled.width, 285);
 near(scaled.depth, 135);
 assert.ok(densified.scale > 0.9 && densified.scale < 1.2);
 near(buildRails(model({size: 3, growth: 'scale'})).summaries.all.depth, 45);
});

test('входящие стыки двора требуют большей глубины, у каждой общей рейки один профиль', () => {
 const m = exterior(layout(preset('court', 4)));
 const initial = buildRails(m);
 const deeper = buildRails(m, {depth: 105});
 assert.equal(initial.summaries.all.insufficientSeams, 16);
 assert.equal(deeper.summaries.all.insufficientSeams, 0);
 assert.ok(deeper.rails.filter(r => r.seam).every(r => r.fold < 0 && r.owners.length === 2));
 const c = preset('row', 2);
 c.nodes[1].w = 4.5;
 const fitted = buildRails(exterior(layout(c)), {proportional: true});
 const s = fitted.summaries.byOwner;
 assert.equal(fitted.summaries.all.seams, 4);
 assert.notEqual(s[1].width, s[2].width);
 for (const r of fitted.rails.filter(r => r.seam)) near(r.width, Math.max(s[1].width, s[2].width));
});

test('компенсация общего сечения сохраняет заданный остаток и воспроизводима при повторе', () => {
 const c = preset('row', 2);
 c.nodes[1].w = 4.5;
 const m = exterior(layout(c));
 const options = {width: 95, depth: 45, compensate: true, proportional: true};
 const initial = buildRails(m, {...options, compensate: false});
 const s = buildRails(m, options);
 near(initial.effectiveDepth, 45);
 near(s.effectiveDepth, 45 + Math.max(...initial.rails.map(r => r.loss / r.scale)));
 assert.ok(s.rails.every(r => r.remaining >= options.depth * r.scale - 1e-8));
 assert.ok(s.rails.some(r => r.fold < 0));
 assert.ok(s.rails.some(r => r.fold === 0 && r.loss === 0));
 assert.equal(s.settings.depth, 45);
 assert.deepEqual(buildRails(m, s.settings), s);
});

test('оси, опирание на землю и длины у торцов остаются корректными для предельных форм', () => {
 for (const form of [{w: 12, l: 2, h: .1}, {w: .1, l: 25, h: 9}, {w: 6, l: 6, h: 3.2, size: 3}]) {
  const m = model(form);
  const {rails} = buildRails(m);
  assert.equal(rails.length, m.edges.length);
  for (const rail of rails) {
   const {u, n, side} = rail.frame;
   for (const v of [u,n,side]) near(mag(v), 1);
   for (const d of [dot(n, side), dot(u, side), dot(n, u)]) near(d, 0);
   near(rail.endA + rail.endB + rail.clearLength, dist(rail.a, rail.b) * 1000, 1e-6);
   assert.ok(rail.endA >= 0 && rail.endB >= 0);
   if (!rail.signature.includes(',')) {
    assert.ok(rail.section.every(p => world(rail, p)[1] > -1e-8));
   }
  }
 }
});
