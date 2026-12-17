import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultTrip,delivery,transportTotal,minimumTrips,pricedLoad} from '../src/project-shipping.js';

test('published coastal routes use outbound rates by payload, not the return price',()=>{
 const house=defaultTrip('panels');
 assert.deepEqual(house,{route:'gelendzhik',tonnes:20,trips:1,km:180});
 assert.equal(defaultTrip('film').tonnes,5);
 assert.equal(defaultTrip('canvas').tonnes,5);
 for(const [tonnes,g,s] of [[1.5,7000,9000],[5,29700,37400],[10,37400,46200],[20,44200,54100]]){
  const route=delivery({...house,tonnes,km:''});
  assert.equal(route.perTrip,g);
  assert.equal(route.subtotal,g);
  assert.match(route.link,/amlog\.ru\/krasnodar-gelendzhik/);
  const two=delivery({route:'sochi',tonnes,trips:2});
  assert.equal(two.subtotal,s*2);
  assert.match(two.link,/amlog\.ru\/krasnodar-sochi/);
 }
});

test('each one-way trip pays the higher of the mileage and the dispatch minimum',()=>{
 for(const [tonnes,rate,min] of [[1.5,38,7000],[5,46,11000],[10,55,16000],[20,68,25000]]){
  const quote=km=>delivery({route:'distance',tonnes,trips:3,km});
  assert.equal(quote(1).subtotal,min*3);
  assert.equal(quote(1000).subtotal,1000*3*rate);
  assert.equal(quote(1000).minimum,min);
  assert.equal(quote(1000).rate,rate);
  assert.match(quote(1000).link,/truckslogist\.ru/);
 }
 assert.equal(delivery({route:'distance',tonnes:20,trips:2,km:367}).subtotal,50000);
 assert.equal(delivery({route:'distance',tonnes:20,trips:2,km:368}).subtotal,50048);
});

test('pickup needs no hidden inputs, a custom carrier quote has no attributed supplier',()=>{
 const pickup=delivery({route:'pickup',tonnes:0,trips:'',km:-1});
 assert.equal(pickup.subtotal,0);
 assert.equal(pickup.link,'');
 const quote=delivery({route:'offer',trips:'2',price:'12 300,50'});
 assert.equal(quote.subtotal,24601);
 assert.equal(quote.link,'');
 assert.equal(transportTotal({subtotal:100,missing:0},quote),24701);
 assert.equal(transportTotal({subtotal:0,missing:0},pickup),0);
});

test('no full total on incomplete material rates or invalid fleet, trip or distance input',()=>{
 const valid={route:'distance',tonnes:'20',trips:'1',km:'350'};
 for(const patch of [{route:'abcd'},{trips:0},{trips:''},{trips:2.5},{trips:100},{km:'1e2'},{km:'1.2'},{km:0},{km:50001},{tonnes:12},{tonnes:'05'},{route:'offer',price:''},{route:'offer',price:-1}]){
  const r=delivery({...valid,...patch});
  assert.ok(r.errors.length);
  assert.equal(r.subtotal,null);
  assert.equal(transportTotal({subtotal:100,missing:0},r),null);
 }
 const route=delivery(valid);
 assert.equal(route.subtotal,25000);
 assert.equal(transportTotal({subtotal:123456,missing:1},route),null);
 assert.equal(transportTotal({subtotal:null,missing:0},route),null);
});

test('a truck cannot haul more than its rated mass using even the known subset of the load',()=>{
 const rows=[{key:'wood',quantity:1},{key:'floor',quantity:.8},{key:'joists',quantity:1.2},
  {key:'pile',quantity:10},{key:'screed',quantity:110}];
 const kg=pricedLoad({cover:'panels',timberDensity:500},rows);
 assert.equal(kg,4590);
 assert.equal(minimumTrips(kg,1.5),4);
 assert.equal(minimumTrips(4500,1.5),3);
 const trip={route:'distance',kg,tonnes:'1.5',trips:'3',km:30};
 assert.deepEqual(delivery(trip).errors,['trips']);
 assert.equal(delivery({...trip,trips:'4'}).subtotal,28000);
 assert.equal(delivery({...trip,route:'offer',price:30000}).subtotal,90000);
});
