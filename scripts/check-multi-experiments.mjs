#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// This is an intentionally data-driven smoke test. It must not import the app shell.
const sandboxGlobal = {};
const context = vm.createContext({ console, globalThis: sandboxGlobal });
for (const file of [
  'assets/site/data/cl2-devices.js',
  'assets/site/data/cl2-phenomena.js',
  'assets/site/data/experiments.js',
  'assets/site/rules.js',
  'assets/site/experiment-rules.js',
  'assets/site/svg.js',
  'assets/site/effects.js',
  'assets/site/demo.js'
]) vm.runInContext(readFileSync(file, 'utf8'), context, { filename: file });

const root = sandboxGlobal;
const packs = root.LAB_EXPERIMENTS;
const rules = root.LAB_RULES;
const svg = root.GAS_SVG;
const fx = root.GAS_EFFECTS;
const demo = root.GAS_DEMO;
let checked = 0;
let failed = 0;
function check(name, condition, detail = '') {
  checked++;
  if (!condition) {
    failed++;
    console.error(`FAIL ${name}${detail ? ` ${String(detail).slice(0, 700)}` : ''}`);
  }
}
function safeEvaluate(input) {
  try {
    return { result: rules.evaluate(input) };
  } catch (error) {
    return { error };
  }
}
function hasCode(result, code) {
  return Boolean(result && [...(result.errors || []), ...(result.fatalErrors || [])].some(e => e.code === code));
}
function defOf(pack, defId) {
  return pack.devicesData.devices.find(d => d.defId === defId);
}
function chain(ids) {
  return ids.slice(1).map((id, i) => ({ from: `${ids[i]}.out`, to: `${id}.in` }));
}
function build(pack, ids = pack.standard) {
  return {
    schemaVersion: 1,
    taskId: pack.taskId,
    devices: ids.map((defId, i) => {
      const d = defOf(pack, defId);
      return { instanceId: `d${i + 1}`, defId, category: d && d.category, config: {} };
    }),
    connections: chain(ids.map((_, i) => `d${i + 1}`))
  };
}
function permutations(values) {
  if (values.length < 2) return [values.slice()];
  return values.flatMap((value, index) => permutations(values.filter((_, i) => i !== index)).map(rest => [value, ...rest]));
}
function replaceAt(pack, defId) {
  const candidate = defOf(pack, defId);
  const index = pack.standard.findIndex(id => defOf(pack, id).category === candidate.category);
  if (index < 0) return null;
  const b = build(pack);
  b.devices[index].defId = defId;
  b.devices[index].category = candidate.category;
  return b;
}

check('catalog has five experiments', Array.isArray(packs) && packs.length === 5, String(packs && packs.length));
check('rules API exists', rules && typeof rules.evaluate === 'function');
check('SVG API exists', svg && typeof svg.draw === 'function');
check('FX API exists', fx && typeof fx.profile === 'function' && typeof fx.sample === 'function');
check('demo API exists', demo && typeof demo.buildPlan === 'function');

// Every reference build must receive all five full-score dimensions.
for (const pack of packs || []) {
  const b = build(pack);
  const checkedBuild = safeEvaluate(b);
  const result = checkedBuild.result;
  check(`${pack.id} standard does not throw`, !checkedBuild.error, checkedBuild.error?.stack || '');
  check(`${pack.id} standard passes`, result?.passed === true, JSON.stringify(result));
  check(`${pack.id} standard is 100`, result?.totalScore === 100);
  check(`${pack.id} has five dimensions`, result?.dimensions?.length === 5);
  check(`${pack.id} dimensions are full`, result?.dimensions?.every(d => d.passed && d.score === d.weight) && result?.dimensions?.reduce((n, d) => n + d.weight, 0) === 100);
  check(`${pack.id} standard has no issues`, result && !result.errors.length && !result.fatalErrors.length);

  // Only the reference gas/liquid chain order may pass.
  const accepted = [];
  for (const ids of permutations(pack.standard)) {
    const candidate = safeEvaluate(build(pack, ids));
    if (candidate.result?.passed) accepted.push(ids.join('>'));
  }
  const reference = pack.standard.join('>');
  check(`${pack.id} only reference chain passes`, accepted.length === 1 && accepted[0] === reference, JSON.stringify(accepted));

  // The demo must map every ordered standard instance exactly once.
  const byId = Object.fromEntries(pack.standard.map((defId, i) => {
    const d = defOf(pack, defId);
    return [`d${i + 1}`, { instanceId: `d${i + 1}`, defId, category: d.category, def: d }];
  }));
  const plan = demo.buildPlan(result?.order, byId, pack.phenomena.steps);
  check(`${pack.id} demo plan covers standard`, plan.length === pack.standard.length && plan.map(p => p.instanceId).join('>') === b.devices.map(d => d.instanceId).join('>'), JSON.stringify(plan.map(p => p.instanceId)));
  check(`${pack.id} demo plan has no duplicate instances`, new Set(plan.map(p => p.instanceId)).size === plan.length);
}

