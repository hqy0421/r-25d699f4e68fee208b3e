import { spawn } from 'node:child_process';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const profiles = fileURLToPath(new URL('../dist/', import.meta.url));

async function browserPath() {
  const paths = [
    process.env.CHROMIUM_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ].filter(Boolean);
  for (const candidate of paths) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      continue;
    }
  }
  throw new Error('Chromium not found. Set CHROMIUM_PATH to its executable.');
}

export async function until(check, label, timeout = 8000) {
  const time = Date.now();
  let last;
  do {
    try {
      const result = await check();
      if (result) return result;
    } catch (error) {
      last = error;
    }
    await delay(30);
  } while (Date.now() - time < timeout);
  throw new Error('Timed out: ' + label, { cause: last });
}

async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((ok, fail) => {
    socket.addEventListener('open', ok, { once: true });
    socket.addEventListener('error', fail, { once: true });
  });
  let next = 0;
  const queued = new Map();
  const listeners = new Set();
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    const request = queued.get(message.id);
    if (!request) {
      for (const listener of listeners) listener(message);
      return;
    }
    queued.delete(message.id);
    clearTimeout(request.timer);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  });
  return {
    send(method, params = {}, sessionId) {
      const request = { id: ++next, method, params, sessionId };
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          queued.delete(request.id);
          reject(new Error('No CDP response for ' + method));
        }, 8000);
        queued.set(request.id, { resolve, reject, timer });
        socket.send(JSON.stringify(request));
      });
    },
    observe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close() {
      socket.close();
    },
  };
}

export async function launch({ headed = process.env.CHROMIUM_HEADED === '1', bfcache = true } = {}) {
  const executable = await browserPath();
  const folder = await mkdtemp(resolve(profiles, 'chromium-run-'));
  const args = [
    '--user-data-dir=' + folder,
    '--remote-debugging-port=0',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-sync',
    '--disable-component-update',
    '--no-proxy-server',
    '--window-size=1510,1040',
    'about:blank',
  ];
  if (!headed) args.unshift('--headless=new');
  if (!bfcache) args.unshift('--disable-features=BackForwardCache');
  const process = spawn(executable, args, { stdio: 'ignore', windowsHide: !headed });
  const exited = new Promise(ok => process.once('exit', ok));
  let remote;
  async function close() {
    if (remote) {
      await remote.send('Browser.close').catch(() => {});
      remote.close();
    }
    if (process.exitCode === null) {
      await Promise.race([exited, delay(1400)]);
      if (process.exitCode === null) process.kill();
    }
    const child = relative(profiles, folder);
    if (!isAbsolute(child) && /^chromium-run-[a-z0-9]+$/i.test(child)) {
      await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 110 });
    }
  }
  try {
    const protocol = await until(async () => {
      const [port, path] = (await readFile(resolve(folder, 'DevToolsActivePort'), 'utf8')).trim().split(/\r?\n/);
      return path ? 'ws://127.0.0.1:' + port + path : null;
    }, 'local Chromium endpoint');
    remote = await connect(protocol);
    const version = await remote.send('Browser.getVersion');
    return {
      headed,
      version,
      close,
      async context() {
        const { browserContextId } = await remote.send('Target.createBrowserContext');
        return {
          close: () => remote.send('Target.disposeBrowserContext', { browserContextId }),
          async page() {
            const { targetId } = await remote.send('Target.createTarget', { browserContextId, url: 'about:blank' });
            const { sessionId } = await remote.send('Target.attachToTarget', { targetId, flatten: true });
            const send = (method, params) => remote.send(method, params, sessionId);
            async function js(expression, opts) {
              const response = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, ...opts });
              if (response.exceptionDetails) {
                throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
              }
              return response.result.value;
            }
            await send('Page.enable');
            return {
              send, js, targetId,
              observe(listener) {
                return remote.observe(message => {
                  if (message.sessionId === sessionId) listener(message);
                });
              },
              activate: async () => {
                await remote.send('Target.activateTarget', { targetId });
                await send('Page.bringToFront');
              },
              go: url => send('Page.navigate', { url }),
              reload: () => send('Page.reload', { ignoreCache: true }),
              wait: (expression, label = expression, timeout) => until(() => js(expression), label, timeout),
              click: selector => js('document.querySelector(' + JSON.stringify(selector) + ').click()', { userGesture: true }),
              value: (selector, value) => js('(function(){const el=document.querySelector(' + JSON.stringify(selector)
                + ');el.value=' + JSON.stringify(value) + ';el.dispatchEvent(new Event("change",{bubbles:true}));return el.value;})()'),
              text: selector => js('document.querySelector(' + JSON.stringify(selector) + ')?.textContent.trim()'),
              ready: () => until(() => js('document.querySelector("#reader-app")?.getAttribute("aria-busy") === "false"'), 'reader rendered'),
              async history(delta) {
                const { entries, currentIndex } = await send('Page.getNavigationHistory');
                return send('Page.navigateToHistoryEntry', { entryId: entries[currentIndex + delta].id });
              },
              async inputs() {
                await send('Runtime.enable');
              },
            };
          },
        };
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}

