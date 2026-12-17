import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {offerFrom,offerUrl,priceGuide} from '../src/offer-estimate.js';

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
test('the contact block works without scripting, fields or a draft',async()=>{
 const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
 assert.ok(html.indexOf('id="scope"')<html.indexOf('id="contact"'));
 assert.ok(html.indexOf('id="contact"')<html.indexOf('class="answers"'));
 assert.equal((html.match(/<details>/g)??[]).length,4);
 assert.ok(html.includes('id="cost-method"')&&html.includes('aria-controls="cost-method"'));
 const block=html.split('<section id="contact"')[1].split('</section>')[0];
 assert.equal((block.match(/<a /g)??[]).length,1);
 assert.match(block,/href="https:\/\/t\.me\/Bearlove_Gregory"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*>[^<]*@Bearlove_Gregory<\/a>/);
 assert.doesNotMatch(block,/<(?:input|form|textarea|button|output)\b|\?text=/);
});
