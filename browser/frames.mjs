import { budget } from '../experiments/budgets.mjs';

export function frameIdentity(state) {
  return [state.edition, state.measure, state.sentence, state.plate].join('|');
}

export function frameKey(state, box) {
  return [
    frameIdentity(state),
    Math.round(box.viewport.top),
    Math.round(box.target.left),
    Math.round(box.target.top),
    Math.round(box.target.width),
    Math.round(box.target.height),
  ].join('|');
}

export function frameMatches(frame, input) {
  if (!frame || !input?.box?.target) return false;
  const { box, ...state } = input;
  return frame.key === frameKey(state, box);
}

export function settleWait(visibleAt, settledAt) {
  return Number.isFinite(visibleAt) && Number.isFinite(settledAt)
    ? Math.max(0, Math.round(settledAt - visibleAt))
    : null;
}

export function frameReadiness({ frame, epoch, resumed, visible, input }) {
  if (!visible) return { pass: false, label: '读页在后台，先回到读页' };
  if (!frame || frame.epoch !== epoch) {
    return { pass: false, label: resumed ? '刚回到读页，等待本次画面' : '等待画面' };
  }
  if (!frameMatches(frame, input)) return { pass: false, label: '画面已变化，等待本次排版稳定' };
  if (frame.frames < budget.stableFrames) return { pass: false, label: '再等待画面稳定' };
  if (frame.area < budget.frameArea) return { pass: false, label: '先使正文完整入窗' };
  return { pass: true, label: '画面可取样' };
}

export class FrameSampler {
  #read;
  #current = null;
  #notify;
  #previous = null;
  #count = 0;
  #pending = 0;
  #running = false;
  #durations = [];
  #epoch = 0;
  #resumed = false;
  #visibleAt = 0;
  #settledAt = null;
  #subscriptions = new AbortController();

  constructor(read, notify) {
    this.#read = read;
    this.#notify = notify;
  }

  start() {
    if (this.#running) return;
    this.#running = true;
    this.#epoch = 0;
    this.#resumed = false;
    this.#visibleAt = performance.now();
    const options = { signal: this.#subscriptions.signal };
    document.addEventListener('visibilitychange', this.#onVisibility, options);
    window.addEventListener('pageshow', this.#onPageShow, options);
    this.#pending = requestAnimationFrame(this.#sample);
  }

  stop() {
    this.#running = false;
    cancelAnimationFrame(this.#pending);
    this.#subscriptions.abort();
  }

  #restart(resumed) {
    this.#epoch++;
    this.#resumed = resumed;
    this.#visibleAt = performance.now();
    this.#previous = null;
    this.#count = 0;
    this.#settledAt = null;
    this.#current = null;
  }

  #onVisibility = () => {
    if (document.visibilityState === 'visible') this.#restart(true);
    else this.#restart(false);
  };

  #onPageShow = event => {
    if (event.persisted && document.visibilityState === 'visible') this.#restart(true);
  };

  #sample = at => {
    if (!this.#running) return;
    this.#pending = requestAnimationFrame(this.#sample);
    if (document.visibilityState !== 'visible') return;
    const input = this.#read();
    if (!input?.box.target) return;
    const { box, ...state } = input;
    if (this.#previous !== null) {
      const gap = at - this.#previous;
      this.#durations.push(gap);
      if (this.#durations.length > 90) this.#durations.shift();
    }
    this.#previous = at;
    const key = frameKey(state, box);
    const sameKey = this.#current?.epoch === this.#epoch && key === this.#current?.key;
    if (sameKey) {
      this.#count++;
    } else {
      this.#count = 1;
      this.#settledAt = null;
    }
    const stable = this.#count >= budget.stableFrames && box.area >= budget.frameArea;
    if (stable && this.#settledAt === null) this.#settledAt = at;
    const viewport = box.viewport;
    const target = box.target;
    const recent = this.#durations.slice(-12);
    this.#current = {
      key,
      epoch: this.#epoch,
      resumed: this.#resumed,
      at,
      frames: this.#count,
      viewport: [viewport.width, viewport.height],
      area: box.area,
      geometry: [target.left, target.top, target.width, target.height],
      biggestGap: recent.length ? Math.round(Math.max(...recent)) : null,
      edition: state.edition,
      measure: state.measure,
      sentence: state.sentence,
      plate: state.plate,
      visibleAt: this.#visibleAt,
      settledAt: this.#settledAt,
      wait: settleWait(this.#visibleAt, this.#settledAt),
    };
    if (this.#count === budget.stableFrames) this.#notify(this.current);
  };

  verify(input) {
    if (!this.#running) return { pass: false, label: '画面取样尚未就绪' };
    const verdict = frameReadiness({
      frame: this.#current,
      epoch: this.#epoch,
      resumed: this.#resumed,
      visible: document.visibilityState === 'visible',
      input,
    });
    return verdict.pass ? { ...verdict, frame: this.current } : verdict;
  }

  describe() {
    if (!this.#running) return '等待画面';
    if (document.visibilityState !== 'visible') return '读页在后台';
    if (!this.#current) return this.#resumed ? '刚回到读页 · 等待本次画面' : '等待画面';
    return frameLabel(this.#current);
  }

  get current() {
    return this.#current ? structuredClone(this.#current) : null;
  }
}

export function frameLabel(frame) {
  if (!frame) return '等待画面';
  if (frame.frames < budget.stableFrames) {
    return frame.resumed ? '刚回到读页 · 等待本次画面' : '画面变化中';
  }
  if (frame.area < budget.frameArea) return '待正文入窗 · ' + Math.round(frame.area * 100) + '%';
  const wait = frame.resumed && Number.isFinite(frame.wait) ? ' · 回页 ' + frame.wait + ' ms 后稳定' : '';
  return '画面稳定 · ' + Math.round(frame.area * 100) + '% 入窗' + wait;
}
