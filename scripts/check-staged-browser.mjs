#!/usr/bin/env node
// Real DOM acceptance checks for the two staged tasks. Node >=22, no dependencies.
// All practice mutations use rendered controls. CDP evaluation is read-only except
// native form value/change events and focus/scroll; it never writes engine state.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const root = process.cwd();
const out = path.join(root, 'standalone', 'verification');
mkdirSync(out, { recursive: true });
const source = process.argv.includes('--standalone') ? 'standalone/化学实验操作台.html' : 'assets/site/index.html';
const tag = process.argv.includes('--standalone') ? 'standalone' : 'source';
const reportPath = path.join(out, `staged-browser-${tag}-report.json`);
const report = { startedAt: new Date().toISOString(), node: process.version,
  source, method: 'Headless Edge, real DOM controls, no injected success/state',
  checks: [], errors: [], screenshots: [], cleanup: {} };
const profile = mkdtempSync(path.join(tmpdir(), 'chemistry-staged-browser-'));
let edge, socket, sid, sequence = 0, currentTask = 'setup';
const pending = new Map();
const hardTimeout = setTimeout(() => {
  report.checks.push({task: currentTask, name: 'overall deadline', passed: false, error: 'Runner exceeded overall deadline'});
  flush(); edge?.kill(); process.exitCode = 1;
  try { rmSync(profile, {recursive: true, force: true, maxRetries: 5, retryDelay: 100}); } catch {}
  process.exit(1);
}, Number(process.env.STAGED_TIMEOUT_MS || 240000));
function flush() {
  report.finishedAt = new Date().toISOString();
  report.passed = report.checks.filter(c => c.passed).length;
  report.failed = report.checks.filter(c => !c.passed).length;
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
}
function cdp(method, params = {}, sessionId = sid) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 10000);
    pending.set(id, {resolve, reject, timer});
    socket.send(JSON.stringify({id, method, params, ...(sessionId ? {sessionId} : {})}));
  });
}
async function evaluate(expression) {
  const r = await cdp('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
async function waitFor(expression, timeout = 6000) {
  const until = Date.now() + timeout;
  do { if (await evaluate(expression)) return; await delay(40); } while (Date.now() < until);
  throw new Error(`DOM condition timed out: ${expression}`);
}
async function screenshot(name) {
  const {data} = await cdp('Page.captureScreenshot', {format: 'png', captureBeyondViewport: false});
  const file = path.join(out, `staged-${tag}-${name}.png`);
  writeFileSync(file, Buffer.from(data, 'base64'));
  report.screenshots.push(path.relative(root, file).replaceAll('\\', '/'));
}
async function check(name, operation) {
  try {
    const evidence = await operation();
    report.checks.push({task: currentTask, name, passed: true, evidence});
    console.log(`PASS ${currentTask}: ${name}`); return true;
  } catch (error) {
    report.checks.push({task: currentTask, name, passed: false, error: error.stack});
    console.error(`FAIL ${currentTask}: ${name}: ${error.message}`);
    try { await screenshot(`${currentTask}-FAIL-${report.checks.length}`); } catch {}
    return false;
  }
}
async function click(selector) {
  report.lastOperation={kind:'click',selector,task:currentTask,at:new Date().toISOString()};
  if(process.env.STAGED_TRACE)console.log('CLICK',selector);
  const p = await evaluate(`(() => {const e=document.querySelector(${JSON.stringify(selector)}); if(!e)throw Error('Missing control '+${JSON.stringify(selector)}); e.scrollIntoView({block:'center',inline:'nearest'});const r=e.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);return {x,y,disabled:e.disabled,visible:!!r.width&&!!r.height,hit:hit?.tagName+'#'+hit?.id,covered:!!hit&&hit!==e&&!e.contains(hit)};})()`);
  assert.ok(!p.disabled && p.visible, `${selector} is disabled or invisible`);
  assert.ok(!p.covered,`${selector} covered by ${p.hit} at ${p.x},${p.y}`);
  await cdp('Input.dispatchMouseEvent', {type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});
  await cdp('Input.dispatchMouseEvent', {type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});
  await delay(25);
}
async function select(selector, value) {
  await evaluate(`(() => {const e=document.querySelector(${JSON.stringify(selector)});if(!e||e.disabled)throw Error('Unavailable select '+${JSON.stringify(selector)});if(![...e.options].some(o=>o.value===${JSON.stringify(value)}))throw Error('Missing option '+${JSON.stringify(value)}); e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await delay(20);
}
async function type(selector, value) {
  await click(selector);
  await cdp('Input.dispatchKeyEvent', {type:'rawKeyDown',key:'a',code:'KeyA',modifiers:2,windowsVirtualKeyCode:65,nativeVirtualKeyCode:65,commands:['selectAll']});
  await cdp('Input.dispatchKeyEvent', {type:'keyUp',key:'a',code:'KeyA',modifiers:2,windowsVirtualKeyCode:65});
  const selected=await evaluate(`(() => {const e=document.querySelector(${JSON.stringify(selector)});return document.activeElement===e&&e.selectionStart===0&&e.selectionEnd===e.value.length;})()`);
  assert.ok(selected,'native select-all must select the complete textarea');
  await cdp('Input.insertText', {text:value});
}
async function key(key, code = key) {
  await cdp('Input.dispatchKeyEvent', {type:'keyDown',key,code});
  await cdp('Input.dispatchKeyEvent', {type:'keyUp',key,code});
  await delay(25);
}
async function drag(selector, dx, dy) {
  const p = await evaluate(`(() => {const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'center',inline:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',...p});
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',buttons:1,clickCount:1});
  for(let n=1;n<=6;n++) {await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x+dx*n/6,y:p.y+dy*n/6,button:'left',buttons:1});await delay(10);}
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x+dx,y:p.y+dy,button:'left',buttons:0,clickCount:1});
  await delay(25);
}
async function panBlank(dy) {
  const p=await evaluate(`(() => {const e=document.querySelector('#st-scroll');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();for(let y=r.top+30;y<r.bottom-30;y+=25)for(let x=r.right-30;x>r.left+30;x-=25){const hit=document.elementFromPoint(x,y);if(hit&&e.contains(hit)&&!hit.closest('.device-card'))return {x,y,top:e.scrollTop,max:e.scrollHeight-e.clientHeight};}throw Error('No visible blank canvas pan point');})()`);
  await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x,y:p.y});
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',buttons:1,clickCount:1});
  for(let n=1;n<=6;n++)await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x,y:p.y+dy*n/6,button:'left',buttons:1});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y+dy,button:'left',buttons:0,clickCount:1});
  return {...p,after:await evaluate(`document.querySelector('#st-scroll').scrollTop`)};
}
async function frameEvidence() {
  return evaluate(`Array.from(document.querySelectorAll('#st-bench .device-card')).map(card=>({id:card.dataset.instanceId,art:card.querySelector('svg')?.dataset.stArt,markers:Array.from(card.querySelectorAll('[data-st-liquid],[data-st-solid],[data-st-precipitate],[data-st-salt],[data-st-iodine],[data-st-upper],[data-st-drop]')).map(n=>({kind:Object.keys(n.dataset).find(k=>k.startsWith('st')),opacity:n.getAttribute('opacity'),fill:n.getAttribute('fill')}))}))`);
}
async function viewport(width = 1600, height = 1050) {
  await cdp('Emulation.setDeviceMetricsOverride', {width,height,deviceScaleFactor:1,mobile:width<500});
  await delay(80);
}
async function load(task) {
  const url=`${pathToFileURL(path.join(root,source)).href}?task=${encodeURIComponent(task)}&verification=${Date.now()}-${sequence}`;
  await cdp('Page.navigate',{url});
  await waitFor(`location.href===${JSON.stringify(url)} && document.readyState==='complete' && !!window.STAGED_UI && !!document.querySelector('#staged-layout button')`);
  const entry=await snapshot();
  if(entry.mode==='reference'){
    assert.equal(entry.practice.certifications.filter(Boolean).length,0,'entry reference must not certify practice');
    await click('#st-practice');assert.equal((await snapshot()).mode,'practice');
  }
  (report.entries??=[]).push({task,url,initialMode:entry.mode,enteredPractice:entry.mode==='reference'});
}