// Every candidate marked wrong/fatal must be rejected when substituted into its role.
for (const pack of packs || []) {
  for (const candidate of pack.devicesData.devices.filter(d => d.verdict && d.verdict !== 'correct')) {
    const b = replaceAt(pack, candidate.defId);
    if (!b) {
      check(`${pack.id} candidate ${candidate.defId} has reference role`, false);
      continue;
    }
    const checkedCandidate = safeEvaluate(b);
    const result = checkedCandidate.result;
    check(`${pack.id} wrong candidate ${candidate.defId} does not throw`, !checkedCandidate.error, checkedCandidate.error?.stack || '');
    check(`${pack.id} wrong candidate ${candidate.defId} rejected`, result && !result.passed, JSON.stringify(result));
    if (candidate.verdict === 'fatal' && candidate.code) check(`${pack.id} fatal code ${candidate.defId}`, hasCode(result, candidate.code), JSON.stringify(result));
  }
}

// Configuration errors: unknown keys, unknown values, nulls, arrays, and strings must reject safely.
for (const pack of packs || []) {
  for (const standardId of pack.standard) {
    const d = defOf(pack, standardId);
    if (!d.config) continue;
    const index = pack.standard.indexOf(standardId);
    const key = d.config.key;
    const cases = [
      ['unknown key', { unknown: true }],
      ['unknown value', { [key]: '__unknown__' }],
      ['null value', { [key]: null }],
      ['array config', []],
      ['string config', 'bad-config']
    ];
    for (const [label, config] of cases) {
      const b = build(pack);
      b.devices[index].config = config;
      const checkedConfig = safeEvaluate(b);
      const result = checkedConfig.result;
      check(`${pack.id} ${standardId} ${label} no throw`, !checkedConfig.error, checkedConfig.error?.stack || '');
      check(`${pack.id} ${standardId} ${label} rejected`, result && !result.passed && hasCode(result, 'E-DEVICE-CONFIG'), JSON.stringify(result));
    }
    for (const option of d.config.options || []) {
      const b = build(pack);
      b.devices[index].config = { [key]: option.value };
      const checkedOption = safeEvaluate(b);
      const result = checkedOption.result;
      const issue = d.config.issues && d.config.issues[option.value];
      if (issue) check(`${pack.id} ${standardId} bad option ${option.value} rejected`, result && !result.passed && hasCode(result, issue.code), JSON.stringify(result));
      else check(`${pack.id} ${standardId} good option ${option.value} accepted`, result?.passed === true, JSON.stringify(result));
    }
  }
}

// Structural invalidity and cross-experiment definitions must never be accepted or throw.
for (const pack of packs || []) {
  const cases = [
    ['undefined input', undefined], ['null input', null], ['array input', []],
    ['number input', 1], ['string input', 'bad'], ['empty object', {}],
    ['empty build', { schemaVersion: 1, taskId: pack.taskId, devices: [], connections: [] }],
    ['null arrays', { schemaVersion: 1, taskId: pack.taskId, devices: null, connections: null }]
  ];
  for (const [label, input] of cases) {
    const checkedInput = safeEvaluate(input);
    check(`${pack.id} ${label} no throw`, !checkedInput.error, checkedInput.error?.stack || '');
    check(`${pack.id} ${label} rejected`, checkedInput.result && !checkedInput.result.passed, JSON.stringify(checkedInput.result));
  }
  const structural = [
    ['broken path', b => { b.connections.pop(); }, 'E-PORT-DISCONNECTED'],
    ['invalid null edge', b => { b.connections.push(null); }, 'E-PORT-INVALID'],
    ['unknown target', b => { b.connections.push({ from: 'd1.out', to: 'ghost.in' }); }, 'E-PORT-UNKNOWN'],
    ['unknown source', b => { b.connections.push({ from: 'ghost.out', to: 'd2.in' }); }, 'E-PORT-UNKNOWN'],
    ['source self loop', b => { b.connections.push({ from: 'd1.out', to: 'd1.in' }); }, 'E-PORT-INVALID'],
    ['duplicate edge', b => { b.connections.push({ ...b.connections[0] }); }, 'E-PORT-DUPLICATE'],
    ['duplicate instance id', b => { b.devices.push({ ...b.devices[0] }); }, 'E-DEVICE-DUPLICATE']
  ];
  if (pack.standard.length > 2) structural.push(
    ['branch', b => { b.connections.push({ from: 'd1.out', to: 'd3.in' }); }, 'E-PORT-BRANCH'],
    ['cycle', b => { b.connections.push({ from: 'd3.out', to: 'd2.in' }); }, 'E-PORT-LOOP']
  );
  for (const [label, mutate, code] of structural) {
    const b = build(pack);
    mutate(b);
    const checkedStructural = safeEvaluate(b);
    check(`${pack.id} ${label} no throw`, !checkedStructural.error, checkedStructural.error?.stack || '');
    check(`${pack.id} ${label} rejected`, checkedStructural.result && !checkedStructural.result.passed && hasCode(checkedStructural.result, code), JSON.stringify(checkedStructural.result));
  }
  const foreignPack = packs.find(other => other.id !== pack.id);
  const foreignDef = foreignPack && foreignPack.standard[0];
  if (foreignDef) {
    const b = build(pack);
    b.devices[0].defId = foreignDef;
    const checkedCross = safeEvaluate(b);
    check(`${pack.id} cross-experiment defId no throw`, !checkedCross.error, checkedCross.error?.stack || '');
    check(`${pack.id} cross-experiment defId rejected`, checkedCross.result && !checkedCross.result.passed && hasCode(checkedCross.result, 'E-DEVICE-UNKNOWN'), JSON.stringify(checkedCross.result));
  }
}

