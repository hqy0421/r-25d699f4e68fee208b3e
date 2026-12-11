import assert from 'node:assert/strict';
import { test } from 'node:test';
import { settings, findSentence, defaultSentence } from '../edition/catalog.mjs';
import { Notes } from '../edition/notes.mjs';
import { collectCosts, classifyBuild } from '../experiments/resources.mjs';
import { checkDelivery, checkCapture, checkRead } from '../experiments/budgets.mjs';
import { compareRecords } from '../evidence/compare.mjs';
import { assessRecord, buildCapture, createRecord, parseRecord } from '../evidence/bundle.mjs';
import { proofHtml } from '../evidence/paper.mjs';
import { ReaderStore } from '../recovery/storage.mjs';
import { makePlate, plateType } from '../server/specimens.mjs';
import { frameReadiness, frameMatches, settleWait } from '../browser/frames.mjs';

test('catalog changes the sentence instance without changing its reading identifier', () => {
  assert.deepEqual(settings({ edition: 'absent', measure: 'narrow' }), {
    edition: 'morning', measure: 'narrow', profile: 'quick',
  });
  const original = findSentence('morning', 'mark');
  const revision = findSentence('revised', 'mark');
  assert.equal(original.section, 'sounding');
  assert.equal(defaultSentence('revised', original.section).id, 'drift');
  assert.notEqual(original.text, revision.text);
});

test('annotation insertion and resolution preserve its source quotation', () => {
  let saved;
  const book = new Notes(null, notes => { saved = structuredClone(notes); });
  const result = book.add({
    edition: 'revised', sentence: 'mark', kind: 'line', text: ' 调全宽 ', time: 1000,
  });
  assert.equal(saved[0].text, '调全宽');
  assert.equal(result.item.quoted, findSentence('revised', 'mark').text);
  assert.equal(book.forEdition('morning').length, 0);
  assert.equal(book.resolve(result.item.id, true), true);
  assert.equal(saved[0].resolved, true);
  assert.equal(book.add({ edition: 'revised', sentence: 'mark', kind: 'line', text: ' ' }).error, '请填写一条不超过 240 字的批注。');
});

test('separates transfer of the optional module from image transfer and checks delivery limits', () => {
  const rows = [
    { path: '/chunks/plate.mjs', asset: 'module', end: 101, transfer: 500, ms: 40 },
    { path: '/plates/fog.svg', asset: 'plate', end: 1701, transfer: 700, ms: 1600 },
    { path: '/plates/tide.svg', asset: 'plate', end: 30, transfer: 800, ms: 10 },
  ];
  const cost = collectCosts(rows, 100);
  assert.deepEqual([cost.entries.length, cost.moduleBytes, cost.plateBytes], [2, 500, 700]);
  assert.equal(checkDelivery(cost).pass, false);
  assert.deepEqual(classifyBuild({
    'chunks/plate.mjs': { loading: 'on demand', bytes: 480, gzip: 195 },
    'chunks/ruler.mjs': { loading: 'on demand', bytes: 300, gzip: 140 },
  }, rows).map(item => item.requested), [true, false]);
});

function sampleRecord() {
  const run = {
    id: 'local-proof', name: '核样甲', startedAt: 3000, endedAt: 4000,
    condition: { edition: 'morning', measure: 'wide', profile: 'quick', viewport: [650, 500] },
    events: [{ kind: 'pageshow' }],
    capture: { area: 1, frames: 2, edition: 'morning', sentence: 'mark', section: 'sounding',
      text: '刻度 < 80', viewport: [650, 500], measure: 'wide', geometry: [0, 90, 500, 55], notes: [] },
  };
  return createRecord({ run, cost: collectCosts([], 0), options: { edition: 'morning' }, now: 4000 });
}

test('paper files preserve quotation text and review requires a usable sample', () => {
  const record = sampleRecord();
  assert.equal(assessRecord(record).pass, true);
  assert.match(proofHtml(record), /刻度 &lt; 80/);
  assert.equal(parseRecord(JSON.stringify(record)).record.id, 'local-proof');
  assert.equal(assessRecord({ ...record, proof: null }).pass, false);
  assert.equal(checkCapture({ area: 0.42, frames: 5 }).pass, false);
  assert.equal(checkRead({ startedAt: 0, events: [] }, 699).pass, false);
});

