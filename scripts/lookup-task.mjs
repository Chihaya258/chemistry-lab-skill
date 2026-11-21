#!/usr/bin/env node
/** Read-only catalog lookup. No network or dependencies. */
import '../assets/site/data/tasks.js';
import '../assets/site/data/cl2-devices.js';
import '../assets/site/data/cl2-phenomena.js';
import '../assets/site/data/experiments.js';
import { pathToFileURL } from 'node:url';
export function lookupTask(request) {
  const text = String(request ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  const tasks = globalThis.GAS_TASKS.tasks;
  const matches = tasks.filter(task => task.id === text || task.keywords.some(keyword => {
    const k = keyword.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    if (/^[a-z0-9]+$/.test(k)) return new RegExp('(^|[^a-z0-9])' + k + '($|[^a-z0-9])').test(text);
    return text.includes(k);
  }));
  return {
    schemaVersion: 1,
    status: matches.length ? 'matched' : 'not-found',
    request: String(request ?? ''),
    // 入口必须由本地静态服务提供：受控浏览器会在 file:// 下拦截 styles.css 与各 .js 子资源，
    // 直接双击 index.html 只会得到没有样式、选择框为空的页面。
    serve: 'node scripts/serve.mjs',
    matches: matches.map(t => ({
      id: t.id,
      title: t.title,
      verified: t.verified,
      task: t.id,
      entry: '/assets/site/index.html?task=' + encodeURIComponent(t.id),
      serve: 'node scripts/serve.mjs --task=' + t.id
    })),
    available: tasks.map(t => ({ id: t.id, title: t.title }))
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) { console.error('Usage: node scripts/lookup-task.mjs "实验名称"'); process.exitCode = 2; }
  else console.log(JSON.stringify(lookupTask(process.argv.slice(2).join(' ')), null, 2));
}
