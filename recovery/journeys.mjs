const paths = new Map([['/archive', '资料室'], ['/stock', '纸张规格']]);

export class Journeys {
  #store;
  constructor(store) {
    this.#store = store;
  }

  depart(url, selection, options, documentKey) {
    const destination = paths.get(url.pathname);
    if (!destination) return null;
    const departure = {
      path: url.pathname,
      destination,
      selection,
      options: { ...options },
      documentKey,
      when: Date.now(),
    };
    this.#store.saveSession('departure', departure);
    return departure;
  }

  arrive(event) {
    const from = this.#store.readSession('departure');
    if (!from || !event.trusted) return null;
    if (event.detail.navigation !== 'back_forward' && !event.detail.persisted) return null;
    const journey = {
      destination: from.destination,
      selection: from.selection,
      previous: from.documentKey,
      current: event.documentKey,
      restored: Boolean(event.detail.persisted),
      departedAt: from.when,
      arrivedAt: Date.now(),
    };
    this.#store.saveSession('departure', null);
    this.#store.saveSession('return', journey);
    return journey;
  }

  latest() {
    return this.#store.readSession('return');
  }
}

