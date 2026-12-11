import { findSentence } from './catalog.mjs';

const tones = new Map([
  ['line', '行宽'],
  ['letter', '字样'],
  ['plate', '图版'],
]);

export function noteKinds() {
  return [...tones].map(([id, label]) => ({ id, label }));
}

export class Notes {
  #notes;
  #save;
  constructor(stored, save) {
    this.#notes = Array.isArray(stored)
      ? stored.filter(item => item && typeof item.id === 'string' && typeof item.text === 'string')
      : [];
    this.#save = save;
  }

  add({ edition, sentence, kind, text, time }) {
    const target = findSentence(edition, sentence);
    const note = String(text ?? '').trim();
    if (!target) return { error: '请先选择正文中的一句。' };
    if (!note || note.length > 240) return { error: '请填写一条不超过 240 字的批注。' };
    if (!tones.has(kind)) return { error: '请选择批注类别。' };
    const item = {
      id: crypto.randomUUID(),
      edition,
      sentence,
      section: target.section,
      quoted: target.text,
      kind,
      text: note,
      createdAt: time,
      resolved: false,
    };
    this.#notes.push(item);
    this.#commit();
    return { item };
  }

  #commit() {
    this.#save(this.#notes);
  }

  resolve(id, resolved) {
    const note = this.#notes.find(item => item.id === id);
    if (!note || note.resolved === resolved) return false;
    note.resolved = resolved;
    this.#commit();
    return true;
  }

  forEdition(edition) {
    return this.#notes.filter(note => note.edition === edition).map(note => ({ ...note }));
  }

  forProof(edition, sentence) {
    return this.forEdition(edition).filter(note => note.sentence === sentence);
  }
}

export function noteSummary(notes) {
  const labels = new Map();
  for (const entry of notes) {
    const label = tones.get(entry.kind) ?? '说明';
    labels.set(label, (labels.get(label) ?? 0) + 1);
  }
  return {
    openCount: notes.filter(note => !note.resolved).length,
    total: notes.length,
    summary: [...labels.entries()].map(([label, count]) => label + ' ' + count).join(' / '),
  };
}

