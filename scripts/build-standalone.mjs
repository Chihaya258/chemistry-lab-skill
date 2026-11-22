import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const skillRoot = fileURLToPath(new URL('..', import.meta.url));
const root = join(skillRoot, 'assets', 'site');
const out = process.argv[2] || join(skillRoot, 'dev', 'standalone', '化学实验操作台.html');
const index = readFileSync(join(root, 'index.html'), 'utf8');
const files = [
  'data/tasks.js',
  'data/cl2-devices.js',
  'data/cl2-phenomena.js',
  'data/experiments.js',
  'experiment-rules.js',
  'svg.js',
  'snap.js',
  'rules.js',
  'demo.js',
  'effects.js',
  'data/staged-tasks.js',
  'staged-engine.js',
  'staged-art.js',
  'direct-model.js',
  'staged-ui.js',
  'data/batch-tasks.js',
  'batch-model.js',
  'comparison-art.js',
  'batch-ui.js',
  'app.js'
];
let html = index.replace(
  '<link rel="stylesheet" href="styles.css">',
  () => '<style>\n' + readFileSync(join(root, 'styles.css'), 'utf8') + '\n</style>'
);
html = html.replace('<link rel="stylesheet" href="staged.css">', () => '<style>\n' + readFileSync(join(root, 'staged.css'), 'utf8') + '\n</style>');
html = html.replace('<link rel="stylesheet" href="batch.css">', () => '<style>\n' + readFileSync(join(root, 'batch.css'), 'utf8') + '\n</style>');
for (const file of files) {
  const tag = '<script src="' + file + '"></script>';
  const source = '<script>\n' + readFileSync(join(root, file), 'utf8') + '\n</script>';
  if (!html.includes(tag)) throw new Error('missing script tag: ' + file);
  html = html.replace(tag, () => source);
}
html = html.replace('</body>', '<script>try{if(!document.querySelectorAll(".device-card").length)document.getElementById("btn-standard").click();}catch(e){}</script>\n</body>');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html, 'utf8');
console.log('wrote ' + out + ' (' + Buffer.byteLength(html) + ' bytes)');
