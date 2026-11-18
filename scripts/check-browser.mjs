#!/usr/bin/env node
// Real Edge/CDP checks. No dependencies, no product-source changes.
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
const profile = mkdtempSync(path.join(tmpdir(), 'chemistry-browser-'));
const edgePath = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const edge = spawn(edgePath, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
let stderr = '';
const endpoint = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`No Edge DevTools endpoint: ${stderr}`)), 15000);
  edge.once('error', reject);
  edge.stderr.on('data', chunk => {
    stderr += chunk.toString();
    const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (match) { clearTimeout(timer); resolve(match[1]); }
  });
});
const socket = new WebSocket(endpoint);
await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
let sequence = 0;
const pending = new Map();
const errors = [];
let currentTask = 'setup';
socket.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const call = pending.get(message.id);
    if (!call) return;
    pending.delete(message.id); clearTimeout(call.timer);
    if (message.error) call.reject(new Error(JSON.stringify(message.error)));
    else call.resolve(message.result);
  } else if (message.method === 'Runtime.exceptionThrown') {
    errors.push({ task: currentTask, type: 'exception', detail: message.params.exceptionDetails });
  } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    errors.push({ task: currentTask, type: 'console.error', detail: message.params.args.map(a => a.value ?? a.description).join(' ') });
  } else if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    errors.push({ task: currentTask, type: 'log.error', detail: message.params.entry });
  }
});
function cdp(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 12000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
}
const report = { startedAt: new Date().toISOString(), node: process.version, browser: await cdp('Browser.getVersion'), source: 'assets/site/index.html', checks: [], errors, screenshots: [] };
let sid;
async function evaluate(expression) {
  const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sid);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
