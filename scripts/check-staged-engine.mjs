#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import '../assets/site/staged-engine.js';
import '../assets/site/data/staged-tasks.js';

const E = globalThis.STAGED_ENGINE;
let checks = 0;
function check(name, fn) { fn(); checks++; console.log(`PASS ${name}`); }
const task = {
  id: 'qualitative-fixture', title: '定性阶段重放', initialSample: { id: 'raw', label: '混合物', facts: { impurity: true, dissolved: false } },
  stages: [
    { id: 'separate', title: '溶解与过滤', tools: ['beaker', 'rod', 'filter'], relations: [{ from: 'filter', to: 'beaker', kind: 'receive' }],
      actions: [
        { id: 'dissolve', label: '溶解', tool: 'beaker', preconditions: { tools: ['rod'] }, set: { dissolved: true }, observation: '可溶物溶解' },
        { id: 'test', label: '取样检验', tool: 'beaker', checks: [
          { when: { facts: { dissolved: false } }, observation: '仍有未溶解样品', set: { checked: false } },
          { when: { facts: { dissolved: true } }, observation: '检验溶解完成', set: { checked: true } }
        ] },
        { id: 'filter', label: '过滤', tool: 'filter', target: 'beaker', requires: ['dissolve', 'test'], preconditions: { facts: { checked: true }, relations: [{ from: 'filter', to: 'beaker', kind: 'receive' }] },
          samples: [{ id: 'filtrate', label: '滤液', kind: 'liquid', unset: ['impurity'] }, { id: 'residue', label: '滤渣', kind: 'solid' }], observation: '滤液流入承接烧杯' },
        { id: 'retain', label: '保留产物', tool: 'beaker', requires: ['filter'], choices: [{ id: 'liquid', label: '保留滤液', sample: 'filtrate' }, { id: 'solid', label: '保留滤渣', sample: 'residue' }] }
      ], sequence: ['dissolve', 'test', 'filter', 'retain'], output: { id: 'clear', label: '待加热滤液', sample: 'filtrate', facts: { dissolved: true, checked: true }, absent: ['impurity'] }, judgment: { options: [{ id: 'ready', label: '可交接' }], correct: 'ready' } },
    { id: 'finish', title: '温和分离', tools: ['dish'], actions: [
      { id: 'gentle', label: '温和分离', tool: 'dish', preconditions: { facts: { dissolved: true }, absent: ['impurity'] }, set: { crystal: true }, observation: '形成晶体' },
      { id: 'unsafe', label: '错误加热', tool: 'dish', set: { unsafeHeating: true } }
    ], sequence: ['gentle'], output: { id: 'crystals', label: '晶体', facts: { crystal: true }, absent: ['unsafeHeating'] } }
  ]
};
function equipment(state, index = state.current) {
  const spec = task.stages[index];
  state.stages[index].equipment = spec.tools.map((defId, n) => ({ instanceId: `i${index}-${n}`, defId, x: n * 200, y: 10 }));
  state.stages[index].relations = (spec.relations || []).map(r => ({ ...r, from: state.stages[index].equipment.find(e => e.defId === r.from).instanceId, to: state.stages[index].equipment.find(e => e.defId === r.to).instanceId }));
  return state;
}
function perform(state, action, params = {}) {
  if (action === 'filter' && !params.targetId) params.targetId = state.stages[0].equipment.find(e => e.defId === 'beaker').instanceId;
  return E.record(task, state, action, params);
}
function firstStage() {
  let s = equipment(E.initial(task));
  for (const id of ['dissolve', 'test', 'filter']) s = perform(s, id);
  s = perform(s, 'retain', { choice: 'liquid' });
  s.stages[0].judgment = 'ready';
  return s;
}
function bothStages() {
  let s = E.certify(task, firstStage()); s.current = 1; s = equipment(s);
  s = perform(s, 'gentle'); s.stages[1].output = 'crystals';
  return E.certify(task, s);
}
function hasIssue(s, code, index = s.current) { return E.evaluate(task, s, index).issues.some(e => e.code === code); }

