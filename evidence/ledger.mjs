const lifeKinds = new Set(['document', 'visibilitychange', 'pagehide', 'pageshow', 'popstate']);
const proofKinds = new Set(['mark-place', 'return-place', 'capture-frame', 'steady-frame', 'save-note']);
const routingKinds = new Set(['leave-intent', 'journey-return']);
const transferKinds = new Set(['resource', 'plate-request', 'plate-ready', 'plate-error', 'ruler-shown', 'ruler-closed']);

export const traceFilters = [
  { value: 'all', label: '全部事件' },
  { value: 'life', label: '浏览器生命周期' },
  { value: 'route', label: '资料往返' },
  { value: 'proof', label: '画面和批注' },
  { value: 'transfer', label: '资源与工具' },
];

function family(kind) {
  if (lifeKinds.has(kind)) return 'life';
  if (routingKinds.has(kind)) return 'route';
  if (proofKinds.has(kind)) return 'proof';
  if (transferKinds.has(kind)) return 'transfer';
  return 'desk';
}

export function filterLedger(items, filter) {
  if (filter === 'all') return items.slice();
  return items.filter(row => family(row.kind) === filter);
}

export function indexLedger(items) {
  const indexes = new Map();
  for (const item of items) {
    const key = item.documentKey;
    if (!indexes.has(key)) {
      indexes.set(key, {
        key,
        count: 0,
        first: item.absolute,
        last: item.absolute,
        origin: null,
        pageShows: 0,
        pageHides: 0,
        lastVisibility: null,
      });
    }
    const row = indexes.get(key);
    row.count++;
    row.first = Math.min(row.first, item.absolute);
    row.last = Math.max(row.last, item.absolute);
    if (item.kind === 'document') row.origin = item.detail.timeOrigin;
    if (item.kind === 'pageshow' && item.trusted) row.pageShows++;
    if (item.kind === 'pagehide' && item.trusted) row.pageHides++;
    if (item.kind === 'visibilitychange' && item.trusted) row.lastVisibility = item.state;
  }
  return [...indexes.values()];
}

function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (typeof value === 'string' && /^\s*[=+\-@]/.test(value)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

function component(row) {
  switch (family(row.kind)) {
    case 'route':
      return row.detail.destination;
    case 'transfer':
      return row.detail.path ?? row.detail.plate ?? '';
    case 'proof':
      return row.detail.sentence ?? '';
    default:
      return '';
  }
}

export function ledgerCsv(items) {
  const fields = [
    '序号', '文档', '分类', '事件', '显隐', '可信浏览器事件', '文档时刻 (ms)', '共同时间轴 (ms)', '观察对象',
  ];
  const rows = items.map(row => [
    row.seq,
    row.documentKey,
    family(row.kind),
    row.kind,
    row.state,
    row.trusted ? '是' : '否',
    Math.round(row.at),
    Math.round(row.absolute),
    component(row),
  ]);
  return '\uFEFF' + [fields, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
}
