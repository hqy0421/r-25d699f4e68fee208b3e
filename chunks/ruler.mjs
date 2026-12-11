const STEP = 40;
const margins = { left: 16, right: 12 };

function label(value) {
  const el = document.createElement('span');
  el.textContent = String(value);
  el.className = 'ruler-number';
  return el;
}

function tick(value) {
  const marker = document.createElement('i');
  const major = value % 80 === 0;
  marker.className = major ? 'ruler-tick major' : 'ruler-tick';
  marker.style.left = margins.left + value + 'px';
  if (major) marker.append(label(value));
  return marker;
}

export class Ruler {
  #surface;
  #observer;
  #input;
  #last = null;
  constructor(sheet) {
    this.#surface = document.createElement('aside');
    this.#surface.className = 'ruler';
    this.#surface.setAttribute('aria-label', '校准尺');
    this.#observer = new ResizeObserver(() => this.#draw());
    this.attach(sheet);
  }

  attach(sheet) {
    this.#observer.disconnect();
    this.#input = sheet;
    this.#input.prepend(this.#surface);
    this.#observer.observe(this.#input);
    this.#draw();
  }

  #draw() {
    const width = Math.round(this.#input.getBoundingClientRect().width);
    if (width === this.#last) return;
    this.#last = width;
    const drawable = Math.max(0, width - margins.left - margins.right);
    const caption = document.createElement('b');
    caption.className = 'ruler-caption';
    caption.textContent = width + ' CSS px';
    const content = document.createDocumentFragment();
    for (let value = 0; value <= drawable; value += STEP) content.append(tick(value));
    this.#surface.replaceChildren(content, caption);
    this.#surface.dataset.measuredWidth = String(width);
  }

  remove() {
    this.#observer.disconnect();
    this.#surface.remove();
  }
}
