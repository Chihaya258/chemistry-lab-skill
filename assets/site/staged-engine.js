/* Qualitative staged laboratory engine. Classic script and Node side-effect import.
 * Facts are JSON values; only task-authored rules, replayed events and sample ancestry
 * produce facts. Stored facts/observations/judgments/certificates are never authority.
 */
(function (root) {
  'use strict';
  var VERSION = 1;
  var ledgers = new WeakMap();
  var references = new WeakSet();
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  function plain(o) { return o !== null && typeof o === 'object' && !Array.isArray(o); }
  function json(value) { return JSON.parse(JSON.stringify(value)); }
  function canonical(value) {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (Array.isArray(value)) return value.map(canonical);
    if (!plain(value)) throw new Error('Only finite JSON values are supported');
    var out = {};
    Object.keys(value).sort().forEach(function (key) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') throw new Error('Unsafe JSON key');
      out[key] = canonical(value[key]);
    });
    return out;
  }
  function stable(v) { return JSON.stringify(canonical(v)); }
  function facts(v) { return plain(v) ? canonical(v) : {}; }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function text(v) { return typeof v === 'string' ? v : ''; }
  function taskCheck(task) {
    if (!task || !text(task.id) || !Array.isArray(task.stages) || !task.stages.length) throw new Error('Invalid staged task');
    var ids = new Set();
    task.stages.forEach(function (stage) {
      if (!text(stage.id) || ids.has(stage.id)) throw new Error('Invalid or duplicate stage id');
      ids.add(stage.id);
      var actions = new Set();
      arr(stage.actions).forEach(function (a) {
        if (!text(a.id) || actions.has(a.id)) throw new Error('Invalid or duplicate action id');
        actions.add(a.id);
      });
    });
  }
  function layout(raw) {
    var seen = new Set();
    return arr(raw).slice(0, 100).map(function (e) {
      if (!plain(e) || !text(e.instanceId) || !text(e.defId) || seen.has(e.instanceId)) throw new Error('Invalid equipment instance');
      seen.add(e.instanceId);
      return { instanceId: e.instanceId, defId: e.defId, x: Number.isFinite(e.x) ? e.x : 0, y: Number.isFinite(e.y) ? e.y : 0, config: facts(e.config) };
    });
  }
  function relations(raw) {
    return arr(raw).slice(0, 200).map(function (r) {
      if (!plain(r) || !text(r.from) || !text(r.to) || !text(r.kind)) throw new Error('Invalid apparatus relation');
      return { from: r.from, to: r.to, kind: r.kind };
    });
  }
  function snapshot(raw) {
    if (!plain(raw) || !Array.isArray(raw.equipment) || !Array.isArray(raw.relations)) throw new Error('Missing action-time snapshot');
    if (raw.equipment.length > 100 || raw.relations.length > 200) throw new Error('Action-time snapshot is too large');
    return { equipment: layout(raw.equipment), relations: relations(raw.relations) };
  }
  function event(raw) {
    if (!plain(raw) || !text(raw.actionId)) throw new Error('Invalid action event');
    return { actionId: raw.actionId, choice: text(raw.choice), toolId: text(raw.toolId), targetId: text(raw.targetId), inputId: text(raw.inputId), snapshot: snapshot(raw.snapshot) };
  }
  function draft(raw) {
    raw = raw || {};
    if (!plain(raw)) throw new Error('Invalid stage draft');
    ['equipment', 'relations', 'events'].forEach(function (key) { if (raw[key] != null && !Array.isArray(raw[key])) throw new Error('Invalid stage ' + key); });
    if (arr(raw.equipment).length > 100 || arr(raw.relations).length > 200 || arr(raw.events).length > 1000) throw new Error('Stage draft is too large');
    return { equipment: layout(raw.equipment), relations: relations(raw.relations), events: arr(raw.events).map(event), output: text(raw.output), judgment: text(raw.judgment) };
  }
  function issue(group, code, message, eventIndex) {
    var i = { group: group, code: code, message: message };
    if (Number.isInteger(eventIndex)) i.eventIndex = eventIndex;
    return i;
  }
  function freeze(o) {
    if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.values(o).forEach(freeze); Object.freeze(o); }
    return o;
  }
  function chemicalShape(s) {
    // Coordinates deliberately do not invalidate chemistry or demo eligibility.
    var shape = function (x) { return { equipment: x.equipment.map(function (e) { return { instanceId: e.instanceId, defId: e.defId, config: e.config }; }).sort(function (a, b) { return a.instanceId.localeCompare(b.instanceId); }), relations: x.relations.slice().sort(function (a, b) { return stable(a).localeCompare(stable(b)); }) }; };
    return stable({ apparatus: shape(s), events: s.events.map(function (e) { return { actionId: e.actionId, choice: e.choice, toolId: e.toolId, targetId: e.targetId, inputId: e.inputId, snapshot: shape(e.snapshot) }; }), output: s.output, judgment: s.judgment });
  }
  function taskKey(task) { return stable(task); }
  function validLedger(task, state) {
    var saved = ledgers.get(state), result = [];
    if (!saved || saved.task !== taskKey(task)) return result;
    for (var i = 0; i < task.stages.length; i++) {
      if (!saved.certifications[i] || saved.fingerprints[i] !== chemicalShape(state.stages[i])) break;
      result[i] = saved.certifications[i];
    }
    return result;
  }
  function register(task, state, certifications) {
    state.certifications = certifications.map(function (c) { return c ? json(c) : null; });
    ledgers.set(state, { task: taskKey(task), certifications: json(state.certifications), fingerprints: state.stages.map(chemicalShape) });
    return state;
  }
  function matches(f, rule) {
    if (!rule) return true;
    var wanted = rule.facts || rule.equals || {};
    return Object.keys(wanted).every(function (key) { return own(f, key) && stable(f[key]) === stable(wanted[key]); }) && arr(rule.absent).every(function (key) { return !own(f, key); });
  }
  function update(f, rule) {
    arr(rule.unset).forEach(function (key) { delete f[key]; });
    Object.keys(rule.set || {}).forEach(function (key) { f[key] = canonical(rule.set[key]); });
  }
  function hasTool(snap, id) { return snap.equipment.some(function (e) { return e.defId === id; }); }
  function endpoint(snap, actual, expected) {
    // Rule endpoints are definition ids; never let an instance named "filter"
    // impersonate the filter definition while actually being another apparatus.
    return snap.equipment.some(function (e) { return e.instanceId === actual && e.defId === expected; });
  }
  function hasRelation(snap, required) {
    return snap.relations.some(function (r) { return r.kind === required.kind && endpoint(snap, r.from, required.from) && endpoint(snap, r.to, required.to); });
  }
  function apparatusProblems(snap, rule, n) {
    var errors = [];
    arr(rule.tools).forEach(function (id) { if (!hasTool(snap, id)) errors.push(issue('equipment', 'missing-tool', '缺少器材：' + id, n)); });
    arr(rule.relations).forEach(function (r) { if (!hasRelation(snap, r)) errors.push(issue('equipment', 'missing-relation', '缺少组合关系：' + r.from + ' → ' + r.to + '（' + r.kind + '）', n)); });
    return errors;
  }
  function structureProblems(snap, spec, n) {
    var errors = [], allowed = arr(spec.tools).concat(arr(spec.optionalTools));
    snap.equipment.forEach(function (e) {
      if (allowed.indexOf(e.defId) < 0) errors.push(issue('equipment', 'unsupported-tool', '本阶段暂不评价额外装置：' + e.defId + '；请移除后重新操作', n));
    });
    var known = arr(spec.relations).slice();
    arr(spec.actions).forEach(function (a) { known = known.concat(arr(a.relations), arr(a.preconditions && a.preconditions.relations)); });
    snap.relations.forEach(function (r) {
      var from = snap.equipment.find(function (e) { return e.instanceId === r.from; });
      var to = snap.equipment.find(function (e) { return e.instanceId === r.to; });
      if (!from || !to || r.from === r.to) errors.push(issue('equipment', 'invalid-relation', '组合关系端点不存在或指向同一器材', n));
      else if (!known.some(function (k) { return k.from === from.defId && k.to === to.defId && k.kind === r.kind; })) errors.push(issue('equipment', 'unsupported-relation', '本阶段暂不评价此组合关系：' + from.defId + ' → ' + to.defId + '（' + r.kind + '）', n));
    });
    return errors;
  }
  function fingerprint(value) {
    var source = stable(value), a = 2166136261, b = 2246822519;
    for (var n = 0; n < source.length; n++) { a = Math.imul(a ^ source.charCodeAt(n), 16777619); b = Math.imul(b ^ source.charCodeAt(n), 3266489917); }
    return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36);
  }
  function sample(task, index, id, label, kind, f, parent, eventIndex) {
    return { id: task.id + '/' + task.stages[index].id + '/' + (eventIndex == null ? 'input' : 'e' + eventIndex) + '/' + id, defId: id, label: label || id, kind: kind || 'sample', sourceStage: task.stages[index].id, sourceId: parent ? parent.id : null, parentId: parent ? parent.id : null, facts: facts(f) };
  }
  function initialSample(task) {
    var raw = task.initialSample || task.input || { id: 'initial', label: '初始样品' };
    return { id: task.id + '/initial/' + (raw.id || 'sample'), defId: raw.id || 'initial', label: raw.label || '初始样品', kind: raw.kind || 'sample', sourceStage: null, sourceId: null, parentId: null, facts: facts(raw.facts) };
  }
  function replayStage(task, state, index, input) {
    var spec = task.stages[index], s = state.stages[index], f = facts(input ? input.facts : {});
    Object.assign(f, facts(spec.initialFacts));
    var done = new Set(), pool = {}, selected = null, errors = [], observations = [], results = [];
    if (!input) errors.push(issue('sample', 'missing-input', '上一阶段尚未生成可交接的样品'));
    s.events.forEach(function (e, n) {
      var a = arr(spec.actions).find(function (a) { return a.id === e.actionId; });
      var fail = structureProblems(e.snapshot, spec, n), before = facts(f), chosen = null;
      if (!a) fail.push(issue('operations', 'unknown-action', '未知操作：' + e.actionId, n));
      if (a) {
        fail = fail.concat(apparatusProblems(e.snapshot, { tools: [a.tool].filter(Boolean).concat(arr(a.preconditions && a.preconditions.tools)), relations: arr(a.preconditions && a.preconditions.relations).concat(arr(a.relations)) }, n));
        var tool = e.snapshot.equipment.find(function (x) { return x.instanceId === e.toolId; });
        if (a.tool && (!tool || tool.defId !== a.tool)) fail.push(issue('equipment', 'wrong-tool', '操作器材不匹配：' + a.tool, n));
        if (e.targetId && !e.snapshot.equipment.some(function (x) { return x.instanceId === e.targetId; })) fail.push(issue('equipment', 'missing-target', '操作当时没有此目标容器', n));
        if (a.target && (!e.targetId || !endpoint(e.snapshot, e.targetId, a.target))) fail.push(issue('equipment', 'wrong-target', '承接目标不匹配：' + a.target, n));
        if (!input || e.inputId !== input.id) fail.push(issue('sample', 'wrong-input', '操作样品身份或来源不匹配', n));
        arr(a.requires).forEach(function (id) { if (!done.has(id)) fail.push(issue('operations', 'missing-prerequisite', '此操作前需要完成：' + id, n)); });
        if (!matches(f, a.preconditions)) fail.push(issue('operations', 'fact-precondition', '样品状态尚不满足“' + (a.label || a.id) + '”的条件', n));
        if (arr(a.choices).length) {
          chosen = a.choices.find(function (c) { return (typeof c === 'string' ? c : c.id) === e.choice; });
          if (!chosen) fail.push(issue('sample', 'missing-choice', '请选择要保留的样品', n));
          if (chosen && chosen.sample && !pool[chosen.sample]) fail.push(issue('sample', 'unavailable-sample', '此时尚未得到所选样品：' + chosen.sample, n));
        }
      }
      var wrongRetained = !fail.length && chosen && chosen.sample && spec.output && spec.output.sample && chosen.sample !== spec.output.sample;
      if (!fail.length) {
        update(f, a);
        var lines = [];
        arr(a.checks).forEach(function (check) {
          if (matches(f, check.when)) { update(f, check); if (check.observation) lines.push(text(check.observation)); }
        });
        if (!lines.length && a.observation) lines.push(text(a.observation));
        arr(a.samples).forEach(function (p) {
          var pf = p.inherit === false ? {} : facts(f);
          Object.assign(pf, facts(p.facts)); update(pf, p);
          pool[p.id] = sample(task, index, p.id, p.label, p.kind, pf, input, n);
        });
        if (chosen && typeof chosen === 'object') {
          if (chosen.sample) { selected = json(pool[chosen.sample]); f = facts(selected.facts); }
          update(f, chosen);
          if (selected) selected.facts = facts(f);
        }
        // An explicit output string is still checked against the selected sample at evaluation.
        if (a.selectSample && pool[a.selectSample]) { selected = json(pool[a.selectSample]); f = facts(selected.facts); }
        done.add(a.id);
        lines.forEach(function (line) { observations.push({ eventIndex: n, actionId: a.id, text: line }); });
      }
      if (wrongRetained) fail.push(issue('sample', 'wrong-retained-sample', '本次保留了不符合目标的滤渣或相；请撤销此步后重新选择', n));
      errors = errors.concat(fail);
      results.push({ actionId: e.actionId, eventIndex: n, valid: !fail.length, issues: fail, before: before, facts: facts(f), observations: observations.filter(function (o) { return o.eventIndex === n; }) });
    });
    var out = spec.output || {};
    if (!selected && !out.sample && out.id) selected = sample(task, index, out.id, out.label, out.kind, f, input, null);
    if (selected) { selected.facts = facts(f); selected.id += '/' + fingerprint({ parent: input && input.id, facts: f, events: s.events.map(function (e) { return { actionId: e.actionId, choice: e.choice, toolId: e.toolId, targetId: e.targetId, inputId: e.inputId }; }) }); }
    s.facts = facts(f); s.input = input ? json(input) : null; s.samples = Object.values(pool); s.observations = observations; s.eventResults = results;
    s.outputSample = selected; s.errors = errors; s.completedActions = Array.from(done);
    return selected;
  }
  function normalize(task, raw) {
    taskCheck(task);
    if (!plain(raw) || raw.taskId !== task.id || !Array.isArray(raw.stages) || raw.stages.length !== task.stages.length) throw new Error('Draft task or stage count mismatch');
    if (raw.schemaVersion != null && raw.schemaVersion !== VERSION) throw new Error('Unsupported staged schema version');
    return { schemaVersion: VERSION, taskId: task.id, current: Math.max(0, Math.min(task.stages.length - 1, Number.isInteger(raw.current) ? raw.current : 0)), readonly: false, stages: raw.stages.map(draft), certifications: [] };
  }
  function run(task, raw, certs) {
    var state = normalize(task, raw), input = initialSample(task);
    task.stages.forEach(function (_, index) { input = replayStage(task, state, index, input); });
    var max = 0;
    while (max < task.stages.length - 1 && certs[max]) max++;
    state.current = Math.min(state.current, max);
    register(task, state, certs);
    return state;
  }
  function initial(task) {
    taskCheck(task);
    return run(task, { taskId: task.id, current: 0, stages: task.stages.map(function () { return {}; }) }, []);
  }
  function mutable(state) { if (state.readonly) throw new Error('Reference state is read-only'); }
  function replay(task, state) {
    if (references.has(state)) return state;
    return run(task, state, validLedger(task, state));
  }
  function invalidate(task, state, index) {
    mutable(state);
    index = index == null ? state.current : index;
    if (!Number.isInteger(index) || index < 0 || index >= task.stages.length) throw new Error('Invalid stage index');
    return run(task, state, validLedger(task, state).slice(0, index));
  }
  function record(task, state, actionId, params) {
    mutable(state); params = params || {};
    var fresh = replay(task, state), index = fresh.current, s = fresh.stages[index], spec = task.stages[index];
    var a = arr(spec.actions).find(function (a) { return a.id === actionId; });
    if (!a) throw new Error('Unknown action: ' + actionId);
    var tool = s.equipment.find(function (x) { return x.defId === a.tool; });
    s.events.push(event({ actionId: actionId, choice: params.choice, toolId: params.toolId || (tool && tool.instanceId), targetId: params.targetId, inputId: own(params, 'inputId') ? params.inputId : (s.input && s.input.id), snapshot: { equipment: s.equipment, relations: s.relations } }));
    if (params.output) s.output = text(params.output);
    // A choice is the explicit handoff; output uses task's declared output id.
    if (arr(a.choices).some(function (c) { return c.id === params.choice; })) s.output = text(spec.output && spec.output.id);
    return run(task, fresh, validLedger(task, fresh).slice(0, index));
  }
  function evaluate(task, state, index) {
    var fresh = replay(task, state);
    index = index == null ? fresh.current : index;
    if (!Number.isInteger(index) || index < 0 || index >= task.stages.length) throw new Error('Invalid stage index');
    var s = fresh.stages[index], spec = task.stages[index], out = spec.output || {}, errors = s.errors.slice();
    errors = errors.concat(structureProblems(s, spec), apparatusProblems(s, spec));
    if (index && !fresh.certifications[index - 1]) errors.push(issue('sample', 'upstream-uncertified', '需要重新评价并通过上一阶段'));
    var expected = arr(spec.requiredActions).length ? spec.requiredActions : arr(spec.sequence);
    expected.forEach(function (id) { if (s.completedActions.indexOf(id) < 0) errors.push(issue('operations', 'incomplete-action', '尚未有效完成：' + id)); });
    // sequence is a reference route, not a blanket ordering constraint: requires and facts
    // define the meaningful partial order and allow independent valid actions to commute.
    if (spec.supported === false || spec.pending === true || spec.blockedReason) errors.push(issue('operations', 'unsupported-route', spec.blockedReason || '本版暂不评价：本阶段路线依据待核实'));
    var correct = spec.judgment && spec.judgment.correct || spec.correct;
    if (correct && s.judgment !== correct) errors.push(issue('sample', 'incorrect-judgment', s.judgment ? '终点判断不符合已产生的检验现象' : '请根据现象作出终点判断'));
    if (!out.id || s.output !== out.id) errors.push(issue('sample', 'output-not-selected', '请明确选择并交接本阶段产物'));
    if (!s.outputSample || (out.sample && s.outputSample.defId !== out.sample)) errors.push(issue('sample', 'wrong-output', '保留的滤液、滤渣或相不符合阶段目标'));
    if (!matches(s.facts, out)) errors.push(issue('sample', 'endpoint-not-met', '样品未达到本阶段终点'));
    var groups = [ ['equipment', '器材/装置'], ['operations', '操作与顺序'], ['sample', '样品与终点'] ].map(function (g) {
      var list = errors.filter(function (e) { return e.group === g[0]; });
      return { id: g[0], label: g[1], passed: !list.length, issues: list };
    });
    return { stageId: spec.id, index: index, passed: groups.every(function (g) { return g.passed; }), groups: groups, issues: errors, firstIssue: errors[0] || null, facts: json(s.facts), observations: json(s.observations), outputSample: s.outputSample ? json(s.outputSample) : null };
  }
  function certify(task, state) {
    mutable(state);
    var fresh = replay(task, state), index = fresh.current, judgment = evaluate(task, fresh, index);
    fresh.stages[index].evaluation = judgment;
    var certs = validLedger(task, fresh).slice(0, index);
    if (judgment.passed) certs[index] = { stageId: task.stages[index].id, passed: true };
    return register(task, fresh, certs);
  }
  function undo(task, state, index, eventIndex) {
    mutable(state); index = index == null ? state.current : index;
    var fresh = invalidate(task, state, index), s = fresh.stages[index];
    eventIndex = eventIndex == null ? Math.max(0, s.events.length - 1) : eventIndex;
    if (!Number.isInteger(eventIndex) || eventIndex < 0 || eventIndex > s.events.length) throw new Error('Invalid undo event index');
    s.events = s.events.slice(0, eventIndex); s.output = ''; s.judgment = ''; fresh.current = index;
    return run(task, fresh, validLedger(task, fresh).slice(0, index));
  }
  function restore(task, raw) {
    if (typeof raw === 'string') { if (raw.length > 2000000) throw new Error('Draft is too large'); raw = JSON.parse(raw); }
    // A full JSON round trip and allowlist normalization discard prototypes and every
    // imported derived field. Imported snapshots remain claims, never certificates.
    var clean = canonical(raw); clean.current = 0;
    return run(task, clean, []);
  }
  function exportState(task, state) {
    var fresh = replay(task, state);
    return JSON.stringify({ schemaVersion: VERSION, taskId: task.id, current: fresh.current, stages: fresh.stages.map(function (s) { return { equipment: s.equipment, relations: s.relations, events: s.events, output: s.output, judgment: s.judgment }; }) }, null, 2);
  }
  function reference(task) {
    var state = initial(task);
    task.stages.forEach(function (spec, index) {
      state.current = index;
      var s = state.stages[index];
      s.equipment = arr(spec.tools).map(function (id, n) { return { instanceId: 'ref-' + index + '-' + n, defId: id, x: 34 + n * 260, y: 55, config: {} }; });
      s.relations = arr(spec.relations).map(function (r) {
        var from = s.equipment.find(function (e) { return e.defId === r.from; }), to = s.equipment.find(function (e) { return e.defId === r.to; });
        return { from: from ? from.instanceId : r.from, to: to ? to.instanceId : r.to, kind: r.kind };
      });
      var route = Array.isArray(spec.reference) ? spec.reference : arr(spec.sequence);
      route.forEach(function (step) {
        var id = typeof step === 'string' ? step : (step.actionId || step.action);
        var a = arr(spec.actions).find(function (x) { return x.id === id; });
        var c = arr(a && a.choices).find(function (c) { return c.sample === (spec.output || {}).sample; });
        var p = typeof step === 'string' ? { choice: c && c.id } : Object.assign({}, step);
        if (a && a.target) { var target = state.stages[index].equipment.find(function (e) { return e.defId === a.target; }); p.targetId = target && target.instanceId; }
        state = record(task, state, id, p);
      });
      state.stages[index].output = text(spec.output && spec.output.id);
      state.stages[index].judgment = text(spec.judgment && spec.judgment.correct || spec.correct);
      state = certify(task, state);
    });
    state.readonly = true;
    references.add(state);
    return freeze(state);
  }
  var api = Object.freeze({ schemaVersion: VERSION, initial: initial, record: record, replay: replay, evaluate: evaluate, certify: certify, invalidate: invalidate, undo: undo, reference: reference, restore: restore, export: exportState });
  root.STAGED_ENGINE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
