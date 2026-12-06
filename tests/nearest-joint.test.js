import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign} from '../src/gallery.js';
import {panelSizes} from '../src/modular-shell.js';
import {nearbyDepths,fitJoint} from '../src/nearest-joint.js';

test('check both directions in distance order, including precisely typed values',()=>{
 assert.deepEqual([...nearbyDepths(1.02,.12)],[1,1.05,.95,1.1,.9]);
 assert.deepEqual([...nearbyDepths(2,.1)],[2.05,1.95,2.1,1.9]);
 assert.deepEqual([...nearbyDepths(.05,.1)],[.1,.15]);
});
test('Duet keeps its dimensions and area limit at the nearest working spacing',()=>{
 const config=makeDesign('duet');
 delete config.nodes[0].fitGrid;
 config.maxCellArea=2.05;
 config.nodes[1].depth=.25;
 const original=structuredClone(config);
 const {frame,adjusted}=fitJoint(config);
 assert.deepEqual(config,original);
 original.nodes[1].depth=.3;
 assert.deepEqual(adjusted,original);
 assert.ok(frame.strictPanels.complete && frame.joints[0].passageClearance.ok);
 assert.ok(panelSizes(frame.faces,config.maxCellArea).within);
 assert.equal(frame.rails.validation.affectedSeams,0);
 assert.equal(fitJoint(adjusted).adjusted,undefined);
});

test('unequal Duet recovers the open 81-panel preview without changing spacing or cell limit',()=>{
 const config=makeDesign('duet');
 delete config.nodes[0].fitGrid;
 config.maxCellArea=2.32;
 config.nodes[0].h=3.15;
 Object.assign(config.nodes[1],{depth:3.75,h:5.3});
 const {frame,adjusted}=fitJoint(config);
 assert.ok(adjusted);
 assert.ok(adjusted.nodes[0].h>3.15 && adjusted.nodes[0].h<=4.65);
 assert.deepEqual(adjusted.nodes[1],config.nodes[1]);
 assert.equal(adjusted.maxCellArea,2.32);
 assert.ok(frame.strictPanels.complete && frame.joints[0].passageClearance.ok);
 assert.ok(panelSizes(frame.faces,config.maxCellArea).within);
 assert.ok(Object.values(frame.rails.validation).every(v=>v===0));
});
