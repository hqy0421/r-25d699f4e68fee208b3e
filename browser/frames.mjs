function frameKey(state, box) {
  return [
    state.edition,
    state.measure,
    state.sentence,
    state.plate,
    Math.round(box.viewport.top),
    Math.round(box.target.left),
    Math.round(box.target.top),
    Math.round(box.target.width),
    Math.round(box.target.height),
  ].join('|');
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

  constructor(read, notify) {
    this.#read = read;
    this.#notify = notify;
  }

  start() {
    if (this.#running) return;
    this.#running = true;
    this.#pending = requestAnimationFrame(this.#sample);
  }

  stop() {
    this.#running = false;
    cancelAnimationFrame(this.#pending);
  }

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
    this.#count = key === this.#current?.key ? this.#count + 1 : 1;
    const viewport = box.viewport;
    const target = box.target;
    const recent = this.#durations.slice(-12);
    this.#current = {
      key,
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
    };
    if (this.#count === 2) this.#notify(this.current);
  };

  get current() {
    return this.#current ? structuredClone(this.#current) : null;
  }
}

export function frameLabel(frame) {
  if (!frame) return '等待画面';
  if (frame.frames < 2) return '画面变化中';
  return '画面稳定 · ' + Math.round(frame.area * 100) + '% 入窗';
}
