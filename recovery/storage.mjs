const prefix = 'tlp:';
const collectionLimit = 24;

function decode(storage, key, fallback) {
  try {
    const value = storage.getItem(prefix + key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

function encode(storage, key, value) {
  try {
    storage.setItem(prefix + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export class ReaderStore {
  #session;
  #local;
  constructor(session = sessionStorage, local = localStorage) {
    this.#session = session;
    this.#local = local;
  }

  readSession(key, fallback = null) {
    return decode(this.#session, key, fallback);
  }

  saveSession(key, value) {
    return encode(this.#session, key, value);
  }

  readLocal(key, fallback = null) {
    return decode(this.#local, key, fallback);
  }

  saveLocal(key, value) {
    return encode(this.#local, key, value);
  }

  commit(record) {
    const prior = this.records().filter(item => item.id !== record.id);
    return this.saveLocal('records', [...prior, record].slice(-collectionLimit));
  }

  records() {
    const items = this.readLocal('records', []);
    return Array.isArray(items)
      ? items.filter(item => item && typeof item.id === 'string' && typeof item.title === 'string')
      : [];
  }

  latest() {
    return this.records().at(-1) ?? null;
  }

  get(id) {
    return this.records().find(item => item.id === id) ?? null;
  }
}
