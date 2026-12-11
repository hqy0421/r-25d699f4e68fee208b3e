import { rawPosition } from '../browser/viewport.mjs';
import { findSentence } from '../edition/catalog.mjs';

export class Bookmarks {
  #store;
  constructor(store) {
    this.#store = store;
  }

  get saved() {
    return this.#store.readSession('bookmark');
  }

  mark(view, node, setting, sentence) {
    const entry = findSentence(setting.edition, sentence);
    const item = {
      edition: setting.edition,
      measure: setting.measure,
      sentence,
      quote: entry?.text ?? '',
      section: entry?.section ?? null,
      name: entry?.sectionTitle ?? '正文',
      position: rawPosition(view, node),
      recordedAt: Date.now(),
    };
    return this.#store.saveSession('bookmark', item) ? item : null;
  }

  restore(view) {
    const mark = this.saved;
    if (!mark?.position) return null;
    view.scrollTo({ left: mark.position.x, top: mark.position.y, behavior: 'instant' });
    return mark;
  }

  forPaper(setting, sentence) {
    const mark = this.saved;
    if (!mark || mark.sentence !== sentence) return null;
    return {
      sentence: mark.sentence,
      edition: mark.edition,
      quote: mark.quote,
      position: mark.position,
      currentEdition: setting.edition,
    };
  }
}