async function waitFor(expression, timeout = 5000) {
  const until = Date.now() + timeout;
  do { if (await evaluate(expression)) return; await delay(45); } while (Date.now() < until);
  throw new Error(`Wait failed: ${expression}`);
}
async function check(name, operation) {
  try {
    const evidence = await operation();
    report.checks.push({ task: currentTask, name, passed: true, evidence });
    console.log(`PASS ${currentTask}: ${name}`);
    return true;
  } catch (error) {
    report.checks.push({ task: currentTask, name, passed: false, error: error.stack });
    console.error(`FAIL ${currentTask}: ${name}: ${error.message}`);
    try { await screenshot(`${currentTask}-FAIL-${report.checks.length}`); } catch {}
    return false;
  }
}
async function screenshot(name) {
  const { data } = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sid);
  const target = path.join(out, `${name}.png`);
  writeFileSync(target, Buffer.from(data, 'base64'));
  report.screenshots.push(path.relative(root, target).replaceAll('\\', '/'));
}
async function click(selector) {
  const point = await evaluate(`(() => {const e=document.querySelector(${JSON.stringify(selector)}); if(!e)throw Error('Missing '+${JSON.stringify(selector)}); e.scrollIntoView({block:'center',inline:'nearest'}); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,disabled:e.disabled,hidden:!r.width||!r.height};})()`);
  assert.ok(!point.disabled && !point.hidden, `${selector} unavailable`);
  await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1 }, sid);
  await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button: 'left', clickCount: 1 }, sid);
  await delay(35);
}
async function drag(x, y, dx, dy) {
  await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }, sid);
  await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 }, sid);
  for (let n = 1; n <= 6; n++) {
    await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + dx * n / 6, y: y + dy * n / 6, button: 'left', buttons: 1 }, sid);
    await delay(12);
  }
  await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x + dx, y: y + dy, button: 'left', buttons: 0, clickCount: 1 }, sid);
  await delay(35);
}
async function select(selector, value) {
  await evaluate(`(() => {const e=document.querySelector(${JSON.stringify(selector)}); e.value=${JSON.stringify(value)}; e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await delay(35);
}
async function installProbe() {
  await evaluate(`(() => {
    window.__test={players:[],oldFX:[],speed:650};
    const original=GAS_DEMO.create;
    GAS_DEMO.create=function(plan,handlers){
      const originalDurations=plan.map(p=>p.step.ms);
      plan.forEach(p=>p.step.ms=__test.speed);
      const player=original(plan,handlers);
      __test.players.push({player,originalDurations,plan,events:[]});
      return player;
    };
    window.__snapshot=()=>({task:document.querySelector('#task-select').value, cards:[...document.querySelectorAll('.device-card')].map(e=>({id:e.dataset.instanceId,x:e.style.left,y:e.style.top,title:e.querySelector('h3').textContent,configs:[...e.querySelectorAll('select')].map(s=>s.value)})),score:document.querySelector('#score-box').textContent,bar:document.querySelector('#demo-bar').style.width,phase:__test.players.at(-1)?.player.getPhase(),index:__test.players.at(-1)?.player.getIndex()});
  })()`);
}
async function load(task, reload = false) {
  if (reload) await cdp('Page.reload', { ignoreCache: true }, sid);
  else await cdp('Page.navigate', { url: `${pathToFileURL(path.join(root, 'assets/site/index.html')).href}?task=${encodeURIComponent(task)}` }, sid);
  await waitFor(`document.readyState==='complete' && !!window.LAB_EXPERIMENTS && !!document.querySelector('#task-select option')`);
  await installProbe();
}
async function standard() { await click('#btn-standard'); await waitFor(`document.querySelector('#score-box').classList.contains('is-pass')`); }
async function scorePassed() {
  return evaluate(`({score:document.querySelector('.score-number')?.textContent,pass:document.querySelector('#score-box').classList.contains('is-pass'),demo:!document.querySelector('#demo').hidden,dims:document.querySelectorAll('.dimension.is-pass').length})`);
}
try {
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  sid = (await cdp('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  await cdp('Runtime.enable', {}, sid);
  await cdp('Page.enable', {}, sid);
  await cdp('Log.enable', {}, sid);
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1050, deviceScaleFactor: 1, mobile: false }, sid);
  await load('cl2-lab-prep');
  const tasks = await evaluate(`LAB_EXPERIMENTS.map(p=>({id:p.id,title:p.title,standard:p.standard}))`);
  assert.equal(tasks.length, 5);
  for (const task of tasks) {
    currentTask = task.id;
    await load(task.id);
    await check('query task selects correct experiment', async () => {
      const actual = await evaluate(`({selected:document.querySelector('#task-select').value,title:document.querySelector('#task-sub').textContent})`);
      assert.equal(actual.selected, task.id); assert.ok(actual.title.includes(task.title)); return actual;
    });
    await standard();
    await check('reference scores 100 with five full dimensions and every FX mounted', async () => {
      const result = await scorePassed();
      assert.equal(result.score, '100/100'); assert.ok(result.pass && result.demo); assert.equal(result.dims, 5);
      const mounts = await evaluate(`Array.from(document.querySelectorAll('.device-visual>svg')).map(s=>({fx:!!s._gasFX,nodes:s.querySelector('.apparatus-effects')?.childElementCount||0}))`);
      assert.equal(mounts.length, task.standard.length); assert.ok(mounts.every(m=>m.fx && m.nodes>0)); return { ...result, mounts };
    });
    const config = await evaluate(`(() => {const p=LAB_EXPERIMENTS.find(p=>p.id===document.querySelector('#task-select').value); const index=p.standard.findIndex(id=>{const d=p.devicesData.devices.find(d=>d.defId===id);return d.config && Object.keys(d.config.issues||{}).length}); const d=p.devicesData.devices.find(d=>d.defId===p.standard[index]);return {index,key:d.config.key,good:d.config.default,bad:Object.keys(d.config.issues)[0]};})()`);
    const configSelector = `.device-card:nth-of-type(${config.index + 1}) select`;
    // Device cards are articles appended to bench; nth-of-type counts articles only.
    await check('wrong configuration rejected and demonstration locked', async () => {
      await select(configSelector, config.bad); await click('#btn-evaluate');
      const r = await evaluate(`({fail:document.querySelector('#score-box').classList.contains('is-fail'),locked:!document.querySelector('#demo-lock').hidden,hidden:document.querySelector('#demo').hidden,issues:document.querySelector('#issues').textContent})`);
      assert.ok(r.fail && r.locked && r.hidden); return r;
    });
    await check('correcting configuration restores passing evaluation', async () => {
      await select(configSelector, config.good); await click('#btn-evaluate');
      const r = await scorePassed(); assert.ok(r.pass && r.demo); assert.equal(r.score, '100/100'); return r;
    });
    await check('play pause device drag resume and completion', async () => {
      await click('#btn-play'); await delay(170);
      assert.equal(await evaluate(`__test.players.at(-1).player.getPhase()`), 'playing');
      await click('#btn-pause');
      const paused = await evaluate(`__snapshot()`);
      assert.equal(paused.phase, 'paused'); assert.ok(parseFloat(paused.bar)>0);
      await delay(130);
      assert.equal(await evaluate(`document.querySelector('#demo-bar').style.width`), paused.bar);
      const point = await evaluate(`(() => {const e=document.querySelector('.device-card');e.scrollIntoView({block:'center',inline:'center'}); const r=e.querySelector('h3').getBoundingClientRect();return {x:r.x+25,y:r.y+r.height/2}})()`);
      await drag(point.x, point.y, 24, 18);
      const moved = await evaluate(`__snapshot()`);
      assert.equal(moved.phase, 'paused'); assert.equal(moved.bar, paused.bar); assert.equal(moved.index, paused.index);
      assert.ok(moved.cards[0].x!==paused.cards[0].x || moved.cards[0].y!==paused.cards[0].y, 'device must move');
      assert.equal(await evaluate(`document.querySelector('#btn-play').textContent`), '继续');
      await click('#btn-play'); assert.equal(await evaluate(`__test.players.at(-1).player.getPhase()`), 'playing');
      await waitFor(`__test.players.at(-1).player.getPhase()==='done'`, task.standard.length * 850 + 1500);
      const done = await evaluate(`({snapshot:__snapshot(),label:document.querySelector('#demo-label').textContent,playDisabled:document.querySelector('#btn-play').disabled,pauseDisabled:document.querySelector('#btn-pause').disabled,replayEnabled:!document.querySelector('#btn-replay').disabled})`);
      assert.equal(done.snapshot.bar, '100%'); assert.ok(done.label.includes('演示完成')); assert.ok(done.playDisabled && done.pauseDisabled && done.replayEnabled);
      await screenshot(`${task.id}-complete`); return { paused, moved, done, stepMs:650 };
    });
    await check('blank canvas drags up and down', async () => {
      await evaluate(`(() => {const s=document.querySelector('.bench-scroll');s.scrollLeft=0;s.scrollTop=0;s.scrollIntoView({block:'center'});})()`);
      const box = await evaluate(`(() => {const s=document.querySelector('.bench-scroll'),r=s.getBoundingClientRect();return {x:r.x+100,y:r.y+90,max:s.scrollHeight-s.clientHeight}})()`);
      assert.ok(box.max>0);
      await drag(box.x, box.y, 0, -60);
      const up = await evaluate(`document.querySelector('.bench-scroll').scrollTop`);
      assert.ok(up>20, `upward drag scrollTop=${up}`);
      // At scrollTop 60 the empty strip remains above cards (moved cards start at y138).
      await drag(box.x, box.y-45, 0, 45);
      const down = await evaluate(`document.querySelector('.bench-scroll').scrollTop`);
      assert.ok(down<up-15, `downward drag ${up}->${down}`); return {up,down};
    });
    await check('reload restores current task devices configs and connections', async () => {
      const before = await evaluate(`({snapshot:__snapshot(),saved:JSON.parse(localStorage.getItem('chemistry-lab:multi:'+document.querySelector('#task-select').value+':v1'))})`);
      await load(task.id, true);
      const after = await evaluate(`__snapshot()`);
      assert.equal(after.task, task.id); assert.equal(after.cards.length, before.snapshot.cards.length);
      assert.deepEqual(after.cards.map(c=>[c.id,c.configs]),before.snapshot.cards.map(c=>[c.id,c.configs]));
      await click('#btn-evaluate'); assert.ok((await scorePassed()).pass); return { before:before.snapshot, after, savedConnections:before.saved.connections.length };
    });
    // Recover a usable reference after a persistence failure so the other checks still run.
    await standard();
    await check('switch task stops old player clears old FX and isolates palette', async () => {
      await click('#btn-play'); await delay(120);
      await evaluate(`__test.oldPlayer=__test.players.at(-1).player;__test.oldFX=[...document.querySelectorAll('.device-visual>svg')].map(s=>s._gasFX)`);
      const next = tasks[(tasks.indexOf(task)+1)%tasks.length];
      await select('#task-select', next.id);
      const switched = await evaluate(`({phase:__test.oldPlayer.getPhase(),oldFXCleared:__test.oldFX.every(f=>f.g.style.display==='none'),snapshot:__snapshot(),palette:[...document.querySelectorAll('.candidate')].map(e=>e.dataset.defId),allowed:LAB_EXPERIMENTS.find(p=>p.id===document.querySelector('#task-select').value).devicesData.devices.map(d=>d.defId),bar:document.querySelector('#demo-bar').style.width,lock:!document.querySelector('#demo-lock').hidden})`);
      assert.equal(switched.phase,'idle'); assert.ok(switched.oldFXCleared); assert.equal(switched.snapshot.task,next.id); assert.equal(switched.bar,'0%'); assert.ok(switched.lock);
      assert.ok(switched.palette.length && switched.palette.every(id=>switched.allowed.includes(id)));
      await delay(170); assert.equal(await evaluate(`__test.oldPlayer.getPhase()`),'idle');
      await select('#task-select', task.id);
      const restored = await evaluate(`__snapshot()`);
      assert.equal(restored.cards.length,task.standard.length);
      await click('#btn-evaluate'); assert.ok((await scorePassed()).pass); return { switched, restored };
    });
  }
  currentTask = 'all';
  await check('browser console and uncaught errors remain empty', () => { assert.deepEqual(errors, []); return []; });
} catch (error) {
  report.checks.push({ task:currentTask, name:'runner', passed:false, error:error.stack });
  console.error(error.stack);
} finally {
  report.finishedAt = new Date().toISOString();
  report.passed = report.checks.filter(c=>c.passed).length;
  report.failed = report.checks.filter(c=>!c.passed).length;
  writeFileSync(path.join(out,'browser-report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({passed:report.passed,failed:report.failed,errors:errors.length,report:'standalone/verification/browser-report.json'}));
  try { await cdp('Browser.close'); } catch {}
  socket.close(); edge.kill();
  await delay(300);
  try { rmSync(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100}); } catch {}
}
process.exitCode = report.failed ? 1 : 0;
