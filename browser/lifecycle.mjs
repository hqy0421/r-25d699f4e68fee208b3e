function navigationType() {
  return performance.getEntriesByType('navigation')[0]?.type || 'unknown';
}

export class PageLife {
  #subscriptions = new AbortController();
  #notify;
  #lastVisible;
  #documentKey;
  #departed = false;
  #resume = 0;

  constructor(notify, key = crypto.randomUUID()) {
    this.#notify = notify;
    this.#documentKey = key;
    this.#lastVisible = document.visibilityState;
    const options = { signal: this.#subscriptions.signal };
    document.addEventListener('visibilitychange', this.#onVisibility, options);
    window.addEventListener('pagehide', this.#onPageHide, options);
    window.addEventListener('pageshow', this.#onPageShow, options);
    window.addEventListener('popstate', this.#onHistory, options);
  }

  #emit(kind, event, detail = {}) {
    const now = performance.now();
    this.#notify({
      kind,
      detail,
      trusted: event?.isTrusted ?? false,
      documentKey: this.#documentKey,
      resume: this.#resume,
      absolute: performance.timeOrigin + now,
      at: now,
      state: document.visibilityState,
    });
  }

  #onVisibility = event => {
    const previous = this.#lastVisible;
    this.#lastVisible = document.visibilityState;
    this.#emit('visibilitychange', event, { previous });
  };

  #onPageHide = event => {
    this.#departed = true;
    this.#emit('pagehide', event, { persisted: event.persisted, path: location.pathname });
  };

  #onPageShow = event => {
    if (this.#departed || event.persisted) this.#resume++;
    this.#departed = false;
    this.#emit('pageshow', event, { persisted: event.persisted, navigation: navigationType() });
  };

  #onHistory = event => {
    this.#emit('popstate', event, { path: location.pathname });
  };

  opened() {
    this.#emit('document', null, {
      navigation: navigationType(),
      viewport: [innerWidth, innerHeight],
      timeOrigin: performance.timeOrigin,
    });
  }

  action(name, detail) {
    this.#emit(name, null, detail);
  }

  stop() {
    this.#subscriptions.abort();
  }
}
