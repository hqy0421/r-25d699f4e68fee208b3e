import { elapsedFor } from './bundle.mjs';

const scalar = {
  edition: '版次',
  measure: '版宽',
  profile: '图版模式',
};

function pixelDelta(left, right) {
  if (!left.proof || !right.proof) return null;
  const a = left.proof.geometry;
  const b = right.proof.geometry;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== 4 || b.length !== 4) return null;
  return {
    offset: Math.round(b[1] - a[1]),
    lineHeight: Math.round(b[3] - a[3]),
  };
}

function timeDifference(left, right) {
  const a = elapsedFor(left);
  const b = elapsedFor(right);
  return Math.round(b - a);
}

function waitLabel(value) {
  return Number.isFinite(value) ? value + ' ms' : '未记录';
}

export function compareRecords(left, right) {
  if (!left || !right) return null;
  const different = [];
  for (const [key, title] of Object.entries(scalar)) {
    if (left.condition[key] !== right.condition[key]) different.push(title);
  }
  return {
    leftId: left.id,
    rightId: right.id,
    different,
    viewport: [left.condition.viewport, right.condition.viewport],
    drift: pixelDelta(left, right),
    delta: timeDifference(left, right),
    samples: [left.proof?.sentence ?? null, right.proof?.sentence ?? null],
    settleWait: [left.proof?.settleWait ?? null, right.proof?.settleWait ?? null],
    bytes: right.costs.bytes - left.costs.bytes,
    firstReturn: [left.journey?.destination ?? null, right.journey?.destination ?? null],
  };
}

export function comparisonRows(left, right, comparison) {
  return [
    ['实验', left.title, right.title],
    ['进窗尺寸', comparison.viewport[0]?.join(' × ') ?? '—', comparison.viewport[1]?.join(' × ') ?? '—'],
    ['阅校跨度', elapsedFor(left).toFixed(0) + ' ms', elapsedFor(right).toFixed(0) + ' ms'],
    ['图版与模块', left.costs.bytes + ' B', right.costs.bytes + ' B'],
    ['取样句', comparison.samples[0] ?? '—', comparison.samples[1] ?? '—'],
    ['回页等待', waitLabel(comparison.settleWait[0]), waitLabel(comparison.settleWait[1])],
    ['最近参考资料', comparison.firstReturn[0] ?? '—', comparison.firstReturn[1] ?? '—'],
  ];
}
