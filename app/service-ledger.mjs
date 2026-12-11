import { fetchServiceLedger, matchServiceLedger } from '../experiments/service-ledger.mjs';

function elapsed(value) {
  return Number.isFinite(value) ? Math.round(value) + ' ms' : '—';
}

function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function serviceRow(row) {
  const item = element('li');
  const href = new URL(row.url, location.origin);
  const name = element('strong', href.pathname);
  const run = href.searchParams.get('case');
  if (run) name.title = '请求记录 ' + run;
  const clocks = element('span', '浏览器 ' + elapsed(row.browserMs) + ' / 服务端 ' + elapsed(row.serverMs));
  const status = element('span', row.headline, row.level);
  item.append(name, clocks, status);
  return item;
}

export class ServiceLedger {
  #read;
  #state;
  #list;
  #pending;

  constructor(node, read) {
    this.#read = read;
    const details = element('details', null, 'service-ledger');
    const summary = element('summary', '本地 HTTP 对照');
    const fetchButton = element('button', '读取服务端记录');
    fetchButton.addEventListener('click', () => this.#fetch(fetchButton));
    this.#state = element('p', '先打开图版，再读取本次浏览器请求对应的本地服务记录。');
    this.#state.setAttribute('role', 'status');
    this.#list = element('ul');
    details.append(summary, fetchButton, this.#state, this.#list);
    node.append(details);
  }

  async #fetch(button) {
    this.#pending?.abort();
    const attempt = new AbortController();
    this.#pending = attempt;
    this.#list.replaceChildren();
    button.disabled = true;
    this.#state.textContent = '读取同一回环服务的请求记录…';
    try {
      const requests = await fetchServiceLedger(attempt.signal);
      if (this.#pending !== attempt) return;
      const rows = matchServiceLedger(requests, this.#read());
      this.#state.textContent = rows.length ? '当前文档的图版请求 ' + rows.length + ' 项' : '当前文档尚无图版时序。';
      this.#list.replaceChildren(...rows.map(serviceRow));
    } catch {
      if (this.#pending === attempt) this.#state.textContent = '未能读取本地 HTTP 记录。';
    } finally {
      if (this.#pending === attempt) {
        button.disabled = false;
        this.#pending = null;
      }
    }
  }
}

