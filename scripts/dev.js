import { spawn } from 'node:child_process';
import { createReadStream, watch } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadProjectEnv } from './lib/env.js';
import { ensureNovelTranslation } from './lib/novel.js';

const rootDir = fileURLToPath(new URL('../', import.meta.url));
const distDir = path.join(rootDir, 'dist');
const port = Number(process.env.PORT) || 4173;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
  '.xml': 'application/xml',
};

// docs/ is what gets published, so the dev server leaves it alone.
const build = () =>
  new Promise((resolve) => {
    spawn(process.execPath, [path.join(rootDir, 'scripts', 'build.js')], {
      cwd: rootDir,
      stdio: 'inherit',
      env: { ...process.env, SKIP_DOCS_SYNC: 'true' },
    }).on('close', resolve);
  });

async function serve(request, response) {
  try {
    const url = new URL(request.url, 'http://localhost');
    let file = path.join(distDir, decodeURIComponent(url.pathname));
    if (file !== distDir && !file.startsWith(distDir + path.sep)) throw new Error('outside dist');
    if ((await stat(file)).isDirectory()) {
      if (!url.pathname.endsWith('/')) {
        response.writeHead(301, { Location: `${url.pathname}/` }).end();
        return;
      }
      file = path.join(file, 'index.html');
    }
    await stat(file);
    response.writeHead(200, {
      'Content-Type': types[path.extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end('Not found');
  }
}

await loadProjectEnv({ rootDir });
if (process.argv.includes('--retranslate')) {
  await ensureNovelTranslation({ rootDir, force: true });
}
await build();

let timer;
let queue = Promise.resolve();
const rebuild = () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    queue = queue.then(build);
  }, 400);
};
for (const folder of ['files', 'romanzo', 'dispensa', 'data', 'Assets', 'blog', 'talks', 'scripts']) {
  watch(path.join(rootDir, folder), { recursive: true }, rebuild).on('error', () => {});
}
watch(path.join(rootDir, 'index.html'), rebuild);

http.createServer(serve).listen(port, '127.0.0.1', () => {
  console.log(`\nSito: http://localhost:${port}/`);
  console.log(`Romanzo: http://localhost:${port}/romanzo/`);
  console.log(`Dispensa: http://localhost:${port}/dispensa/\n`);
});
