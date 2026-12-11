const runCapacity = 36;

function rowLabel(kind) {
  const known = {
    document: '文档启动',
    visibilitychange: '标签显隐',
    pagehide: '页面离开',
    pageshow: '页面显示',
    popstate: '历史条目变更',
    'leave-intent': '打开本地资料',
    'journey-return': '资料往返',
    'plate-request': '申请图版',
    'plate-ready': '图版解码完成',
    'plate-error': '图版读取失败',
    'layout-shift': '版面位移',
    resource: '浏览器资源记录',
    'steady-frame': '稳定画面',
    'select-text': '选择正文',
    'mark-place': '记下位置',
    'return-place': '回到书签',
    'capture-frame': '取样',
    'ruler-shown': '打开校准尺',
    'ruler-closed': '关闭校准尺',
    'run-start': '开始实验',
    'run-finish': '封存实验',
    'change-settings': '改样张条件',
    'save-note': '登记批注',
  };
  return known[kind] || kind;
}

export class Runs {
  #active = null;
  #journal = [];
  #next = 0;

  get journal() {
    return this.#journal.slice();
  }

  get active() {
    return this.#active;
  }

  begin(condition, now, label) {
    if (this.#active) return null;
    this.#active = {
      id: crypto.randomUUID(),
      name: label,
      startedAt: now,
      endedAt: null,
      condition: { ...condition },
      events: [],
      resourceStart: performance.now(),
      capture: null,
    };
    return this.#active;
  }

  append(raw) {
    const row = {
      ...raw,
      seq: ++this.#next,
      label: rowLabel(raw.kind),
    };
    this.#journal.push(row);
    if (this.#journal.length > runCapacity) this.#journal.shift();
    if (this.#active) {
      this.#active.events.push(row);
      if (this.#active.events.length > runCapacity) this.#active.events.shift();
    }
    return row;
  }

  capture(sample) {
    if (!this.#active) return false;
    this.#active.capture = sample;
    return true;
  }

  seal(now) {
    if (!this.#active) return null;
    const result = { ...this.#active, endedAt: now };
    this.#active = null;
    return result;
  }
}

export function describeEvent(row) {
  const details = row.detail;
  switch (row.kind) {
    case 'visibilitychange':
      return details.previous + ' → ' + row.state;
    case 'pagehide':
    case 'pageshow':
      return (details.persisted ? '保留' : '新建或离开') + (details.navigation ? ' · ' + details.navigation : '');
    case 'document':
      return details.navigation + ' · ' + details.viewport.join(' × ');
    case 'leave-intent':
      return details.destination;
    case 'journey-return':
      return details.destination + (details.restored ? ' · 原文档' : ' · 重建文档');
    case 'plate-request':
    case 'plate-ready':
    case 'plate-error':
      return details.plate + ' · ' + details.profile;
    case 'resource':
      return details.path + ' · ' + details.ms + ' ms';
    case 'layout-shift':
      return details.value.toFixed(4) + (details.input ? ' · 紧随输入' : '');
    case 'steady-frame':
      return details.sentence + ' · ' + Math.round(details.area * 100) + '%' + (Number.isFinite(details.wait) ? ' · 回页 ' + details.wait + ' ms' : '');
    case 'capture-frame':
      return details.sentence + ' · ' + Math.round(details.area * 100) + '%' + (Number.isFinite(details.settleWait) ? ' · 回页 ' + details.settleWait + ' ms' : '');
    case 'select-text':
    case 'save-note':
      return details.sentence;
    case 'mark-place':
    case 'return-place':
      return details.name + ' · ' + details.position.y + ' px';
    case 'change-settings':
      return details.edition + ' / ' + details.measure + ' / ' + details.profile;
    default:
      return '';
  }
}