// Duplicate purification and wash-after-dry are explicit regression cases.
for (const pack of packs || []) {
  const purify = pack.standard.filter(id => defOf(pack, id).category === 'purify');
  if (purify.length) {
    const b = build(pack);
    const duplicateId = 'dup-purify';
    const sourceIndex = pack.standard.indexOf(purify[0]);
    b.devices.splice(sourceIndex + 1, 0, { instanceId: duplicateId, defId: purify[0], category: 'purify', config: {} });
    b.connections = chain(b.devices.map(d => d.instanceId));
    const checkedDuplicate = safeEvaluate(b);
    check(`${pack.id} duplicate purification rejected`, checkedDuplicate.result && !checkedDuplicate.result.passed && hasCode(checkedDuplicate.result, 'E-DEVICE-COUNT'), JSON.stringify(checkedDuplicate.result));
  }
  if (purify.length > 1) {
    const reversed = pack.standard.slice();
    const first = reversed.findIndex(id => defOf(pack, id).role === 'wash');
    const dry = reversed.findIndex(id => defOf(pack, id).role === 'dry');
    if (first >= 0 && dry >= 0 && first < dry) {
      [reversed[first], reversed[dry]] = [reversed[dry], reversed[first]];
      const checkedOrder = safeEvaluate(build(pack, reversed));
      check(`${pack.id} wash-after-dry rejected`, checkedOrder.result && !checkedOrder.result.passed && hasCode(checkedOrder.result, 'E-DRY-FIRST'), JSON.stringify(checkedOrder.result));
    }
  }
}

// Every candidate apparatus has non-empty SVG, and each configuration option changes its art.
const allDefs = packs.flatMap(pack => pack.devicesData.devices);
const uniqueDefs = new Map(allDefs.map(d => [d.defId, d]));
for (const d of uniqueDefs.values()) {
  const draw = config => {
    try { return svg.draw(d, config); } catch (error) { return `THREW:${error.stack}`; }
  };
  const baseline = draw({});
  check(`SVG ${d.defId} has content`, baseline.startsWith('<svg ') && baseline.endsWith('</svg>') && (baseline.includes('<path ') || baseline.includes('<rect ')), baseline);
  if (d.config) {
    const outputs = (d.config.options || []).map(option => draw({ [d.config.key]: option.value }));
    check(`SVG ${d.defId} config variants have content`, outputs.every(output => /^<svg\b[^>]*>[\s\S]*<\/svg>$/.test(output)), outputs.join('|'));
  }
  // Rejected legacy candidates never enter playback; all playable/explicit FX assets must resolve.
  if (d.verdict === 'correct' || d.fx) {
    const profile = fx.profile(d.defId, d);
    check(`FX profile ${d.defId}`, profile && profile.top < profile.bottom, JSON.stringify(profile));
  }
}

// FX behavior regressions shared by the legacy chlorine art and new experiments.
for (const id of ['g-heat-flask', 'g-heat-tube', 'p-nacl', 'p-h2so4', 'p-cacl2', 'c-up-air', 't-naoh-funnel']) {
  const profile = fx.profile(id, defOf(packs[0], id));
  check(`FX geometry ${id}`, profile && profile.top < profile.bottom, JSON.stringify(profile));
  check(`FX starts colorless ${id}`, fx.sample(id, 0, defOf(packs[0], id))?.fill === 0, JSON.stringify(fx.sample(id, 0, defOf(packs[0], id))));
}
const samples = [0, .1, .25, .4, .6, .8, 1].map(progress => fx.sample('c-up-air', progress));
check('FX collect front rises', samples.every((s, i) => !i || s.frontY <= samples[i - 1].frontY), JSON.stringify(samples));
check('FX inlet precedes fill', samples[1].inlet > 0 && samples[1].fill === 0, JSON.stringify(samples[1]));
check('FX air exits before target gas', fx.sample('c-up-air', .6).air > 0 && fx.sample('c-up-air', .6).outlet === 0);
check('FX target gas exits when full', fx.sample('c-up-air', 1).outlet === 1);
check('FX tail has no outlet', [0, .3, .6, 1].every(progress => fx.sample('t-naoh-funnel', progress).outlet === 0));
check('FX solid dryer has no bubbles', !fx.sample('p-cacl2', .7).bubbles);
check('FX wash endpoint', fx.profile('p-nacl').bubbleX === 109 && fx.profile('p-nacl').depth === 184);

console.log(`${checked - failed}/${checked} multi-experiment smoke checks passed${failed ? `, ${failed} failed` : ', all passed'}`);
process.exitCode = failed ? 1 : 0;