// Selector contract is intentionally centralized so failures identify the control.
const S = {
  bench:'#st-bench', candidate:'#st-palette button', card:'#st-bench .device-card',
  from:'#st-rel-from', to:'#st-rel-to', kind:'#st-rel-kind', relation:'#st-rel-add',
  action:'#st-action', tool:'#st-tool', target:'#st-target', choice:'#st-choice', execute:'#st-execute',
  judgment:'#st-judgment', output:'#st-output', evaluate:'#st-evaluate', next:'#st-next',
  undo:'#st-undo', practice:'#st-practice', reference:'#st-reference',
  json:'#st-import-text', export:'#st-export', import:'#st-import',
  demo:'#st-play', pause:'#st-pause', full:'#st-full-play'
};
async function snapshot() { return evaluate('STAGED_UI.inspect()'); }
async function state() { const s=await snapshot(); return s.practice || s.state || s; }
async function activeIndex() { return evaluate('Number(document.querySelector("[data-stage-index].is-active")?.dataset.stageIndex ?? -1)'); }
async function place(defId) {
  await click(`${S.candidate}[data-def-id="${defId}"]`);
  await evaluate(`document.querySelector(${JSON.stringify(S.bench)}).focus()`);
  await key('Enter');
}
async function stageTab(index) { await click(`#st-stage-nav button[data-stage-index="${index}"]`); }
async function arrange(spec) {
  for(const id of spec.tools) await place(id);
  for(const r of spec.relations || []) {
    const s=await state(), equipments=s.stages[s.current].equipment;
    await select(S.from,equipments.find(e=>e.defId===r.from).instanceId);
    await select(S.to,equipments.find(e=>e.defId===r.to).instanceId);
    await select(S.kind,r.kind);
    if(await evaluate(`!document.querySelector('.st-relation-tools').open`))await click('.st-relation-tools > summary');
    await click(S.relation);
  }
}
async function perform(step, spec) {
  const actionId=typeof step==='string'?step:step.actionId;
  const a=spec.actions.find(a=>a.id===actionId);
  await select(S.action,actionId);
  const s=await state(), equipment=s.stages[s.current].equipment;
  if(a.tool) await select(S.tool,equipment.find(e=>e.defId===a.tool).instanceId);
  if(a.target) await select(S.target,equipment.find(e=>e.defId===a.target).instanceId);
  if(step.choice) await select(S.choice,step.choice);
  await click(S.execute);
}
async function judgeAndEvaluate(spec) {
  await select(S.judgment,spec.judgment.correct);
  // Some stages explicitly require a separate output selection in addition to action choice.
  const outputExists=await evaluate(`!!document.querySelector(${JSON.stringify(S.output)})`);
  if(outputExists) await select(S.output,spec.output.id);
  await click(S.evaluate);
}
async function gate() {
  return evaluate(`({next:document.querySelector(${JSON.stringify(S.next)})?.disabled,full:document.querySelector(${JSON.stringify(S.full)})?.disabled,stage:document.querySelector(${JSON.stringify(S.demo)})?.disabled})`);
}
async function layoutEvidence(width) {
  const result=await evaluate(`(() => {const layout=document.querySelector('#staged-layout');const selectors=['#task-select',${JSON.stringify(S.evaluate)},${JSON.stringify(S.next)}];return {viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,layout:layout.getBoundingClientRect().toJSON(),controls:selectors.map(selector=>{const e=document.querySelector(selector),r=e.getBoundingClientRect();return {selector,x:r.x,right:r.right,width:r.width,visible:!!r.width&&!!r.height};})};})()`);
  assert.equal(result.viewport,width); assert.ok(result.scrollWidth<=width+2,`page horizontal overflow ${result.scrollWidth}>${width}`);
  assert.ok(result.controls.every(c=>c.visible&&c.x>=-1&&c.right<=width+2),'primary control outside viewport');
  return result;
}
async function runScenarios() {
  await load('salt-purification');
  const tasks=await evaluate('STAGED_TASKS');
  assert.deepEqual(tasks.map(t=>t.id),['salt-purification','seaweed-iodine']);
  for(const task of tasks) {
    currentTask=task.id;
    await viewport(); await load(task.id);
    const selected=await check('query selects staged task and initial full demonstration stays locked',async()=>{
      const d=await evaluate(`({task:document.querySelector('#task-select').value,staged:!document.querySelector('#staged-layout').hidden,gas:document.querySelector('#gas-layout').hidden})`);
      assert.equal(d.task,task.id);assert.ok(d.staged&&d.gas);
      const s=await state(),g=await gate();assert.equal(s.current,0);assert.equal(s.certifications.filter(Boolean).length,0);assert.ok(g.full&&g.next);
      return {dom:d,gate:g};
    });
    if(!selected)continue;
    await check('read-only reference never grants practice progress',async()=>{
      const before=await state();await click(S.reference);
      const reference=await snapshot();assert.equal(reference.mode,'reference');
      const disabled=await evaluate(`[${JSON.stringify(S.execute)},${JSON.stringify(S.evaluate)}].map(s=>({selector:s,disabled:document.querySelector(s)?.disabled}))`);
      assert.ok(disabled.every(e=>e.disabled),'reference practice controls must be disabled');
      await click(S.next);assert.equal((await snapshot()).current,1,'reference next must navigate independently');
      await click(S.practice);const after=await state();assert.deepEqual(after,before);
      return {referenceMode:reference.mode,practiceCertifications:after.certifications.length,disabled};
    });
    let complete=true;
    for(let index=0;index<task.stages.length;index++) {
      const spec=task.stages[index];
      const ok=await check(`practice stage ${index+1}: ${spec.id}, apparatus/actions/choice/judgment/evaluation/manual next`,async()=>{
        const before=await state();assert.equal(before.current,index);
        await arrange(spec);
        if(spec.relations?.length) {
          const s=await state();assert.equal(s.stages[index].relations.length,spec.relations.length);
        }
        // Explicitly prove apparatus alone and guessed judgments cannot pass.
        await judgeAndEvaluate(spec);
        const incomplete=await state();assert.equal(incomplete.stages[index].evaluation.passed,false);
        assert.equal(incomplete.certifications.filter(Boolean).length,index);
        assert.ok((await gate()).next || index===task.stages.length-1);
        const rejectedChoices=[], immediateFrames=[];
        for(const step of spec.reference) {
          const action=spec.actions.find(a=>a.id===(typeof step==='string'?step:step.actionId));
          const wrong=action.choices?.find(c=>c.sample&&c.id!==step.choice);
          if(wrong) {
            await perform({...step,choice:wrong.id},spec);await judgeAndEvaluate(spec);
            let bad=await state();assert.equal(bad.stages[index].evaluation.passed,false);
            assert.ok(bad.stages[index].evaluation.issues.some(i=>i.code==='wrong-retained-sample'));
            const badFacts=bad.stages[index].facts;
            await perform(step,spec);await judgeAndEvaluate(spec);bad=await state();
            assert.equal(bad.stages[index].evaluation.passed,false,'correct selection must not erase recorded mistake');
            await click(S.undo);await click(S.undo);
            rejectedChoices.push({choice:wrong.id,wrongFacts:badFacts,restoredByUndo:true});
          }
          await perform(step,spec);
          const frames=await frameEvidence();assert.ok(frames.length&&frames.every(f=>f.art),'executed action must retain rendered SVG apparatus');
          immediateFrames.push({actionId:typeof step==='string'?step:step.actionId,frames});
        }
        const endFrames=immediateFrames.at(-1).frames,markers=endFrames.flatMap(f=>f.markers);
        if(spec.id==='salt-evaporate')assert.ok(markers.some(m=>m.kind==='stSalt'&&m.opacity==='1'),'salt crystals must be visible immediately after operations');
        if(spec.id==='iodine-isolate')assert.ok(markers.some(m=>m.kind==='stIodine'&&m.opacity==='1'),'iodine crystals must be visible immediately after operations');
        if(spec.id==='iodine-extract')assert.ok(markers.some(m=>m.kind==='stUpper'&&m.fill==='#a994bb'),'purple upper organic layer must update before demo');
        if(spec.id==='salt-evaporate'||spec.id==='iodine-isolate')assert.ok(markers.filter(m=>m.kind==='stLiquid').every(m=>m.opacity==='0'),'removed solvent/water must disappear without demo');
        // Generated observations must appear before any evaluation grants a certificate.
        const performed=await state();assert.ok(performed.stages[index].observations.length>0);assert.equal(performed.certifications.filter(Boolean).length,index);
        const wrongJudgment=spec.judgment.options.find(o=>o.id!==spec.judgment.correct);
        await select(S.judgment,wrongJudgment.id);await click(S.evaluate);
        const misjudged=await state();assert.equal(misjudged.stages[index].evaluation.passed,false);
        assert.ok(misjudged.stages[index].evaluation.issues.some(i=>i.code==='incorrect-judgment'));
        await judgeAndEvaluate(spec);
        const certified=await state();assert.equal(certified.current,index,'evaluation must never auto-advance');
        assert.equal(certified.certifications.filter(Boolean).length,index+1);
        assert.ok(certified.stages[index].evaluation.passed);
        assert.equal(certified.stages[index].evaluation.groups.filter(g=>g.passed).length,3);
        const g=await gate();assert.equal(g.full,index!==task.stages.length-1);
        assert.ok(!g.stage);
        let panEvidence;
        if(index===0) {
          const down=await panBlank(-65),up=await panBlank(65);assert.ok(down.max>0,'canvas must expose actual vertical pan range');assert.ok(down.after>down.top,'upward blank drag must scroll down');assert.ok(up.after<up.top,'downward blank drag must scroll up');panEvidence={down,up};
          assert.equal((await state()).certifications.filter(Boolean).length,1,'canvas pan preserves certificate');
          await click(S.demo);await delay(110);await click(S.pause);
          const pausedDemo=(await snapshot()).demo;assert.equal(pausedDemo.phase,'paused');
          const beforeMove=await state();await drag(`${S.card} h3`,22,12);const moved=await state();
          assert.deepEqual((await snapshot()).demo,pausedDemo,'coordinate movement must preserve paused demonstration');
          assert.equal(moved.certifications.filter(Boolean).length,1);assert.ok(moved.stages[0].evaluation.passed);
          assert.ok(moved.stages[0].equipment.some((e,n)=>e.x!==beforeMove.stages[0].equipment[n].x||e.y!==beforeMove.stages[0].equipment[n].y),'drag must move apparatus');
          await viewport(390,844);await layoutEvidence(390);await screenshot(`${task.id}-390`);await viewport();
        }
        const evidence={stage:spec.id,rejectedChoices,pan:panEvidence,immediateFrames,equipment:certified.stages[index].equipment.map(e=>e.defId),relations:certified.stages[index].relations,events:certified.stages[index].events.map(e=>({actionId:e.actionId,choice:e.choice})),observations:certified.stages[index].observations,output:certified.stages[index].outputSample,groups:certified.stages[index].evaluation.groups,gate:g};
        if(index<task.stages.length-1){assert.ok(!g.next);await click(S.next);assert.equal((await state()).current,index+1);}
        return evidence;
      });
      if(!ok){complete=false;break;}
    }
    if(!complete)continue;
    await check('desktop layout and complete practice unlock full demonstration',async()=>{
      const l=await layoutEvidence(1600),g=await gate();assert.equal(g.full,false);
      await screenshot(`${task.id}-complete`);await click(S.full);await delay(120);
      const started=await snapshot();assert.equal(started.demo.phase,'playing');assert.equal(started.demo.scope,'full');
      await click(S.pause);const paused=await snapshot();assert.equal(paused.demo.phase,'paused');
      return {layout:l,gate:g,demo:started.demo,paused:paused.demo};
    });
    await check('gas to staged switching isolates layout and preserves practice draft',async()=>{
      const before=await state();await select('#task-select','cl2-lab-prep');
      assert.ok(await evaluate(`!document.querySelector('#gas-layout').hidden&&document.querySelector('#staged-layout').hidden`));
      await select('#task-select',task.id);const after=await state();
      const draft=s=>({current:s.current,certifications:s.certifications,stages:s.stages.map(({evaluation,...stage})=>stage)});
      assert.deepEqual(draft(after),draft(before));
      return {current:after.current,certifications:after.certifications.length,stages:after.stages.length};
    });
    await check('wrong retained residue/phase persists until undo; undo restores valid choice',async()=>{
      const index=task.id==='salt-purification'?2:3;await stageTab(index);
      const spec=task.stages[index],last=spec.reference.at(-1),a=spec.actions.find(a=>a.id===last.actionId),wrong=a.choices.find(c=>c.id!==last.choice);
      const saved=(await state()).stages[index].events.length;
      await perform({...last,choice:wrong.id},spec);await judgeAndEvaluate(spec);
      let s=await state();assert.equal(s.certifications.filter(Boolean).length,index);assert.ok(s.stages[index].evaluation.issues.some(e=>e.code==='wrong-retained-sample'));
      // A later correct click cannot erase the previously recorded wrong selection.
      await perform(last,spec);await judgeAndEvaluate(spec);s=await state();assert.equal(s.stages[index].evaluation.passed,false);
      await click(S.undo);await click(S.undo);await click(S.undo);
      await perform(last,spec);await judgeAndEvaluate(spec);s=await state();
      assert.equal(s.stages[index].events.length,saved);assert.ok(s.stages[index].evaluation.passed);
      return {stage:spec.id,wrongChoice:wrong.id,restoredOutput:s.stages[index].outputSample.defId,certifications:s.certifications.length};
    });
    await check('upstream modification invalidates certificates while preserving downstream drafts',async()=>{
      const before=await state(),future=before.stages.slice(1).map(s=>({equipment:s.equipment,relations:s.relations,events:s.events}));
      await stageTab(0);await click(S.undo);const after=await state();
      assert.equal(after.current,0);assert.equal(after.certifications.filter(Boolean).length,0);
      assert.deepEqual(after.stages.slice(1).map(s=>({equipment:s.equipment,relations:s.relations,events:s.events})),future);
      assert.ok((await gate()).full);
      // Repair through the normal UI, retaining the original route's causal history.
      await perform(task.stages[0].reference.at(-1),task.stages[0]);await judgeAndEvaluate(task.stages[0]);
      return {beforeCertifications:before.certifications.length,afterCertifications:after.certifications.length,downstreamEventCounts:after.stages.slice(1).map(s=>s.events.length)};
    });
    await check('DOM JSON import clears certificates and derived claims and preserves draft events',async()=>{
      await click(S.export);
      const exported=await evaluate(`document.querySelector(${JSON.stringify(S.json)}).value`);
      const raw=JSON.parse(exported),saved=raw.stages.map(s=>s.events);
      raw.current=4;raw.certifications=task.stages.map(s=>({stageId:s.id,passed:true}));
      raw.stages[0].facts={forged:true};raw.stages[0].observations=[{text:'FORGED SUCCESS'}];
      if(await evaluate(`!document.querySelector(${JSON.stringify(S.json)}).closest('details').open`))await click('#staged-layout .panel-block:last-child details > summary');
      await type(S.json,JSON.stringify(raw));
      assert.equal(await evaluate(`document.querySelector(${JSON.stringify(S.json)}).value`),JSON.stringify(raw),'native text input must reach import textarea');
      await click(S.import);
      const s=await state();assert.equal(s.current,0);assert.equal(s.certifications.filter(Boolean).length,0);
      assert.deepEqual(s.stages.map(s=>s.events),saved);assert.equal(s.stages[0].facts.forged,undefined);
      assert.ok(s.stages[0].observations.every(o=>o.text!=='FORGED SUCCESS'));assert.ok((await gate()).full);
      return {events:s.stages.map(s=>s.events.length),current:s.current,certifications:s.certifications.length,derivedForgeryRejected:true};
    });
  }
}

