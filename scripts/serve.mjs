#!/usr/bin/env node
/**
 * Local static server for the offline workbench.
 * Why: controlled browsers block file:// subresources (styles.css and the .js files),
 * so opening assets/site/index.html directly renders an unstyled, empty page.
 * This serves only assets/site/** — nothing else in the skill directory is exposed.
 * No dependencies. Node 18+.
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const skillRoot = fileURLToPath(new URL('..', import.meta.url));
const siteRoot = join(skillRoot, 'assets', 'site');
const args = process.argv.slice(2);
const taskId = readFlag('--task');
const open = args.includes('--open');
const startPort = Number(readFlag('--port') || process.env.PORT || 4173);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function readFlag(name) {
  const inline = args.find(arg => arg.startsWith(name + '='));
  if (inline) return inline.slice(name.length + 1).replace(/^"|"$/g, '');
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : '';
}

function entryFor(id) {
  const base = '/assets/site/index.html';
  return id ? base + '?task=' + encodeURIComponent(id) : base;
}

function resolveFile(urlPath) {
  let rel;
  try {
    rel = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (rel === '/' || rel === '') rel = '/assets/site/index.html';
  if (rel === '/index.html') rel = '/assets/site/index.html';
  if (!rel.startsWith('/assets/site/')) return null;
  const abs = normalize(join(skillRoot, rel));
  if (!abs.startsWith(siteRoot + sep)) return null;
  if (!existsSync(abs) || !statSync(abs).isFile()) return null;
  return abs;
}

const server = createServer((request, response) => {
  const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    response.end();
    return;
  }
  const file = resolveFile(pathname);
  if (!file) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('未找到：' + pathname + '\n可用入口：' + entryFor(taskId) + '\n');
    return;
  }
  response.writeHead(200, {
    'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-store'
  });
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  createReadStream(file).pipe(response);
});

function listen(port, attemptsLeft) {
  server.once('error', error => {
    if (error.code === 'EADDRINUSE' && attemptsLeft > 0) {
      listen(port + 1, attemptsLeft - 1);
      return;
    }
    console.error('启动失败：' + error.message);
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () => {
    const url = 'http://127.0.0.1:' + port + entryFor(taskId);
    console.log('化学实验操作台已启动：' + url);
    console.log('只提供 assets/site 下的文件；按 Ctrl+C 结束。');
    if (open) {
      const command = process.platform === 'win32'
        ? ['cmd', ['/c', 'start', '', url]]
        : process.platform === 'darwin'
          ? ['open', [url]]
          : ['xdg-open', [url]];
      try {
        import('node:child_process').then(({ spawn }) => spawn(command[0], command[1], { detached: true, stdio: 'ignore' }).unref());
      } catch {
        /* 打不开浏览器时，用户可手动复制上面的地址。 */
      }
    }
  });
}

listen(Number.isFinite(startPort) && startPort > 0 ? startPort : 4173, 20);
