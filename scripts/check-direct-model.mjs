import assert from 'node:assert/strict';
import '../assets/site/data/staged-tasks.js';
import '../assets/site/staged-engine.js';
import '../assets/site/direct-model.js';
import {evaluateBuild} from './evaluate-build.mjs';
const D=globalThis.DIRECT_LAB;let count=0;
function check(label,fn){fn();console.log('PASS '+label);count++;}
for(const id of ['salt-purification','seaweed-iodine']){
 let s=D.initial(id);for(const tool of D.palette(id,0))s=D.place(s,tool,40,100);
 check(id+' wrong target blocked without mutation',()=>{const before=JSON.stringify(s);assert.throws(()=>D.advance(s,'solid',.2,'sample','filter'));assert.equal(JSON.stringify(s),before);});
 check(id+' wrong order blocked',()=>assert.throws(()=>D.advance(s,'water',.2,'water','beaker')));
 s=D.advance(s,'solid',.25,'sample','beaker');
 check(id+' partial transfer persists on restore',()=>{const r=D.restore(JSON.stringify(s));assert.equal(D.replay(r).stages[0].progress.solid,.25);assert.equal(D.replay(r).stages[0].passed,false);});
 s=D.advance(s,'solid',.75,'sample','beaker');s=D.advance(s,'water',1,'water','beaker');s=D.advance(s,'stir',.5,'rod','beaker');
 check(id+' partial stirring does not certify',()=>assert.equal(D.replay(s).stages[0].passed,false));
 s=D.advance(s,'stir',.5,'rod','beaker');
 check(id+' completed first stage auto-evaluates',()=>assert.equal(D.replay(s).stages[0].passed,true));
 const moved=structuredClone(s);moved.stages[0].equipment[0].x+=100;
 check(id+' layout-only move preserves chemistry',()=>assert.equal(D.replay(moved).stages[0].passed,true));
 check(id+' undo revokes pass',()=>assert.equal(D.replay(D.undo(s)).stages[0].passed,false));
 const reference=D.reference(id);
 check(id+' reference complete all five stages',()=>assert.ok(D.replay(reference).stages.every(x=>x.passed)));
 check(id+' CLI independently recomputes reference',()=>assert.equal(evaluateBuild(reference).evaluation.passed,true));
 check(id+' forged derived success is ignored',()=>{const f=structuredClone(reference);f.stages[0].log=[];f.certifications=Array(5).fill(true);f.stages[0].facts={done:true};assert.equal(evaluateBuild(f).evaluation.passed,false);});
 check(id+' upstream edit retains but invalidates drafts',()=>{const f=structuredClone(reference);f.stages[0].log.pop();const r=D.replay(f);assert.equal(r.stages[1].available,false);assert.ok(r.state.stages[1].log.length>0);});
 check(id+' stale sample binding cannot pass',()=>{const f=structuredClone(reference);f.stages[1].inputId='fake';assert.equal(D.replay(f).stages[1].passed,false);});
 check(id+' missing event-time apparatus cannot be repaired',()=>{const f=structuredClone(reference);f.stages[0].log[0].equipment=[];assert.equal(D.replay(f).stages[0].passed,false);});
 check(id+' oversized log rejected',()=>{const f=structuredClone(reference);f.stages[0].log=Array(2501).fill(f.stages[0].log[0]);assert.throws(()=>D.restore(f));});
 check(id+' completed stream stops at endpoint',()=>assert.throws(()=>D.advance(s,'water',.1,'water','beaker')));
}
console.log(count+' direct model checks passed');
