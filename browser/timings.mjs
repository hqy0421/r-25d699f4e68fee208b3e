const round = value => Number.isFinite(value) ? Math.round(value * 100) / 100 : null;

function parseResource(entry) {
  const url = new URL(entry.name);
  if (url.origin !== location.origin) return null;
  const path = url.pathname;
  if (!/^\/(plates|chunks)\//.test(path)) return null;
  return {
    key: path + url.search + ' @' + entry.startTime,
    path,
    search: url.search,
    start: round(entry.startTime),
    headers: round(entry.responseStart),
    end: round(entry.responseEnd),
    ms: round(entry.duration),
    transfer: entry.transferSize,
    encoded: entry.encodedBodySize,
    initiator: entry.initiatorType,
    status: entry.responseStatus ?? null,
    asset: path.startsWith('/chunks/') ? 'module' : 'plate',
    origin: round(performance.timeOrigin),
  };
}

function parseShift(entry) {
  return {
    at: round(entry.startTime),
    value: entry.value,
    input: entry.hadRecentInput,
    nodes: (entry.sources ?? []).map(source => ({
      previous: [source.previousRect.x, source.previousRect.y, source.previousRect.width, source.previousRect.height],
      current: [source.currentRect.x, source.currentRect.y, source.currentRect.width, source.currentRect.height],
      className: String(source.node?.className ?? '').slice(0, 100),
    })),
  };
}

export class BrowserTimings {
  #observers = [];
  #resourceKeys = new Set();
  #resources = [];
  #shifts = [];
  #notify;

  constructor(notify) {
    this.#notify = notify;
    this.#watch('resource', entries => this.#collectResources(entries));
    this.#watch('layout-shift', entries => this.#collectShifts(entries));
  }

  #watch(type, accept) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) return;
    const observer = new PerformanceObserver(list => accept(list.getEntries()));
    observer.observe({ type, buffered: true });
    this.#observers.push({ observer, accept });
  }

  #collectResources(entries) {
    for (const entry of entries) {
      const row = parseResource(entry);
      if (!row || this.#resourceKeys.has(row.key)) continue;
      this.#resourceKeys.add(row.key);
      this.#resources.push(row);
      if (this.#resources.length > 180) {
        const first = this.#resources.shift();
        this.#resourceKeys.delete(first.key);
      }
      this.#notify('resource', row);
    }
  }

  #collectShifts(entries) {
    for (const entry of entries) {
      const row = parseShift(entry);
      this.#shifts.push(row);
      if (this.#shifts.length > 80) this.#shifts.shift();
      this.#notify('layout-shift', row);
    }
  }

  flush() {
    for (const { observer, accept } of this.#observers) accept(observer.takeRecords());
  }

  get resources() {
    return this.#resources.slice();
  }

  get shifts() {
    return this.#shifts.slice();
  }

  disconnect() {
    for (const { observer } of this.#observers) observer.disconnect();
  }
}

