#!/usr/bin/env node
// Real DOM acceptance checks for direct apparatus operation. Node >=22, no dependencies.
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
const reportPath = path.join(out, `direct-browser-${tag}-report.json`);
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
}, Number(process.env.STAGED_TIMEOUT_MS || 420000));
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
async function snapshot(){return evaluate('STAGED_UI.inspect()');}
async function load(task){await cdp('Page.navigate',{url:pathToFileURL(path.join(root,source)).href+'?task='+task});await waitFor('!!window.DIRECT_LAB && !!document.querySelector("#st-next")');if((await snapshot()).mode==='reference')await click('#st-practice');}
async function place(id){await click('#st-palette [data-def-id="'+id+'"]');await evaluate('document.querySelector("#st-bench").focus()');await key('Enter');}
async function progress(id){return evaluate(`STAGED_UI.inspect().stages[STAGED_UI.inspect().current].progress[${JSON.stringify(id)}]||0`);}
async function coordinates(a){return evaluate(`(()=>{const e=document.querySelector('[data-op="${a.id}"]'),t=document.querySelector('[data-di-id="${a.target}"] svg'),s=document.querySelector('#st-scroll');const b=document.querySelector('#st-bench').getBoundingClientRect(),r=t.getBoundingClientRect(),er=e.getBoundingClientRect();s.scrollTop=0;s.scrollLeft=0;const x=t.getBoundingClientRect(),y=e.getBoundingClientRect();return {x:y.x+y.width/2,y:y.y+y.height/2,tx:x.x+120,ty:x.y+${a.kind==='stir'?165:90}};})()`);}
async function pointer(a,portion=1,touch=false){let p=await coordinates(a);await evaluate('document.querySelector("#st-scroll").scrollIntoView({block:"center"})');p=await coordinates(a);const type=touch?'touch':'mouse';if(touch){await cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:p.x,y:p.y,id:1}]});await cdp('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.tx,y:p.ty,id:1}]});}else{await cdp('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',buttons:1,clickCount:1});await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.tx,y:p.ty,button:'left',buttons:1});}
if(a.kind==='pour'){if(portion===1)await waitFor(`(STAGED_UI.inspect().stages[STAGED_UI.inspect().current].progress[${JSON.stringify(a.id)}]||0)===1`,12000);else await delay(a.duration*portion+160);}else for(let n=0;n<28*portion;n++){const x=p.tx+(n%2?25:-25),y=p.ty+(n%3?7:-7);if(touch)await cdp('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y,id:1}]});else await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:'left',buttons:1});await delay(20);}
if(touch)await cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.tx,y:p.ty,button:'left',buttons:0});await delay(70);}
async function doStage(task,index){let f=await evaluate(`DIRECT_LAB.flow(${JSON.stringify(task)},${index})`);for(const a of f){if((await progress(a.id))>=1)continue;if(a.kind==='auto'){await waitFor(`(STAGED_UI.inspect().stages[${index}].progress[${JSON.stringify(a.id)}]||0)===1`,15000);}else if(a.kind==='pour'||a.kind==='stir'){await pointer(a);try{await waitFor(`(STAGED_UI.inspect().stages[${index}].progress[${JSON.stringify(a.id)}]||0)===1`,3000);}catch(e){throw Error(e.message+' progress '+await progress(a.id)+' NOTICE '+await evaluate('document.querySelector("#st-notice").textContent'));}}else await click('[data-op="'+a.id+'"]');}await waitFor(`STAGED_UI.inspect().stages[${index}].passed`);}
async function runScenarios(){for(const id of ['salt-purification','seaweed-iodine']){currentTask=id;await viewport(1600,1200);await load(id);
await check('direct interface has no action dropdown and first gate is locked',async()=>{assert.equal(await evaluate('!!document.querySelector("#st-action")'),false);assert.equal(await evaluate('document.querySelector("#st-next").disabled'),true);return true;});
for(let i=0;i<5;i++){
 if(i>0)await click('#st-next');
 if(!(id==='seaweed-iodine'&&i===4)){const ids=await evaluate(`DIRECT_LAB.palette(${JSON.stringify(id)},${i})`);for(const k of ids)await place(k);}
 if(i===0){await check('wrong order blocked and body movement does not transfer sample',async()=>{let a=await evaluate(`DIRECT_LAB.flow(${JSON.stringify(id)},0).find(a=>a.id==='water')`);await pointer(a,.15);assert.equal(await progress('water'),0);const before=JSON.stringify((await snapshot()).state.stages[0].log);await drag('[data-di-id="beaker"] .device-visual',12,0);assert.equal(JSON.stringify((await snapshot()).state.stages[0].log),before);return true;});
 await check('pour interruption and reload preserve partial transfer without resuming',async()=>{const a=await evaluate(`DIRECT_LAB.flow(${JSON.stringify(id)},0)[0]`);await pointer(a,.25,id==='seaweed-iodine');const p=await progress('solid');assert.ok(p>0&&p<1,p);await delay(300);assert.equal(await progress('solid'),p);await cdp('Page.reload');await waitFor('!!document.querySelector("#st-next")');if((await snapshot()).mode==='reference')await click('#st-practice');assert.ok((await snapshot()).paused);assert.equal(await progress('solid'),p);return {partial:p};});
 }
 const ok=await check('phase '+i+' completes through actual apparatus pointer controls',async()=>{await doStage(id,i);const s=await snapshot();assert.ok(s.stages[i].passed);assert.equal(s.current,i);return {progress:s.stages[i].progress,history:s.stages[i].history};});if(!ok)break;
 await screenshot(id+'-phase-'+i);
}
await check('blank canvas pans in both directions without altering chemistry',async()=>{await evaluate('document.querySelector("#st-scroll").scrollTop=0');const before=JSON.stringify((await snapshot()).state.stages.map(s=>s.log));await panBlank(-65);const top=await evaluate('document.querySelector("#st-scroll").scrollTop');assert.ok(top>0,top);await panBlank(65);assert.ok((await evaluate('document.querySelector("#st-scroll").scrollTop'))<top);assert.equal(JSON.stringify((await snapshot()).state.stages.map(s=>s.log)),before);return {top};});
await check('reference repeated entry cannot overwrite practice',async()=>{const before=JSON.stringify((await snapshot()).practice);await click('#st-reference');await click('#btn-standard');await click('#st-practice');assert.equal(JSON.stringify((await snapshot()).practice),before);return true;});
await check('switching to original chlorine and back preserves but pauses direct practice',async()=>{const before=(await snapshot()).state;await select('#task-select','cl2-lab-prep');assert.equal(await evaluate('document.querySelector("#gas-layout").hidden'),false);await select('#task-select',id);assert.deepEqual((await snapshot()).state,before);assert.ok((await snapshot()).paused);return true;});
await check('upstream undo invalidates future while retaining drafts',async()=>{await click('[data-stage-index="0"]');const before=(await snapshot()).state.stages.slice(1);await click('#st-undo');const s=await snapshot();assert.equal(s.stages[0].passed,false);assert.deepEqual(s.state.stages.slice(1),before);return true;});
await check('mobile page has no horizontal document overflow',async()=>{await viewport(390,844);const m=await evaluate('({w:innerWidth,s:document.documentElement.scrollWidth})');assert.ok(m.s<=m.w+1,JSON.stringify(m));await screenshot(id+'-mobile');return m;});
}}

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
