import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve, sep } from 'node:path';
import { reader, reference, reviewer } from './pages.mjs';
import { plateType, servePlate } from './specimens.mjs';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const contentTypes = {
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function send(res, code, type, body, caching = 'no-cache') {
  res.writeHead(code, { 'content-type': type, 'cache-control': caching });
  res.end(body);
}

function text(res, code, body) {
  send(res, code, 'text/plain; charset=utf-8', body);
}

function document(res, content, policy) {
  send(res, 200, 'text/html; charset=utf-8', content, policy);
}

function assetPath(pathname) {
  if (pathname !== '/manifest.json' && !/^\/(app|browser|edition|experiments|recovery|evidence|chunks)\/[a-z0-9-]+\.(mjs|css)$/.test(pathname)) {
    return null;
  }
  const file = resolve(dist, '.' + pathname);
  return file.startsWith(dist + sep) ? file : null;
}

async function asset(res, pathname) {
  const file = assetPath(pathname);
  if (!file) return text(res, 404, 'Local page not found');
  const dot = pathname.lastIndexOf('.');
  try {
    const bytes = await readFile(file);
    send(res, 200, contentTypes[pathname.slice(dot)], bytes);
  } catch (error) {
    if (error.code === 'ENOENT') return text(res, 404, 'Build is missing this file. Run npm run build.');
    throw error;
  }
}

export async function startServer({ port = 4176 } = {}) {
  await stat(resolve(dist, 'manifest.json'));
  const requests = [];
  const record = item => {
    requests.push(item);
    if (requests.length > 160) requests.shift();
  };
  const server = createServer(async (req, res) => {
    try {
      if (req.method !== 'GET') return text(res, 405, 'GET only');
      const url = new URL(req.url, 'http://127.0.0.1');
      const path = url.pathname;
      if (path === '/') {
        return document(res, reader(), url.searchParams.has('fresh') ? 'no-store' : 'no-cache');
      }
      if (path === '/archive') return document(res, reference('archive'));
      if (path === '/stock') return document(res, reference('stock'));
      if (path === '/reference') return document(res, reference('archive', true));
      if (path === '/review') return document(res, reviewer());
      if (path === '/local/requests') {
        return send(res, 200, 'application/json; charset=utf-8', JSON.stringify({ requests }), 'no-store');
      }
      const type = plateType(path);
      if (type) return servePlate(res, url, type, record);
      return await asset(res, path);
    } catch (error) {
      if (!res.headersSent) text(res, 500, 'Local experiment could not be served');
      else res.destroy(error);
    }
  });
  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', ok);
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  return { origin, server, close: () => new Promise((ok, fail) => server.close(error => error ? fail(error) : ok())) };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const port = Number(process.env.PORT ?? 4176);
  const instance = await startServer({ port });
  console.log('TabLifecycleProof listening at ' + instance.origin);
}
