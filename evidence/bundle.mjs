import { findSentence, readEdition } from '../edition/catalog.mjs';
import { checkCapture, checkDelivery, checkRead } from '../experiments/budgets.mjs';

function packCapture(frame, options, selection, notes, bookmark, plate) {
  if (!frame) return null;
  const text = findSentence(options.edition, selection);
  if (!text) return null;
  return {
    at: frame.at,
    edition: options.edition,
    measure: options.measure,
    sentence: selection,
    section: text.section,
    text: text.text,
    frames: frame.frames,
    area: frame.area,
    geometry: frame.geometry,
    viewport: frame.viewport,
    settle: {
      visibleAt: Number.isFinite(frame.visibleAt) ? Math.round(frame.visibleAt) : null,
      settledAt: Number.isFinite(frame.settledAt) ? Math.round(frame.settledAt) : null,
      wait: Number.isFinite(frame.wait) ? frame.wait : null,
      resumed: Boolean(frame.resumed),
    },
    settleWait: Number.isFinite(frame.wait) ? frame.wait : null,
    plate,
    notes,
    bookmark,
  };
}

export function buildCapture({ frame, options, selection, notes, bookmark, plate }) {
  return packCapture(frame, options, selection, notes, bookmark, plate);
}

export function createRecord({ run, cost, journey, options, now }) {
  const proof = run.capture;
  const read = checkRead(run, now);
  const transfer = checkDelivery(cost);
  const frame = checkCapture(proof);
  return {
    version: 1,
    id: run.id,
    title: run.name,
    edition: options.edition,
    imprint: readEdition(options.edition).label,
    time: [run.startedAt, run.endedAt],
    condition: run.condition,
    events: run.events,
    proof,
    costs: cost,
    journey: journey ?? null,
    checks: { read, transfer, frame },
  };
}

function shapeValid(record) {
  return record && record.version === 1
    && typeof record.id === 'string'
    && typeof record.title === 'string'
    && Array.isArray(record.time) && record.time.length === 2
    && record.time.every(Number.isFinite)
    && record.time[0] <= record.time[1]
    && Array.isArray(record.events)
    && record.events.length > 0
    && record.costs && Array.isArray(record.costs.entries);
}

export function assessRecord(record) {
  if (!shapeValid(record)) {
    return { pass: false, title: '无法复核此记录', checks: [] };
  }
  const frame = checkCapture(record.proof);
  const checks = [
    { title: '记录跨度', pass: record.time[1] > record.time[0] },
    { title: '正文取样', pass: frame.pass },
    { title: '浏览器流水', pass: record.events.some(row => row && typeof row.kind === 'string') },
  ];
  const pass = checks.every(check => check.pass);
  return { pass, title: pass ? '可交接' : '留作过程记录', checks };
}

export function elapsedFor(record) {
  if (!record?.time) return 0;
  return Math.max(0, record.time[1] - record.time[0]);
}

export function parseRecord(input) {
  try {
    const record = JSON.parse(input);
    if (!shapeValid(record)) return { error: '此文件缺少核样记录所需的字段。' };
    return { record };
  } catch {
    return { error: '此文件不是有效的交接 JSON。' };
  }
}
