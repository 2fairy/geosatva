import test from 'node:test';
import assert from 'node:assert/strict';
import {sketch,editorMotion} from '../src/editor-motion.js';

const config={skirtHeight:.35,nodes:[{id:1,w:6.42,l:6.12,h:3.1},{id:2,w:4,l:5,h:2.4}]};
const model={dim:{w:11,l:7,h:4.7}};
const lang=(a,b)=>a;
test('a pending frame uses the active input, a solved layout uses its measured dimensions',()=>{
 const shape=sketch({config,active:2,model,frame:true},lang);
 assert.match(shape,/4,00 × 5,00/);assert.doesNotMatch(shape,/11,00/);
 assert.match(sketch({config,model},lang),/11,00 × 7,00/);
 assert.equal(sketch({config:{nodes:[{w:NaN}]}},lang),'');
});
test('a joined space uses the actual offset, footprints and fitted boxes',()=>{
 const floor=[[-1,-1],[1,-1],[1,1],[-1,1]];
 const plan={shell:{floor},best:{bath:[-1,-.05,-1,.3]},annex:{shell:{floor},regions:[{box:[0,1,-1,.25]}]},annexTransform:{toMain:([x,z])=>[x+2,z]}};
 const svg=sketch({config,model,plan},lang);
 assert.equal((svg.match(/<polygon/g)??[]).length,4);
 assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
 assert.match(svg,/11,00 × 7,00/);
});
function mock(){
 const timers=new Map();let sequence=0;
 const ghost={innerHTML:'',hidden:true,style:{},animate(){throw Error('reduced motion')}};
 const canvas={animate:ghost.animate};
 const timer={setTimeout(fn){timers.set(++sequence,fn);return sequence},clearTimeout(i){timers.delete(i)}};
 const label={lastElementChild:{textContent:''},hidden:true};
 const m=editorMotion({label,ghost,canvas,read:()=>({config,model}),t:lang,timer,reduced:()=>true});
 return {m,ghost,label,paint(){for(const [id,fn] of timers){timers.delete(id);fn()}}};
}
test('fast loads do not flash, stale completion cannot retire new work',()=>{
 const {m,label,ghost,paint}=mock();
 m.update('old');m.update(null);paint();assert.ok(ghost.hidden&&label.hidden);
 m.update('fit');m.update('walk','walk');m.update(null);paint();
 assert.equal(label.lastElementChild.textContent,'walk');assert.ok(!label.hidden&&!ghost.hidden);
 m.update('new frame','frame');m.update(null,'walk');
 assert.equal(label.lastElementChild.textContent,'new frame');
 m.update(null,'frame');paint();assert.ok(ghost.hidden&&label.hidden);
});
