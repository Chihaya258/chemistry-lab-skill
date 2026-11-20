#!/usr/bin/env node
/** Recompute evaluation; never execute submitted content. */
import { readFileSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import '../assets/site/data/cl2-devices.js';
import '../assets/site/data/cl2-phenomena.js';
import '../assets/site/rules.js';
import '../assets/site/data/experiments.js';
import '../assets/site/experiment-rules.js';
import '../assets/site/data/staged-tasks.js';
import '../assets/site/staged-engine.js';
import '../assets/site/direct-model.js';
import '../assets/site/data/batch-tasks.js';
import '../assets/site/batch-model.js';
export function evaluateBuild(build) {
  if (build?.schemaVersion === 3) {
    const r = globalThis.BATCH_MODEL.replay(build);
    return { source: 'bundled-comparison-rules-v3', mode: 'practice', storedEvaluationMatches: null, evaluation: { taskId: build.taskId, passed: r.stages.every(s => s.passed), stages: r.stages, evaluatedStages: r.stages.filter(s => s.available).length, totalStages: r.stages.length } };
  }
  if (build?.schemaVersion === 2) {
    const result = globalThis.DIRECT_LAB.replay(build);
    return { source: 'bundled-direct-rules-v2', mode: 'practice', storedEvaluationMatches: null, evaluation: { taskId: build.taskId, passed: result.stages.every(s => s.passed), stages: result.stages.map(s => ({ passed: s.passed, progress: s.progress, issues: s.problems, evaluation: s.evaluation })), evaluatedStages: result.stages.filter(s => s.available).length, totalStages: 5 } };
  }
  const task = globalThis.STAGED_TASKS.find(task => task.id === build?.taskId);
  if (task) {
    const engine = globalThis.STAGED_ENGINE;
    let state = engine.restore(task, build);
    const stages = [];
    for (let index = 0; index < task.stages.length; index++) {
      state.current = index;
      state = engine.replay(task, state);
      if (state.current !== index) break;
      const result = engine.evaluate(task, state, index);
      stages.push(result);
      if (!result.passed) break;
      state = engine.certify(task, state);
    }
    const passed = stages.length === task.stages.length && stages.every(stage => stage.passed);
    return { source: 'bundled-staged-rules-v1', mode: 'practice', storedEvaluationMatches: null, evaluation: { taskId: task.id, passed, stages, evaluatedStages: stages.length, totalStages: task.stages.length, firstIssue: stages.find(stage => !stage.passed)?.firstIssue || null } };
  }
  const evaluation = globalThis.LAB_RULES.evaluate(build);
  const previous = build && typeof build === 'object' ? build.evaluation : null;
  return { source: 'bundled-rules-v1', mode: build?.mode === 'demonstration' ? 'demonstration' : 'practice', storedEvaluationMatches: previous ? JSON.stringify(previous) === JSON.stringify(evaluation) : null, evaluation };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const path = process.argv[2];
    if (!path) throw new Error('Usage: node scripts/evaluate-build.mjs <build.json>');
    if (statSync(path).size > 1024 * 1024) throw new Error('方案超过1MiB，拒绝读取。');
    const build = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
    console.log(JSON.stringify(evaluateBuild(build), null, 2));
  } catch (e) { console.error(e.message); process.exitCode = 2; }
}
