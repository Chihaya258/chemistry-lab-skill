#!/usr/bin/env node
/** Recompute evaluation; never execute submitted content. */
import { readFileSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import '../assets/site/data/cl2-devices.js';
import '../assets/site/rules.js';
export function evaluateBuild(build) {
  const evaluation = globalThis.CL2_RULES.evaluate(build);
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
