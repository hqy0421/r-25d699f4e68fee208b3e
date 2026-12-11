import { download } from '../evidence/paper.mjs';
import { filterLedger, indexLedger, ledgerCsv, traceFilters } from '../evidence/ledger.mjs';

function cell(tag, content, className) {
  const el = document.createElement(tag);
  el.textContent = content;
  if (className) el.className = className;
  return el;
}

function documentCard(row) {
  const el = document.createElement('li');
  const identity = cell('strong', row.key.slice(0, 8));
  identity.title = row.key;
  const duration = Math.max(0, Math.round(row.last - row.first));
  const first = row.origin === null ? '启动记录未列出' : '含启动记录';
  const life = '页面显示 ' + row.pageShows + ' 次 / 离开 ' + row.pageHides + ' 次';
  const counts = cell('span', row.count + ' 条 · ' + duration + ' ms · ' + first);
  el.append(identity, counts, cell('span', life));
  if (row.lastVisibility) {
    el.append(cell('span', row.lastVisibility === 'visible' ? '最后可见' : '最后隐藏'));
  }
  return el;
}

export class TraceControls {
  #mode;
  #controls;
  #button;
  #windows;
  #entries = [];
  #change;

  constructor(mount, change) {
    this.#change = change;
    this.#mode = document.createElement('select');
    this.#mode.id = 'timeline-filter';
    const label = cell('label', '查看事件');
    label.htmlFor = this.#mode.id;
    for (const { value, label: name } of traceFilters) this.#mode.append(new Option(name, value));
    this.#button = cell('button', '下载当前流水 CSV');
    this.#button.id = 'timeline-csv';
    this.#button.addEventListener('click', this.#export);
    this.#mode.addEventListener('change', () => this.#change());
    this.#controls = document.createElement('div');
    this.#controls.className = 'trace-controls';
    this.#controls.append(label, this.#mode, this.#button);
    this.#windows = document.createElement('ul');
    this.#windows.className = 'document-cards';
    this.#windows.setAttribute('aria-label', '记录中的文档');
    mount.prepend(this.#controls, this.#windows);
  }

  show(rows) {
    this.#entries = filterLedger(rows, this.#mode.value);
    this.#button.disabled = this.#entries.length === 0;
    this.#windows.replaceChildren(...indexLedger(this.#entries).map(documentCard));
    return this.#entries;
  }

  #export = () => {
    const filename = 'reader-trace-' + this.#mode.value + '.csv';
    const contents = ledgerCsv(this.#entries);
    download(filename, 'text/csv;charset=utf-8', contents);
  };
}

