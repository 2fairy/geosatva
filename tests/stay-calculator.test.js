import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calculateStay} from '../src/stay-calculator.js';

test('one house over 30 days, including the initial handoff values',()=>{
 assert.deepEqual(calculateStay(),{
  investment:3500000,rate:11500,occupancy:60,opex:35,
  nights:18,revenue:207000,net:134550,months:27
 });
});

test('fractional nights and rubles stay in the calculation, only payback rounds up',()=>{
 const s=calculateStay({rate:6500,occupancy:25,opex:15});
 assert.deepEqual([s.nights,s.revenue,s.net,s.months],[7.5,48750,41437.5,85]);
 assert.equal(calculateStay({investment:1500000,rate:10000,occupancy:50,opex:50}).months,20);
});

test('both ends of the controls, including the four-digit payback period',()=>{
 const high=calculateStay({investment:90000000,rate:0,occupancy:0,opex:100});
 assert.deepEqual(high,{investment:15000000,rate:6000,occupancy:20,opex:60,
  nights:6,revenue:36000,net:14400,months:1042});
 const low=calculateStay({investment:-10,rate:50000,occupancy:100,opex:-1});
 assert.deepEqual(low,{investment:1000000,rate:25000,occupancy:90,opex:15,
  nights:27,revenue:675000,net:573750,months:2});
});

test('the configurator and direct input share one step grid',()=>{
 const s=calculateStay({investment:3675000,rate:12249,occupancy:62,opex:38});
 assert.deepEqual([s.investment,s.rate,s.occupancy,s.opex],[3700000,12000,60,40]);
 assert.deepEqual(calculateStay({investment:NaN,rate:null,occupancy:Infinity,opex:''}),calculateStay());
});
