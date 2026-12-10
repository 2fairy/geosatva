import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {deckPlan,deckGround} from '../src/deck.js';

test('the small house has a perimeter ring, outer piles and a centre pile',()=>{
 const m=buildFrame(makeDesign('home')),before=JSON.stringify(m.bounds);
 const [plan]=deckPlan(m);
 assert.ok(plan.piles.length>=8);
 assert.equal(plan.centres.length,1);
 plan.ring.forEach((p,i)=>{
  const edge=plan.ring[(i+1)%plan.ring.length].clone().sub(p).normalize();
  const overhang=plan.rim[i].clone().sub(p).cross(edge);
  assert.ok(Math.abs(overhang-2.5)<1e-6);
 });
 assert.ok(deckGround<-.4);
 assert.equal(JSON.stringify(m.bounds),before);
});
test('duet shares one deck, detached domes have separate decks',()=>{
 const c=makeDesign('duet');
 const [joined,...others]=deckPlan(buildFrame(c));
 assert.equal(others.length,0);
 assert.equal(joined.centres.length,2);
 c.nodes[1].depth=-2;
 assert.equal(deckPlan(buildFrame(c)).length,2);
});

test('the walking surface extends 2.5 metres from every side of a joined shell',()=>{
 const [plan]=deckPlan(buildFrame(makeDesign('duet')));
 plan.ring.forEach((p,i)=>{
  const axis=plan.ring[(i+1)%plan.ring.length].clone().sub(p).normalize();
  assert.ok(Math.abs(plan.rim[i].clone().sub(p).cross(axis)-2.5)<1e-6);
 });
});