check('classic script exposes global API without app or Node dependencies', () => {
  const context = { globalThis: {} }; vm.runInNewContext(readFileSync(new URL('../assets/site/staged-engine.js', import.meta.url), 'utf8'), context);
  assert.equal(typeof context.globalThis.STAGED_ENGINE.replay, 'function');
});
check('Node side-effect import exposes complete API', () => {
  for (const id of ['initial', 'record', 'replay', 'evaluate', 'certify', 'invalidate', 'undo', 'reference', 'restore', 'export']) assert.equal(typeof E[id], 'function');
});
check('valid actions replay facts and derive actual observations', () => {
  const s = firstStage(); assert.equal(E.evaluate(task, s).passed, true);
  assert.equal(s.stages[0].facts.impurity, undefined);
  assert.equal(s.stages[0].observations.find(o => o.actionId === 'test').text, '检验溶解完成');
  assert.equal(s.stages[0].outputSample.sourceId, s.stages[0].input.id);
  assert.equal(E.evaluate(task, s).groups.length, 3);
});
check('insufficient-state check produces different observation, never menu-selected success', () => {
  let s = equipment(E.initial(task)); s = perform(s, 'test', { observation: '检验溶解完成', facts: { checked: true } });
  assert.equal(s.stages[0].observations[0].text, '仍有未溶解样品');
  assert.equal(s.stages[0].facts.checked, false);
});
check('late dissolution cannot retroactively repair filtering before correct endpoint', () => {
  let s = equipment(E.initial(task)); s = perform(s, 'test'); s = perform(s, 'filter');
  for (const id of ['dissolve', 'test', 'filter']) s = perform(s, id);
  s = perform(s, 'retain', { choice: 'liquid' }); s.stages[0].judgment = 'ready';
  assert.equal(E.evaluate(task, s).passed, false); assert.equal(hasIssue(s, 'missing-prerequisite'), true);
});
check('adding apparatus after action does not repair missing action-time equipment', () => {
  let s = E.initial(task); s.stages[0].equipment = [{ instanceId: 'b', defId: 'beaker' }]; s = perform(s, 'dissolve');
  s = equipment(s); s = perform(s, 'dissolve');
  assert.equal(hasIssue(s, 'missing-tool'), true);
});
check('adding relation later cannot repair earlier filtering snapshot', () => {
  let s = equipment(E.initial(task)); s.stages[0].relations = [];
  s = perform(s, 'dissolve'); s = perform(s, 'test'); s = perform(s, 'filter'); s = equipment(s);
  s = perform(s, 'filter'); assert.equal(hasIssue(s, 'missing-relation'), true);
});
check('tool instance mismatch is an error even when correct tool exists elsewhere', () => {
  let s = equipment(E.initial(task)); s = perform(s, 'dissolve', { toolId: s.stages[0].equipment.find(e => e.defId === 'rod').instanceId });
  assert.equal(hasIssue(s, 'wrong-tool'), true); assert.equal(s.stages[0].facts.dissolved, false);
});
check('wrong input identity cannot manufacture facts', () => {
  let s = equipment(E.initial(task)); s = perform(s, 'dissolve', { inputId: 'invented/filtrate' });
  assert.equal(hasIssue(s, 'wrong-input'), true); assert.equal(s.stages[0].facts.dissolved, false);
});
check('retaining residue then switching to filtrate preserves recorded mistake', () => {
  let s = equipment(E.initial(task)); for (const id of ['dissolve', 'test', 'filter']) s = perform(s, id);
  s = perform(s, 'retain', { choice: 'solid' }); s = perform(s, 'retain', { choice: 'liquid' }); s.stages[0].judgment = 'ready';
  assert.equal(hasIssue(s, 'wrong-retained-sample'), true); assert.equal(E.evaluate(task, s).passed, false);
  s = E.undo(task, s, 0, 3); s = perform(s, 'retain', { choice: 'liquid' }); s.stages[0].judgment = 'ready';
  assert.equal(E.evaluate(task, s).passed, true);
});
check('judgment is a student conclusion, separately required from generated observations', () => {
  let s = firstStage(); s.stages[0].judgment = 'wrong'; assert.equal(hasIssue(s, 'incorrect-judgment'), true);
  s.stages[0].judgment = ''; assert.equal(hasIssue(s, 'incorrect-judgment'), true);
  s.stages[0].judgment = 'ready'; s = E.certify(task, s);
  assert.equal(s.stages[0].judgment, 'ready'); assert.equal(s.stages[0].evaluation.passed, true);
});
check('certification is linear and does not auto-advance', () => {
  let s = E.certify(task, firstStage()); assert.equal(s.current, 0); assert.equal(s.certifications[0].passed, true);
  s.current = 1; s = equipment(s); s = perform(s, 'gentle'); s.stages[1].output = 'crystals'; s = E.certify(task, s);
  assert.equal(s.certifications.length, 2); assert.equal(s.certifications[1].passed, true);
});
check('upstream undo invalidates downstream certifications but preserves future drafts', () => {
  let s = bothStages(); const future = JSON.stringify(s.stages[1].events);
  s = E.undo(task, s, 0, 0);
  assert.equal(s.certifications.length, 0); assert.equal(JSON.stringify(s.stages[1].events), future);
  assert.equal(s.current, 0); assert.equal(hasIssue(s, 'wrong-input', 1), true);
});
check('moving equipment coordinates keeps existing certifications', () => {
  let s = bothStages(); s.stages[0].equipment[0].x += 500; s = E.replay(task, s);
  assert.equal(s.certifications.filter(Boolean).length, 2);
});
check('chemical apparatus edits invalidate certification even without explicit invalidate', () => {
  let s = bothStages(); s.stages[0].equipment[0].config = { contaminated: true }; s = E.replay(task, s);
  assert.equal(s.certifications.length, 0); assert.equal(s.current, 0);
});
check('forged derived facts, observations and certifications have no authority', () => {
  let s = E.initial(task); s.stages[0].facts = { dissolved: true, checked: true }; s.stages[0].observations = [{ text: '合格' }];
  s.certifications = [{ passed: true }, { passed: true }]; s.current = 1;
  s = E.replay(task, s); assert.equal(s.current, 0); assert.equal(s.certifications.length, 0);
  assert.equal(s.stages[0].facts.dissolved, false); assert.deepEqual(s.stages[0].observations, []);
});
check('restore atomically reconstructs events but clears certifications and locks current', () => {
  const old = bothStages(), raw = JSON.parse(E.export(task, old));
  raw.current = 1; raw.certifications = [{ passed: true }, { passed: true }]; raw.stages[0].facts = { fake: true }; raw.stages[0].observations = [{ text: 'fake' }];
  const s = E.restore(task, raw); assert.equal(s.current, 0); assert.equal(s.certifications.length, 0);
  assert.equal(s.stages[0].facts.fake, undefined); assert.equal(E.evaluate(task, s, 0).passed, true);
  assert.equal(hasIssue(s, 'upstream-uncertified', 1), true);
  const broken = JSON.parse(JSON.stringify(raw)); delete broken.stages[0].events[0].snapshot;
  assert.throws(() => E.restore(task, broken), /snapshot/); assert.equal(old.certifications.filter(Boolean).length, 2);
});
check('discarding event text alone cannot retain forged chemistry or certification', () => {
  let s = bothStages(); s.stages[0].events = []; s = E.replay(task, s);
  assert.equal(s.certifications.length, 0); assert.equal(E.evaluate(task, s).passed, false); assert.equal(s.stages[0].facts.dissolved, false);
});
check('error state survives later correct actions until undo removes its causal action', () => {
  let s = bothStages(); s.current = 1; s = perform(s, 'unsafe'); s = perform(s, 'gentle'); s.stages[1].output = 'crystals';
  assert.equal(hasIssue(s, 'endpoint-not-met'), true);
  s = E.undo(task, s, 1, 1); s.stages[1].output = 'crystals';
  assert.equal(E.evaluate(task, s, 1).passed, true);
});
check('all three groups must independently pass, with no averaged compensation', () => {
  let s = firstStage(); s.stages[0].equipment.pop(); const r = E.evaluate(task, s);
  assert.equal(r.groups.find(g => g.id === 'equipment').passed, false);
  assert.equal(r.groups.find(g => g.id === 'operations').passed, true);
  assert.equal(r.groups.find(g => g.id === 'sample').passed, true); assert.equal(r.passed, false);
});
check('reference is isolated, recursively frozen and cannot grant practice certification', () => {
  const practice = E.initial(task), reference = E.reference(task);
  assert.equal(reference.readonly, true); assert.equal(Object.isFrozen(reference.stages[0].events), true);
  assert.equal(E.evaluate(task, reference, 0).passed, true); assert.equal(E.evaluate(task, reference, 1).passed, true);
  assert.equal(practice.stages[0].events.length, 0); assert.equal(practice.certifications.length, 0);
  for (const operation of [() => E.record(task, reference, 'dissolve'), () => E.certify(task, reference), () => E.invalidate(task, reference, 0), () => E.undo(task, reference, 0, 0)]) assert.throws(operation, /read-only/);
  const imported = E.restore(task, E.export(task, reference)); assert.equal(imported.certifications.length, 0); assert.equal(imported.readonly, false);
});
check('JSON normalization rejects prototype pollution and mismatched task', () => {
  const raw = E.export(task, E.initial(task));
  assert.throws(() => E.restore(task, raw.replace('qualitative-fixture', 'other-task')), /mismatch/);
  assert.throws(() => E.restore(task, '{"__proto__":{"polluted":true}}'), /Unsafe/);
  assert.equal({}.polluted, undefined);
});
check('forged readonly flags cannot bypass replay normalization', () => {
  const s = E.initial(task); s.readonly = true; s.stages[0].facts = { dissolved: true }; s.certifications = [{ passed: true }];
  const fresh = E.replay(task, s); assert.equal(fresh.stages[0].facts.dissolved, false); assert.equal(fresh.certifications.length, 0);
});
check('instance names cannot impersonate required definition relation endpoints', () => {
  let s = firstStage();
  s.stages[0].equipment.push({ instanceId: 'filter', defId: 'rod' });
  s.stages[0].relations = [{ from: 'filter', to: s.stages[0].equipment.find(e => e.defId === 'beaker').instanceId, kind: 'receive' }];
  assert.equal(hasIssue(s, 'missing-relation'), true);
});
check('distractor and unknown apparatus make equipment group unsupported, not chemically wrong', () => {
  for (const defId of ['distillation', 'unknown-made-up']) {
    const s = firstStage(); s.stages[0].equipment.push({ instanceId: 'extra', defId });
    const r = E.evaluate(task, s); assert.equal(r.passed, false); assert.equal(r.groups[0].passed, false);
    assert.equal(r.issues.some(i => i.code === 'unsupported-tool' && /暂不评价/.test(i.message)), true);
  }
});
check('unsupported apparatus in action-time snapshots cannot be erased by later removal', () => {
  let s = equipment(E.initial(task)); s.stages[0].equipment.push({ instanceId: 'extra', defId: 'distillation' });
  s = perform(s, 'dissolve'); s.stages[0].equipment = s.stages[0].equipment.filter(e => e.instanceId !== 'extra');
  s = perform(s, 'dissolve'); assert.equal(hasIssue(s, 'unsupported-tool'), true);
});
check('explicit optional tools are accepted for stage and action snapshots', () => {
  const optionalTask = JSON.parse(JSON.stringify(task)); optionalTask.stages[0].optionalTools = ['stand'];
  let s = firstStage(); s = E.restore(optionalTask, E.export(task, s));
  s.stages[0].equipment.push({ instanceId: 'stand-1', defId: 'stand' });
  assert.equal(E.evaluate(optionalTask, s).passed, true);
});
check('relation dangling endpoints, self-links and invented kinds fail the equipment group', () => {
  const cases = [ { from: 'missing', to: 'i0-0', kind: 'receive' }, { from: 'i0-0', to: 'i0-0', kind: 'receive' }, { from: 'i0-2', to: 'i0-0', kind: 'teleport' } ];
  for (const relation of cases) {
    const s = firstStage(); s.stages[0].relations.push(relation); const r = E.evaluate(task, s);
    assert.equal(r.passed, false); assert.equal(r.groups[0].passed, false);
    assert.equal(r.issues.some(i => ['invalid-relation', 'unsupported-relation'].includes(i.code)), true);
  }
});
check('oversized drafts reject atomically rather than dropping trailing errors', () => {
  const s = firstStage(); const raw = JSON.parse(E.export(task, s));
  raw.stages[0].events = Array.from({ length: 1001 }, () => raw.stages[0].events[0]);
  assert.throws(() => E.restore(task, raw), /too large/);
  const invalid = JSON.parse(E.export(task, s)); invalid.stages[0].events = 'discard all errors';
  assert.throws(() => E.restore(task, invalid), /Invalid stage events/);
});
const realTasks = globalThis.STAGED_TASKS;
function realSetup(t, state, i) {
  state.current = i;
  state.stages[i].equipment = t.stages[i].tools.map((defId, n) => ({ instanceId: `real-${i}-${n}`, defId, x: n * 260, y: 100 }));
  state.stages[i].relations = (t.stages[i].relations || []).map(r => ({ ...r, from: state.stages[i].equipment.find(e => e.defId === r.from).instanceId, to: state.stages[i].equipment.find(e => e.defId === r.to).instanceId }));
  return state;
}
function realRecord(t, state, step) {
  const p = typeof step === 'string' ? { actionId: step } : { ...step };
  const a = t.stages[state.current].actions.find(a => a.id === p.actionId);
  if (a.target) p.targetId = state.stages[state.current].equipment.find(e => e.defId === a.target)?.instanceId;
  return E.record(t, state, p.actionId, p);
}
function realPrefix(t, n) {
  let s = E.initial(t);
  for (let i = 0; i < n; i++) {
    s = realSetup(t, s, i);
    for (const step of t.stages[i].reference) s = realRecord(t, s, step);
    s.stages[i].judgment = t.stages[i].judgment.correct;
    s = E.certify(t, s); assert.equal(s.certifications[i]?.passed, true, JSON.stringify(s.stages[i].evaluation));
  }
  if (n < t.stages.length) s = realSetup(t, s, n);
  return s;
}
check('both actual five-stage task references replay and pass all three groups', () => {
  assert.equal(realTasks.length, 2);
  for (const t of realTasks) {
    const ref = E.reference(t); assert.equal(ref.certifications.filter(Boolean).length, 5);
    for (let i = 0; i < 5; i++) { const r = E.evaluate(t, ref, i); assert.equal(r.passed, true, JSON.stringify(r)); assert.equal(r.groups.every(g => g.passed), true); }
  }
});
check('actual task imports require sequential recertification without trusting stored pass flags', () => {
  for (const t of realTasks) {
    let s = E.restore(t, E.export(t, E.reference(t))); assert.equal(s.current, 0); assert.equal(s.certifications.length, 0);
    for (let i = 0; i < t.stages.length; i++) {
      s.current = i; s = E.replay(t, s); assert.equal(s.current, i);
      assert.equal(E.evaluate(t, s, i).passed, true); s = E.certify(t, s);
    }
    assert.equal(s.certifications.filter(Boolean).length, 5);
  }
});
check('salt permits chemically independent NaOH-before-BaCl2 order', () => {
  const t = realTasks.find(t => t.id === 'salt-purification'); let s = realPrefix(t, 1);
  const route = t.stages[1].reference;
  const early = ['salt-naoh-small', 'salt-naoh-excess'];
  for (const id of early) s = realRecord(t, s, id);
  for (const step of route.filter(step => !early.includes(step.actionId))) s = realRecord(t, s, step);
  s.stages[1].judgment = t.stages[1].judgment.correct;
  assert.equal(E.evaluate(t, s).passed, true, JSON.stringify(E.evaluate(t, s)));
});
check('salt aliquot detects insufficient addition without cleaning bulk sample', () => {
  const t = realTasks.find(t => t.id === 'salt-purification'); let s = realPrefix(t, 1);
  for (const id of ['salt-bacl2-small', 'salt-settle', 'salt-test-sulfate']) s = realRecord(t, s, id);
  assert.equal(s.stages[1].facts.sulfateRemaining, true); assert.equal(s.stages[1].facts.sulfateTestClear, false);
  assert.match(s.stages[1].observations.at(-1).text, /出现新的白色沉淀/);
  for (const step of t.stages[1].reference.slice(1)) s = realRecord(t, s, step);
  s.stages[1].judgment = t.stages[1].judgment.correct; assert.equal(E.evaluate(t, s).passed, true, JSON.stringify(E.evaluate(t, s)));
});
check('salt invalid early carbonate remains erroneous after later correct processing', () => {
  const t = realTasks.find(t => t.id === 'salt-purification'); let s = realPrefix(t, 1);
  s = realRecord(t, s, 'salt-na2co3-small');
  for (const step of t.stages[1].reference) s = realRecord(t, s, step);
  s.stages[1].judgment = t.stages[1].judgment.correct;
  assert.equal(E.evaluate(t, s).passed, false); assert.equal(E.evaluate(t, s).issues.some(i => i.code === 'missing-prerequisite'), true);
});
check('salt filtrate retains soluble excess; wrong residue has its own identity and facts', () => {
  const t = realTasks.find(t => t.id === 'salt-purification'); let s = realPrefix(t, 2);
  s = realRecord(t, s, 'salt-filter-mixture');
  s = realRecord(t, s, { actionId: 'salt-select-filter-output', choice: 'keep-residue' });
  assert.equal(s.stages[2].outputSample.defId, 'salt-residue'); assert.equal(s.stages[2].facts.sodiumChloride, false);
  s = realRecord(t, s, { actionId: 'salt-select-filter-output', choice: 'keep-filtrate' });
  assert.equal(s.stages[2].facts.hydroxideExcess, true); assert.equal(s.stages[2].facts.carbonateExcess, true);
  s.stages[2].judgment = t.stages[2].judgment.correct; assert.equal(E.evaluate(t, s).passed, false);
});
check('salt boiling dry cannot be repaired by subsequent stop and cooldown actions', () => {
  const t = realTasks.find(t => t.id === 'salt-purification'); let s = realPrefix(t, 4);
  for (const step of t.stages[4].reference) {
    s = realRecord(t, s, step);
    if (step.actionId === 'salt-many-solids') s = realRecord(t, s, 'salt-heat-dry-wrong');
  }
  s.stages[4].judgment = t.stages[4].judgment.correct;
  assert.equal(s.stages[4].facts.heat, false); assert.equal(s.stages[4].facts.heatedToDryness, true);
  assert.equal(E.evaluate(t, s).passed, false);
});
check('iodine requires acidification before oxidation at event time', () => {
  const t = realTasks.find(t => t.id === 'seaweed-iodine'); let s = realPrefix(t, 2);
  s = realRecord(t, s, 'iodine-oxidize');
  for (const step of t.stages[2].reference) s = realRecord(t, s, step);
  s.stages[2].judgment = t.stages[2].judgment.correct; assert.equal(E.evaluate(t, s).passed, false);
  assert.equal(E.evaluate(t, s).issues.some(i => i.code === 'missing-prerequisite'), true);
});
check('iodine wrong lower phase remains an error after selecting correct upper phase', () => {
  const t = realTasks.find(t => t.id === 'seaweed-iodine'); let s = realPrefix(t, 3);
  for (const step of t.stages[3].reference.slice(0, -1)) s = realRecord(t, s, step);
  s = realRecord(t, s, { actionId: 'iodine-select-phase', choice: 'keep-lower-water' });
  assert.equal(s.stages[3].outputSample.kind, 'aqueous-phase'); assert.equal(s.stages[3].facts.solvent, 'none');
  s = realRecord(t, s, { actionId: 'iodine-select-phase', choice: 'keep-upper-organic' });
  s.stages[3].judgment = t.stages[3].judgment.correct; assert.equal(E.evaluate(t, s).passed, false);
});
check('iodine organic extract is not final crystals and solvent heating remains disqualifying', () => {
  const t = realTasks.find(t => t.id === 'seaweed-iodine'); let s = realPrefix(t, 4);
  assert.equal(s.stages[3].outputSample.facts.iodineForm, 'dissolved-in-cyclohexane');
  assert.equal(E.evaluate(t, s, 4).passed, false);
  s = realRecord(t, s, 'iodine-transfer'); s = realRecord(t, s, 'iodine-heat-wrong');
  for (const step of t.stages[4].reference.slice(1)) s = realRecord(t, s, step);
  s.stages[4].judgment = t.stages[4].judgment.correct;
  assert.equal(s.stages[4].facts.unsafeHeating, true); assert.equal(E.evaluate(t, s).passed, false);
});
check('oversized action snapshots reject rather than silently truncating trailing invalid apparatus', () => {
  const raw = JSON.parse(E.export(task, firstStage()));
  raw.stages[0].events[0].snapshot.equipment = Array.from({ length: 101 }, (_, n) => ({ instanceId: 'over-' + n, defId: n === 100 ? 'distillation' : 'beaker' }));
  assert.throws(() => E.restore(task, raw), /snapshot is too large/);
  const relations = JSON.parse(E.export(task, firstStage()));
  relations.stages[0].events[0].snapshot.relations = Array.from({ length: 201 }, () => ({ from: 'i0-2', to: 'i0-0', kind: 'receive' }));
  assert.throws(() => E.restore(task, relations), /snapshot is too large/);
});
console.log(`\n${checks} staged-engine checks passed.`);
