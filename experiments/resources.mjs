import { readEdition } from '../edition/catalog.mjs';

export class PlateJobs {
  #notify;
  #getHolder;
  #stamp = 0;
  #adapter = null;
  #image = null;
  #info = null;

  constructor(getHolder, notify) {
    this.#getHolder = getHolder;
    this.#notify = notify;
  }

  get image() {
    return this.#image;
  }

  get info() {
    return this.#info ? { ...this.#info } : null;
  }

  async show(options, id) {
    const stamp = ++this.#stamp;
    const plate = readEdition(options.edition).plate;
    this.#info = { stage: 'loading', plate, profile: options.profile, id };
    this.#placeholder('正在读取图版');
    this.#notify('plate-request', this.info);
    try {
      this.#adapter ??= await import('../chunks/plate.mjs');
      const image = await this.#adapter.decodePlate(plate, options.profile, id);
      if (stamp !== this.#stamp) return;
      this.#image = image;
      this.#getHolder()?.replaceChildren(image);
      this.#info.stage = 'decoded';
      this.#notify('plate-ready', { ...this.info, naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight });
    } catch {
      if (stamp !== this.#stamp) return;
      this.#info.stage = 'failed';
      this.#placeholder('未能打开图版，请重试');
      this.#notify('plate-error', this.info);
    }
  }

  #placeholder(label) {
    this.#image = null;
    const el = document.createElement('span');
    el.textContent = label;
    this.#getHolder()?.replaceChildren(el);
  }

  cancel() {
    ++this.#stamp;
    this.#info = null;
    this.#placeholder('图版可从核样工具打开');
  }

  snapshot() {
    return this.#adapter?.snapshotImage(this.#image) ?? null;
  }
}

export function collectCosts(rows, since) {
  const entries = rows.filter(row => row.end >= since);
  const totals = { plate: 0, module: 0 };
  for (const row of entries) totals[row.asset] += row.transfer;
  return {
    entries,
    bytes: totals.plate + totals.module,
    plateBytes: totals.plate,
    moduleBytes: totals.module,
    longest: Math.round(Math.max(0, ...entries.map(row => row.ms))),
  };
}

export function classifyBuild(manifest, entries) {
  const requested = new Set(entries.map(entry => entry.path.slice(1)));
  return Object.entries(manifest)
    .filter(([, spec]) => spec.loading === 'on demand')
    .map(([path, spec]) => ({
      path,
      requested: requested.has(path),
      sourceBytes: spec.bytes,
      gzip: spec.gzip,
    }));
}
