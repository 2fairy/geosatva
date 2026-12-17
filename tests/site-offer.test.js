import test from 'node:test';
import assert from 'node:assert/strict';
import {offerFrom,offerUrl,priceGuide,projectMessage} from '../src/offer-estimate.js';

test('a size and shape enquiry survives a shared link, with no editor launch or private data',()=>{
 const base='https://2fairy.github.io/geosatva/?region=Krasnodar&project=pair&shape=td6#contact';
 for(const family of ['hexa','tria','zome'])for(const diameter of [4,6,9])
 for(const layout of ['bath','open'])for(const build of ['team','kit']){
  const input={family,diameter,layout,build};
  const u=offerUrl(base,input);
  assert.deepEqual(offerFrom(u.searchParams),input);
  assert.ok(!/region|Krasnodar|project|shape|editor|fit=/.test(u.href));
  assert.equal(u.hash,'#configurator');
  const g=priceGuide(input);
  assert.equal(g.reference,family==='hexa'&&diameter===6&&layout==='bath'&&build==='team');
  assert.equal(g.comparable,layout==='bath'&&build==='team');
  assert.ok(g.low<=g.middle&&g.high>=g.middle);
 }
});
test('only the base has an indicative price, the size scale is an explicit scenario',()=>{
 const input=offerFrom(new URLSearchParams('family=toString&diameter=50&layout=html&build=__proto__'));
 assert.deepEqual(input,{family:'hexa',diameter:6,layout:'bath',build:'team'});
 assert.equal(priceGuide(input).middle,3500000);
 assert.equal(priceGuide({...input,diameter:4}).low,1900000);
 assert.equal(priceGuide({...input,diameter:9}).high,7000000);
 assert.equal(priceGuide({...input,diameter:9}).middle%50000,0);
});
test('a project enquiry preserves a chosen house, quantity and optional rental numbers without quoting an estimated price',()=>{
 const data={region:'  Анапа   ',purpose:'Для себя',count:'2',choice:'Дуо 6',build:'Сборка',note:'Есть вода',link:'https://example.com/projects/pair/'};
 const text=projectMessage(data,'ru');
 assert.match(text,/Анапа/);
 assert.match(text,/2/);
 assert.match(text,/Дуо 6/);
 assert.match(text,/projects\/pair\//);
 assert.doesNotMatch(text,/3[ ,.\u00a0]5|₽|ноч/);
 const stay={investment:3500000,rate:11500,occupancy:60,opex:35,nights:18,revenue:207000,net:134550,months:27};
 const offer=projectMessage({...data,stay},'en');
 assert.match(offer,/60%/);
 assert.match(offer,/35%/);
 assert.match(offer,/27/);
 assert.match(offer,/18/);
 assert.match(offer,/134[, \u00a0]550/);
 assert.doesNotMatch(offer,/undefined|NaN/);
 assert.match(projectMessage({...data,stay},'es'),/noches/);
});
