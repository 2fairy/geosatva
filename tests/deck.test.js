import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {deckPlan,deckGround} from '../src/deck.js';

test('the small house has a perimeter ring, eight outer piles and a centre pile',()=>{
 const m=buildFrame(makeDesign('home')),before=JSON.stringify(m.bounds);
 const [plan]=deckPlan(m);
 assert.equal(plan.piles.length,8);
 assert.equal(plan.centres.length,1);
 assert.ok(Math.max(...plan.rim.map(p=>p.x))>3);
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