test('closed sample comparison associates conditions and geometry from each record', () => {
  const left = sampleRecord();
  const right = structuredClone(left);
  right.id = 'second';
  right.condition.measure = 'narrow';
  right.proof.geometry[1] = 115;
  right.time[1] += 100;
  const result = compareRecords(left, right);
  assert.deepEqual(result.different, ['版宽']);
  assert.equal(result.delta, 100);
  assert.equal(result.drift.offset, 25);
});

test('record retention and dedicated reader settings occupy distinct stores', () => {
  const make = () => {
    const contents = new Map();
    return { getItem: key => contents.get(key) ?? null, setItem: (key, val) => contents.set(key, val) };
  };
  const local = make();
  const one = new ReaderStore(make(), local);
  const two = new ReaderStore(make(), local);
  one.saveSession('settings', { edition: 'revised' });
  assert.equal(two.readSession('settings'), null);
  assert.equal(one.commit(sampleRecord()), true);
  assert.equal(two.latest().id, 'local-proof');
});

test('plate endpoints select only the three local test specimens', () => {
  assert.equal(plateType('/plates/dusk.svg'), 'dusk');
  assert.equal(plateType('/plates/future.svg'), null);
  assert.match(makePlate('dusk'), /viewBox="0 0 920 420"/);
  assert.notEqual(makePlate('dusk'), makePlate('tide'));
});

function frameAt(overrides = {}) {
  return {
    key: 'morning|wide|mark||0|10|12|300|55',
    epoch: 3,
    resumed: true,
    at: 9100,
    frames: 4,
    area: 1,
    edition: 'morning',
    measure: 'wide',
    sentence: 'mark',
    plate: '',
    viewport: [650, 500],
    geometry: [10, 12, 300, 55],
    visibleAt: 8400,
    settledAt: 9050,
    wait: 650,
    ...overrides,
  };
}

const frameInput = {
  edition: 'morning',
  measure: 'wide',
  sentence: 'mark',
  plate: '',
  box: {
    viewport: { left: 0, top: 0, width: 650, height: 500 },
    target: { left: 10, top: 12, width: 300, height: 55 },
    area: 1,
  },
};

test('capture waits for a frame sampled after the reader became visible again', () => {
  assert.equal(frameReadiness({
    frame: frameAt(), epoch: 3, resumed: true, visible: true, input: frameInput,
  }).pass, true);
  const preReturn = frameAt({ key: 'morning|wide|drift||0|10|90|300|55', epoch: 2, at: 7000, sentence: 'drift' });  const stale = frameReadiness({ frame: preReturn, epoch: 3, resumed: true, visible: true, input: frameInput });
  assert.equal(stale.pass, false);
  assert.match(stale.label, /刚回到读页/);
});

test('capture rejects frames that no longer match the visible sentence, width or plate', () => {
  const drifting = frameReadiness({
    frame: frameAt(), epoch: 3, resumed: true, visible: true,
    input: { ...frameInput, box: { ...frameInput.box, target: { left: 10, top: 31, width: 300, height: 55 } } },
  });
  assert.equal(drifting.pass, false);
  assert.match(drifting.label, /画面已变化/);
  for (const change of [{ sentence: 'ledger' }, { measure: 'narrow' }, { plate: 'fog' }]) {
    const input = { ...frameInput, ...change };
    assert.equal(frameMatches({ key: frameAt().key }, input), false);
    assert.equal(frameReadiness({ frame: frameAt(), epoch: 3, resumed: true, visible: true, input }).pass, false);
  }
  assert.equal(frameReadiness({
    frame: frameAt(), epoch: 3, resumed: true, visible: false, input: frameInput,
  }).pass, false);
});

test('the recorded wait runs from the return to the first stable full frame', () => {
  assert.equal(settleWait(8400, 9050), 650);
  assert.equal(settleWait(8400, null), null);
  const capture = buildCapture({
    frame: frameAt(),
    options: { edition: 'morning', measure: 'wide' },
    selection: 'mark',
    notes: [],
    bookmark: null,
    plate: null,
  });
  assert.equal(capture.settle.wait, 650);
  assert.equal(capture.settleWait, 650);
  assert.equal(capture.settle.visibleAt, 8400);
  assert.equal(capture.settle.resumed, true);
  assert.equal(capture.at, 9100);
});

