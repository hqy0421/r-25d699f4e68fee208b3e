import { drawShell, control, bindTabs, installOptions } from './shell.mjs';
import { showArchive, showComparison, showCoverage, showNotes, showResources, showTimeline, chooseRecords } from './panels.mjs';
import { editions, measures, resourceProfiles, settings, readEdition, defaultSentence } from '../edition/catalog.mjs';
import { renderSheet, showContents, showSelection, describeSelection, installMarks, markNode } from '../edition/sheet.mjs';
import { Notes, noteKinds, noteSummary } from '../edition/notes.mjs';
import { PageLife } from '../browser/lifecycle.mjs';
import { BrowserTimings } from '../browser/timings.mjs';
import { FrameSampler } from '../browser/frames.mjs';
import { jumpToSection, observeBox, sectionCoverage } from '../browser/viewport.mjs';
import { Runs } from '../experiments/runs.mjs';
import { labelTime, runClock, sceneCondition } from '../experiments/exposure.mjs';
import { collectCosts, classifyBuild, PlateJobs } from '../experiments/resources.mjs';
import { checkRead, rerunAdvice } from '../experiments/budgets.mjs';
import { Bookmarks } from '../recovery/bookmarks.mjs';
import { ReaderStore } from '../recovery/storage.mjs';
import { Journeys } from '../recovery/journeys.mjs';
import { buildCapture, createRecord } from '../evidence/bundle.mjs';
import { compareRecords } from '../evidence/compare.mjs';
import { downloadBundle, downloadPaper } from '../evidence/paper.mjs';
import { TraceControls } from './ledger.mjs';
import { ServiceLedger } from './service-ledger.mjs';

const optionNames = {
  edition: 'edition-option',
  measure: 'measure-option',
  profile: 'profile-option',
};
const archiveActions = { json: downloadBundle, print: downloadPaper };

const labelOptions = dictionary => Object.entries(dictionary).map(([id, info]) => [id, info.label]);

export class Desk {
  #root;
  #ui;
  #view;
  #sheet;
  #selected;
  #parameters;
  #store = new ReaderStore();
  #bookmarks = new Bookmarks(this.#store);
  #journeys = new Journeys(this.#store);
  #runs = new Runs();
  #notes;
  #page;
  #timings;
  #frames;
  #plate;
  #ruler = null;
  #rulerRequest = 0;
  #manifest = {};
  #bench = 'timeline';
  #trace;
  #paintRequest = 0;
  #documentKey = crypto.randomUUID();
  #round = 0;

