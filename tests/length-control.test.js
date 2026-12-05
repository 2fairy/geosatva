import test from 'node:test';
import assert from 'node:assert/strict';
import {lengthControl,stepLength} from '../src/section-shell.js';
test('исходный купол уже существует; одна вставка меняет только длину',()=>{
 const n={w:6,h:3.2,l:6};assert.equal(stepLength(n,-1),false);
 assert.equal(lengthControl(n).added,0);assert.equal(stepLength(n,1),true);
 assert.ok(Math.abs(lengthControl(n).length-8.8)<1e-8);assert.equal(n.w,6);assert.equal(n.h,3.2);
 stepLength(n,-1);assert.deepEqual(n,{w:6,h:3.2,l:6});
});
test('сохранённые 5 секций — четыре добавленных; полный размер и шаг учитывают масштаб',()=>{
 const n={l:6,bays:5};assert.equal(lengthControl(n).added,4);assert.ok(Math.abs(lengthControl(n).length-17.2)<1e-8);assert.equal(stepLength(n,1),false);
 n.size=3;stepLength(n,-1);assert.ok(Math.abs(lengthControl(n).length-43.2)<1e-8);assert.ok(Math.abs(lengthControl(n).step-8.4)<1e-8)
});
