import { ReaderStore } from '../recovery/storage.mjs';
import { assessRecord, elapsedFor, parseRecord } from '../evidence/bundle.mjs';
import { describeEvent } from '../experiments/runs.mjs';
import { downloadPaper } from '../evidence/paper.mjs';

const store = new ReaderStore();
const output = document.querySelector('#review-output');

function el(name, value, className) {
  const item = document.createElement(name);
  if (className) item.className = className;
  if (value) item.textContent = value;
  return item;
}

function show(record, source) {
  const report = assessRecord(record);
  output.replaceChildren();
  const heading = el('h2', record?.title ?? '暂无可打开的记录');
  const ribbon = el('p', report.title, report.pass ? 'success' : 'muted');
  ribbon.id = 'review-verdict';
  const meta = el('p', source + (record?.imprint ? ' · ' + record.imprint : ''));
  output.append(heading, ribbon, meta);
  if (!record || !report.checks.length) return;
  output.dataset.recordId = record.id;
  const summary = el('p', '实验跨度 ' + Math.round(elapsedFor(record)) + ' ms · 事件 ' + record.events.length + ' 条');
  output.append(summary);
  const checks = el('ul');
  for (const check of report.checks) checks.append(el('li', check.title + ' · ' + (check.pass ? '通过' : '缺失')));
  output.append(checks);
  if (record.proof) {
    const proof = el('blockquote', record.proof.text);
    const paper = el('button', '下载纸面核样', 'primary');
    paper.addEventListener('click', () => downloadPaper(record));
    output.append(proof, paper);
  }
  const list = el('ul', null, 'review-events');
  for (const row of record.events) {
    if (!row || typeof row.kind !== 'string') continue;
    let description = '';
    try { description = describeEvent(row); } catch { description = ''; }
    list.append(el('li', (row.label ?? row.kind) + ' ' + description));
  }
  const timeline = el('details');
  timeline.append(el('summary', '浏览器记录'), list);
  output.append(timeline);
}

const query = new URL(location.href).searchParams;
const requested = query.get('record');
show(requested ? store.get(requested) : store.latest(), '本机交接架');

document.querySelector('#review-import').addEventListener('submit', async event => {
  event.preventDefault();
  const input = document.querySelector('#review-file');
  const file = input.files[0];
  if (!file) {
    output.replaceChildren(el('p', '请选择一份本机交接文件。'));
    return;
  }
  if (file.size > 3_000_000) {
    output.replaceChildren(el('p', '此文件超过交接大小限额。'));
    return;
  }
  const parsed = parseRecord(await file.text());
  if (parsed.error) {
    output.replaceChildren(el('p', parsed.error));
    return;
  }
  show(parsed.record, file.name);
});

