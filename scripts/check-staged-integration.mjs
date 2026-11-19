#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { evaluateBuild } from './evaluate-build.mjs';
import { lookupTask } from './lookup-task.mjs';
import '../assets/site/staged-art.js';
const E=globalThis.STAGED_ENGINE, tasks=globalThis.STAGED_TASKS;
let checks=0;
function check(name,fn){fn();checks++;console.log('PASS '+name);}
for(const task of tasks){
  check(task.id+' lookup routes to staged task',()=>assert.equal(lookupTask(task.title).matches[0].id,task.id));
  const reference=E.reference(task), raw=JSON.parse(E.export(task,reference));
  check(task.id+' CLI independently recertifies complete imported route',()=>{const r=evaluateBuild(raw);assert.equal(r.evaluation.passed,true);assert.equal(r.evaluation.stages.length,5);});
  check(task.id+' CLI ignores forged derived data and certificates',()=>{const forged=JSON.parse(JSON.stringify(raw));forged.stages[0].events=[];forged.certifications=Array(5).fill({passed:true});forged.readonly=true;forged.stages[0].facts=task.stages[0].output.facts;const r=evaluateBuild(forged);assert.equal(r.evaluation.passed,false);assert.equal(r.evaluation.evaluatedStages,1);});
  check(task.id+' every stage tool and distractor has original SVG',()=>{for(const s of task.stages)for(const id of [...s.tools,...(s.palette||[])]){const svg=globalThis.STAGED_ART.draw(id,{});assert.ok(svg.includes('viewBox="0 0 240 240"'));assert.ok(!svg.includes('data-st-art="unknown"'),id);assert.ok(!svg.includes('data-port='));}});
}
check('all source scripts parse and every HTML dependency exists',()=>{const html=readFileSync('assets/site/index.html','utf8');for(const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)){const file='assets/site/'+m[1];assert.ok(existsSync(file),file);new vm.Script(readFileSync(file,'utf8'),{filename:file});}for(const m of html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g))assert.ok(existsSync('assets/site/'+m[1]),m[1]);});
if(existsSync('standalone/化学实验操作台.html'))check('offline export includes exact current assets and no external resources',()=>{const html=readFileSync('standalone/化学实验操作台.html','utf8'),index=readFileSync('assets/site/index.html','utf8');let count=0;for(const m of index.matchAll(/<script src="([^"]+)"><\/script>/g))assert.ok(html.includes(readFileSync('assets/site/'+m[1],'utf8')),m[1]);for(const m of index.matchAll(/<link rel="stylesheet" href="([^"]+)">/g))assert.ok(html.includes(readFileSync('assets/site/'+m[1],'utf8')),m[1]);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)){new vm.Script(m[1]);count++;}assert.equal(count,17);assert.ok(!/<script\s+src=|<link\s+rel="stylesheet"/.test(html));});
console.log(checks+' staged integration checks passed.');