  constructor(root) {
    this.#root = root;
    this.#ui = drawShell(root);
    this.#view = this.$('reader-view');
    this.#trace = new TraceControls(this.$('timeline-panel'), () => this.#drawBench());
    this.#parameters = settings(this.#store.readSession('settings', {}));
    this.#selected = this.#store.readSession('selected', defaultSentence(this.#parameters.edition).id);
    this.#notes = new Notes(this.#store.readSession('notes'), value => this.#store.saveSession('notes', value));
    this.#page = new PageLife(this.#onLife, this.#documentKey);
    this.#timings = new BrowserTimings((kind, detail) => this.#page.action(kind, detail));
    new ServiceLedger(this.$('resources-panel'), () => this.#timings.resources);
    this.#plate = new PlateJobs(() => this.$('plate-holder'), (kind, detail) => this.#page.action(kind, detail));
    this.#frames = new FrameSampler(this.#frameInput, frame => this.#page.action('steady-frame', frame));
  }

  $(id) {
    return control(this.#ui, id);
  }

  open() {
    installOptions(this.$('edition-option'), labelOptions(editions));
    installOptions(this.$('measure-option'), labelOptions(measures));
    installOptions(this.$('profile-option'), Object.entries(resourceProfiles));
    installOptions(this.$('note-kind'), noteKinds().map(({ id, label }) => [id, label]));
    this.#syncInputs();
    this.#drawEdition();
    this.#bind();
    this.#page.opened();
    this.#frames.start();
    this.#drawReadings();
    this.#drawJourney();
    this.#drawBench();
    setInterval(() => this.#drawReadings(), 180);
    fetch('/manifest.json').then(res => {
      if (!res.ok) throw new Error('no build manifest');
      return res.json();
    }).then(manifest => {
      this.#manifest = manifest;
      if (this.#bench === 'resources') this.#drawBench();
    }).catch(() => this.#say('构建分包清单暂不可用。'));
    this.#root.setAttribute('aria-busy', 'false');
  }

  #bind() {
    for (const [key, id] of Object.entries(optionNames)) {
      this.$(id).addEventListener('change', event => this.#applyOptions({ [key]: event.target.value }));
    }
    this.$('mark-place').addEventListener('click', () => this.#mark());
    this.$('return-place').addEventListener('click', () => this.#returnToMark());
    this.$('begin-run').addEventListener('click', () => this.#begin());
    this.$('finish-run').addEventListener('click', () => this.#finish());
    this.$('capture-frame').addEventListener('click', () => this.#capture());
    this.$('load-plate').addEventListener('click', () => {
      this.#plate.show(this.#parameters, crypto.randomUUID().slice(0, 8));
    });
    this.$('toggle-ruler').addEventListener('click', () => this.#toggleRuler());
    this.$('contents').addEventListener('click', event => {
      const button = event.target.closest('[data-jump]');
      if (button) this.#jump(button.dataset.jump);
    });
    this.$('sheet-host').addEventListener('click', event => {
      const sentence = event.target.closest('[data-sentence]')?.dataset.sentence;
      if (sentence) this.#focus(sentence);
    });
    this.$('note-form').addEventListener('submit', event => {
      event.preventDefault();
      this.#writeNote();
    });
    this.$('notes-list').addEventListener('change', event => {
      const id = event.target.dataset.resolve;
      if (id && this.#notes.resolve(id, event.target.checked)) this.#drawNotes();
    });
    this.#view.addEventListener('scroll', () => this.#requestDraw(), { passive: true });
    window.addEventListener('resize', () => this.#requestDraw(), { passive: true });
    window.addEventListener('storage', event => {
      if (event.key === 'tlp:records' && ['comparison', 'handover'].includes(this.#bench)) this.#drawBench();
    });
    for (const link of this.#ui.querySelectorAll('[data-depart]')) {
      link.addEventListener('click', () => {
        const departure = this.#journeys.depart(new URL(link.href), this.#selected, this.#parameters, this.#documentKey);
        if (departure) this.#page.action('leave-intent', departure);
      });
    }
    bindTabs(this.#ui, name => {
      this.#bench = name;
      this.#drawBench();
    });
    this.$('left-record').addEventListener('change', () => this.#compare());
    this.$('right-record').addEventListener('change', () => this.#compare());
    this.$('repeat-run').addEventListener('click', () => this.#startRepeat());
  }

  #say(text) {
    this.$('desk-message').textContent = text;
  }

  #syncInputs() {
    for (const [key, id] of Object.entries(optionNames)) this.$(id).value = this.#parameters[key];
  }

  #applyOptions(change) {
    const previous = this.#parameters;
    this.#parameters = settings({ ...previous, ...change });
    this.#store.saveSession('settings', this.#parameters);
    if (this.#parameters.edition !== previous.edition || this.#parameters.measure !== previous.measure) {
      this.#drawEdition();
    }
    this.#page.action('change-settings', this.#parameters);
  }

  #drawEdition() {
    this.#sheet = renderSheet(this.$('sheet-host'), this.#parameters, this.#selected, this.#plate.image);
    this.#ruler?.attach(this.#sheet);
    showContents(this.$('contents'), this.#parameters.edition);
    this.#drawNotes();
    this.#drawCoverage();
  }

  #focus(sentence) {
    this.#selected = sentence;
    this.#store.saveSession('selected', sentence);
    showSelection(this.#sheet, sentence);
    this.#page.action('select-text', { sentence });
    this.#drawNotes();
  }

  #jump(section) {
    if (!jumpToSection(this.#view, this.#sheet, section)) return;
    const sentence = defaultSentence(this.#parameters.edition, section);
    this.#focus(sentence.id);
    this.#requestDraw();
  }

  #target() {
    return markNode(this.#sheet, this.#selected);
  }

  #drawCoverage() {
    const data = readEdition(this.#parameters.edition).sections;
    const bySection = new Map(data.map(({ key, title }) => [key, title]));
    const coverage = sectionCoverage(this.#view, this.#sheet);
    showCoverage(this.$('coverage'), coverage.map(item => ({ ...item, title: bySection.get(item.section) })));
  }

  #writeNote() {
    const input = this.$('note-text');
    const result = this.#notes.add({
      edition: this.#parameters.edition,
      sentence: this.#selected,
      kind: this.$('note-kind').value,
      text: input.value,
      time: Date.now(),
    });
    if (result.error) return this.#say(result.error);
    input.value = '';
    this.#page.action('save-note', result.item);
    this.#drawNotes();
    this.#say('批注已登记。');
  }

  #drawNotes() {
    const edition = this.#parameters.edition;
    const all = this.#notes.forEdition(edition);
    const subset = this.#notes.forProof(edition, this.#selected);
    const noteStats = noteSummary(subset);
    this.$('selection').textContent = describeSelection(edition, this.#selected);
    this.$('notes-summary').textContent = noteStats.total
      ? noteStats.openCount + ' 条待处理 · ' + noteStats.summary
      : '该句尚未登记批注';
    showNotes(this.$('notes-list'), subset);
    installMarks(this.#sheet, all);
  }

  #mark() {
    const saved = this.#bookmarks.mark(this.#view, this.#target(), this.#parameters, this.#selected);
    if (!saved) return this.#say('本机未能记录位置。');
    this.#page.action('mark-place', saved);
    this.#say('已记下「' + saved.name + '」的位置。');
  }

  #returnToMark() {
    const mark = this.#bookmarks.restore(this.#view);
    if (!mark) return this.#say('请先在正文里记下一处。');
    this.#focus(mark.sentence);
    this.#page.action('return-place', mark);
    this.#say('已回到「' + mark.name + '」的记号。');
  }

  #onLife = event => {
    this.#runs.append(event);
    if (event.kind === 'pageshow') {
      const journey = this.#journeys.arrive(event);
      if (journey) this.#page.action('journey-return', journey);
      this.#drawJourney();
    }
    this.#requestDraw();
  };

  #drawJourney() {
    const journey = this.#journeys.latest();
    if (!journey) return;
    this.$('return-banner').textContent =
      '最近往返 · ' + journey.destination + ' · ' + (journey.restored ? '原文档恢复' : '重建读页');
  }

  #frameInput = () => ({
    ...this.#parameters,
    sentence: this.#selected,
    plate: this.#plate.image?.dataset.plate ?? '',
    box: observeBox(this.#target(), this.#view),
  });

  #drawReadings() {
    const visible = document.visibilityState === 'visible';
    this.$('life-badge').textContent = visible ? '读页可见' : '读页在后台';
    this.$('life-badge').parentElement.classList.toggle('away', !visible);
    const active = this.#runs.active;
    this.$('begin-run').disabled = Boolean(active);
    this.$('finish-run').disabled = !active;
    const now = Date.now();
    const read = runClock(active, now);
    this.$('clock').textContent = labelTime(read.elapsed);
    this.$('visibility-count').textContent = '离开 ' + read.backgroundTicks + ' 次 · 回到 ' + read.foregroundTicks + ' 次';
    this.$('reading-gate').textContent = active ? checkRead(active, now).label : '开始后检查阅校时长';
    this.$('frame-status').textContent = this.#frames.describe();
    const dimensions = this.#view.getBoundingClientRect();
    this.$('paper-status').textContent = Math.round(dimensions.width) + ' × ' + Math.round(dimensions.height);
  }

  #condition() {
    return sceneCondition(this.#parameters, document.visibilityState, this.#view.getBoundingClientRect());
  }

  #begin(label) {
    const now = Date.now();
    const name = label || '阅校 ' + (++this.#round) + ' · ' + editions[this.#parameters.edition].label;
    const run = this.#runs.begin(this.#condition(), now, name);
    if (!run) return this.#say('请先封存本轮。');
    this.#page.action('run-start', run.condition);
    this.#drawReadings();
    this.#say(name + '已开始。');
  }

  #capture() {
    const verdict = this.#frames.verify(this.#frameInput());
    if (!verdict.pass) return this.#say(verdict.label);
    const frame = verdict.frame;
    if (!this.#runs.active) return this.#say('请先开始一轮实验。');
    const capture = buildCapture({
      frame,
      options: this.#parameters,
      selection: this.#selected,
      notes: this.#notes.forProof(this.#parameters.edition, this.#selected),
      bookmark: this.#bookmarks.forPaper(this.#parameters, this.#selected),
      plate: this.#plate.snapshot(),
    });
    if (!capture || !this.#runs.capture(capture)) return this.#say('这一帧无法登记。');
    this.#page.action('capture-frame', capture);
    this.#say('已保存取样 · ' + capture.sentence + (capture.settleWait === null ? '' : ' · 回页等待 ' + capture.settleWait + ' ms'));
  }

  #finish() {
    if (!this.#runs.active) return;
    this.#timings.flush();
    this.#page.action('run-finish', {});
    const run = this.#runs.seal(Date.now());
    const cost = collectCosts(this.#timings.resources, run.resourceStart);
    const record = createRecord({ run, cost, journey: this.#journeys.latest(), options: this.#parameters, now: Date.now() });
    if (!this.#store.commit(record)) return this.#say('本机没能封存记录，检查浏览器存储额度。');
    this.#drawReadings();
    this.#drawBench();
    this.#say('已封存 · ' + record.title);
  }

  #requestDraw() {
    if (this.#paintRequest) return;
    this.#paintRequest = requestAnimationFrame(() => {
      this.#paintRequest = 0;
      this.#drawCoverage();
      this.#drawReadings();
      if (this.#bench === 'timeline' || this.#bench === 'resources') this.#drawBench();
    });
  }

  #drawBench() {
    if (this.#bench === 'timeline') {
      showTimeline(this.$('timeline-list'), this.$('event-count'), this.#trace.show(this.#runs.journal));
    } else if (this.#bench === 'resources') {
      const rows = this.#timings.resources;
      const costs = collectCosts(rows, this.#runs.active?.resourceStart ?? 0);
      const refs = { gate: this.$('resource-gate'), total: this.$('cost-totals'), list: this.$('resource-list'), chunks: this.$('chunk-list') };
      showResources(refs, costs, classifyBuild(this.#manifest, rows));
    } else if (this.#bench === 'comparison') {
      chooseRecords(this.$('left-record'), this.$('right-record'), this.#store.records());
      this.#compare();
    } else if (this.#bench === 'handover') {
      showArchive(this.$('archive-list'), this.#store.records(), archiveActions);
    }
  }

  #compare() {
    const left = this.#store.get(this.$('left-record').value);
    const right = this.#store.get(this.$('right-record').value);
    const compare = compareRecords(left, right);
    showComparison(this.$('comparison-list'), this.$('comparison-status'), compare, left, right);
    this.$('repeat-run').disabled = !compare || left.id === right.id;
  }

  #startRepeat() {
    const left = this.#store.get(this.$('left-record').value);
    const right = this.#store.get(this.$('right-record').value);
    const comparison = compareRecords(left, right);
    const advice = rerunAdvice(left, right, comparison);
    if (advice) this.#begin('复验 · ' + advice.label);
  }

  async #toggleRuler() {
    const activeRequest = ++this.#rulerRequest;
    const toggle = this.$('toggle-ruler');
    if (this.#ruler) {
      this.#ruler.remove();
      this.#ruler = null;
      toggle.setAttribute('aria-pressed', 'false');
      this.#page.action('ruler-closed', {});
      return;
    }
    toggle.disabled = true;
    try {
      const feature = await import('../chunks/ruler.mjs');
      if (activeRequest !== this.#rulerRequest) return;
      this.#ruler = new feature.Ruler(this.#sheet);
      toggle.setAttribute('aria-pressed', 'true');
      this.#page.action('ruler-shown', { measure: this.#parameters.measure });
    } catch {
      this.#say('未能打开校准尺。');
    } finally {
      toggle.disabled = false;
    }
  }
}

