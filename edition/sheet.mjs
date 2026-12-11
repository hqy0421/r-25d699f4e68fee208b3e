import { findSentence, measures, readEdition } from './catalog.mjs';

function node(tag, className, value) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (value) el.textContent = value;
  return el;
}

function sentenceElement(sentence, selected) {
  const button = node('button', 'sentence', sentence.text);
  button.type = 'button';
  button.dataset.sentence = sentence.id;
  button.setAttribute('aria-pressed', String(selected === sentence.id));
  return button;
}

function sectionElement(section, selected, index) {
  const el = node('section', 'reader-section');
  el.id = 'section-' + section.key;
  el.dataset.section = section.key;
  const meta = node('div', 'section-meta');
  meta.append(node('span', 'folio', String(index + 1).padStart(2, '0')));
  meta.append(node('h3', '', section.title));
  const paragraph = node('p', 'prose');
  for (const sentence of section.sentences) {
    paragraph.append(sentenceElement(sentence, selected), document.createTextNode(' '));
  }
  el.append(meta, paragraph);
  return el;
}

function cover(edition) {
  const top = node('header', 'proof-cover');
  top.append(node('span', 'imprint', '岸线小志 · 排印样张'));
  top.append(node('h2', '', '堤岸记'));
  top.append(node('p', '', edition.subtitle));
  return top;
}

function plateSlot() {
  const figure = node('figure', 'plate-slot');
  figure.id = 'plate-slot';
  const holder = node('div', 'plate-holder');
  holder.id = 'plate-holder';
  holder.append(node('span', '', '图版可从核样工具打开'));
  const caption = node('figcaption', '', '内页样图 · 观察刻度与说明的对齐');
  figure.append(holder, caption);
  return figure;
}

export function renderSheet(host, options, selected, retainedPlate) {
  const edition = readEdition(options.edition);
  const measure = measures[options.measure];
  const wrapper = node('article', 'sheet');
  wrapper.dataset.edition = edition.key;
  wrapper.dataset.accent = edition.accent;
  wrapper.dataset.measure = options.measure;
  wrapper.style.setProperty('--sheet-width', measure.width + 'px');
  wrapper.style.setProperty('--columns', measure.columns);
  wrapper.style.setProperty('--column-gap', measure.gap + 'px');
  wrapper.append(cover(edition));
  for (const [index, section] of edition.sections.entries()) {
    wrapper.append(sectionElement(section, selected, index));
    if (section.key === 'register') wrapper.append(plateSlot());
  }
  const end = node('footer', 'proof-end', edition.label);
  wrapper.append(end);
  host.replaceChildren(wrapper);
  if (retainedPlate) wrapper.querySelector('#plate-holder').replaceChildren(retainedPlate);
  return wrapper;
}

export function showSelection(sheet, sentence) {
  for (const el of sheet.querySelectorAll('[data-sentence]')) {
    el.setAttribute('aria-pressed', String(el.dataset.sentence === sentence));
  }
}

export function showContents(list, edition) {
  list.replaceChildren();
  for (const section of readEdition(edition).sections) {
    const button = node('button', 'contents-link', section.title);
    button.type = 'button';
    button.dataset.jump = section.key;
    list.append(button);
  }
}

export function describeSelection(edition, sentence) {
  const selected = findSentence(edition, sentence);
  return selected ? selected.sectionTitle + ' · ' + selected.text : '尚未选择正文';
}

export function installMarks(sheet, notes) {
  const selected = new Set(notes.map(note => note.sentence));
  for (const sentence of sheet.querySelectorAll('[data-sentence]')) {
    sentence.classList.toggle('has-note', selected.has(sentence.dataset.sentence));
  }
}

export function markNode(sheet, sentence) {
  return Array.from(sheet.querySelectorAll('[data-sentence]')).find(button => button.dataset.sentence === sentence) ?? null;
}
