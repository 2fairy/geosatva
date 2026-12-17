import test from 'node:test';
import assert from 'node:assert/strict';
import {saveIntent,readIntent,beginDraft,draftKey} from '../src/project-intent.js';

function context(){
 const data=new Map();
 return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
}
test('only an explicit fresh choice can start or fit a project once',()=>{
 const session=context(),url='https://example.test/geo/editor.html?fit=15#group-space';
 assert.equal(readIntent(session,url),null);
 saveIntent(session,url,'fit',1240);
 assert.equal(readIntent(session,url,1320),'fit');
 assert.equal(readIntent(session,url,1321),null);
 saveIntent(session,url,'fit',1240);
 assert.equal(readIntent(session,url+'x',1320),null);
 assert.equal(readIntent(session,url,1320),null);
 saveIntent(session,url,'fit',1240);
 assert.equal(readIntent(session,url,121240),null);
 saveIntent(session,url,'create',1240);
 assert.equal(readIntent(session,url,1240),'create');
});
test('a first example may become a new editable home but cannot overwrite another draft',()=>{
 const local=context();
 assert.equal(beginDraft(local,'one'),true);
 assert.equal(beginDraft(local,'two'),false);
 assert.equal(local.getItem(draftKey),'one');
 local.setItem(draftKey,'');
 assert.equal(beginDraft(local,'three'),false);
 assert.equal(local.getItem(draftKey),'');
});
test('a restricted browser can still open a read-only link without changing the saved house',()=>{
 const unavailable={getItem(){throw Error()},setItem(){throw Error()}};
 assert.doesNotThrow(()=>saveIntent(unavailable,'x','fit'));
 assert.equal(readIntent(unavailable,'x'),null);
 assert.equal(beginDraft(unavailable,'one'),false);
});