try {
  const edgePath=process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  edge=spawn(edgePath,['--headless=new','--no-first-run','--no-default-browser-check','--disable-background-timer-throttling','--disable-renderer-backgrounding','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:['ignore','ignore','pipe']});
  let stderr='';
  const endpoint=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error(`No Edge DevTools endpoint: ${stderr}`)),15000);
    edge.once('error',error=>{clearTimeout(timer);reject(error);});
    edge.stderr.on('data',chunk=>{stderr+=chunk.toString();const match=stderr.match(/DevTools listening on (ws:\/\/\S+)/);if(match){clearTimeout(timer);resolve(match[1]);}});
  });
  socket=new WebSocket(endpoint);
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('WebSocket open timed out')),10000);socket.addEventListener('open',()=>{clearTimeout(timer);resolve();},{once:true});socket.addEventListener('error',reject,{once:true});});
  socket.addEventListener('message',event=>{
    const message=JSON.parse(event.data);
    if(message.id){const p=pending.get(message.id);if(!p)return;pending.delete(message.id);clearTimeout(p.timer);if(message.error)p.reject(new Error(JSON.stringify(message.error)));else p.resolve(message.result);}
    else if(message.method==='Runtime.exceptionThrown')report.errors.push({task:currentTask,type:'exception',detail:message.params.exceptionDetails});
    else if(message.method==='Runtime.consoleAPICalled'&&message.params.type==='error')report.errors.push({task:currentTask,type:'console.error',detail:message.params.args.map(a=>a.value??a.description).join(' ')});
    else if(message.method==='Log.entryAdded'&&message.params.entry.level==='error')report.errors.push({task:currentTask,type:'log.error',detail:message.params.entry});
  });
  report.browser=await cdp('Browser.getVersion',{},null);
  const {targetId}=await cdp('Target.createTarget',{url:'about:blank'},null);
  sid=(await cdp('Target.attachToTarget',{targetId,flatten:true},null)).sessionId;
  await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Log.enable');
  await viewport();
  await runScenarios();
  currentTask='all';
  await check('no browser console errors or uncaught exceptions',()=>{assert.deepEqual(report.errors,[]);return [];});
} catch(error) {
  report.checks.push({task:currentTask,name:'runner',passed:false,error:error.stack});console.error(error.stack);
} finally {
  try {if(socket?.readyState===WebSocket.OPEN)await cdp('Browser.close',{},null);} catch {}
  socket?.close();edge?.kill();
  await delay(350);
  try {rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:150});report.cleanup.profileRemoved=true;}catch(error){report.cleanup.profileRemoved=false;report.cleanup.error=error.message;report.checks.push({task:'cleanup',name:'temporary profile removed',passed:false,error:error.message});}
  report.cleanup.browserKillRequested=!!edge;
  for(const p of pending.values()){clearTimeout(p.timer);p.reject(new Error('Browser closed'));}pending.clear();
  clearTimeout(hardTimeout);flush();
  console.log(JSON.stringify({passed:report.passed,failed:report.failed,errors:report.errors.length,report:path.relative(root,reportPath).replaceAll('\\','/'),cleanup:report.cleanup}));
}
process.exitCode=report.failed?1:0;
