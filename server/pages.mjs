export function html(text) {
  return String(text).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

const boilerplate = {
  archive: {
    heading: '资料室',
    paragraphs: [
      '旧刊图版的零刻线从装订线起算，离开读页前若有未完成的核样，请先记下段名。',
      '返回试验应以读页的同一处段落为基准。资料页可以用浏览器的后退按钮返回。',
    ],
  },
  stock: {
    heading: '纸张规格',
    paragraphs: [
      '正文采用宽版和窄版两种案样。窄版的边注仍以原段名登记。',
      '灰绿、潮蓝和暮色图版各有独立的底色与刻度。对照时须在当前版次实际打开所需图版。',
    ],
  },
};

function frame(title, description, main, modules = []) {
  const scripts = modules.map(name => '<script type="module" src="/' + name + '"></script>').join('\n');
  return [
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="description" content="' + html(description) + '">',
    '<link rel="icon" href="data:,"><link rel="stylesheet" href="/app/desk.css">',
    '<title>' + html(title) + ' | Tab Lifecycle Proof</title></head>',
    '<body>' + main + scripts + '</body></html>',
  ].join('\n');
}

export function reader() {
  return frame('排版往返实验台', '阅读页显隐、往返、资源和核样交接的本地实验台',
    '<div id="reader-app" aria-busy="true"><noscript>请启用 JavaScript 后打开读页。</noscript></div>', ['app/main.mjs']);
}

export function reference(kind, alternate = false) {
  const info = boilerplate[kind] ?? boilerplate.archive;
  const items = info.paragraphs.map(line => '<p>' + html(line) + '</p>').join('');
  const buttons = alternate
    ? '<a class="button primary" href="/">打开独立读页</a>'
    : '<button class="primary" id="return-reader">返回读页</button><a href="/">另开一轮读页</a>';
  return frame(info.heading, '本地核样参照资料',
    '<main class="side-page"><a href="/" class="wordmark">Tab Lifecycle / Proof</a>'
    + '<h1>' + html(alternate ? '参考标签' : info.heading) + '</h1>'
    + '<div class="reference-copy">' + items + '</div><nav class="reference-actions">' + buttons + '</nav></main>',
    ['app/reference.mjs']);
}

export function reviewer() {
  return frame('交接检视', '只读核样记录与纸面证据的本地复核页',
    '<main class="side-page review-page" id="review-app"><a href="/" class="wordmark">Tab Lifecycle / Proof</a>'
    + '<h1>交接检视</h1><div id="review-output" aria-live="polite"></div>'
    + '<form id="review-import"><label>复核离线交接文件 '
    + '<input type="file" id="review-file" accept="application/json,.json"></label>'
    + '<button type="submit">核对文件</button></form></main>', ['app/review.mjs']);
}
