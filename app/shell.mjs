export function drawShell(root) {
  root.innerHTML = [
    '<div class="desk">',
    '<header class="desk-head">',
    '<a class="wordmark" href="/">Tab Lifecycle / Proof</a>',
    '<nav aria-label="本地参考资料" class="head-nav">',
    '<a data-depart href="/archive">资料室</a>',
    '<a data-depart href="/stock">纸张规格</a>',
    '<a href="/reference" target="_blank" rel="noopener">参考标签 ↗</a>',
    '</nav>',
    '<div class="life-status"><i></i><span id="life-badge">读页启动中</span></div>',
    '</header>',
    '<main class="desk-main">',
    '<div class="intro-row">',
    '<div><h1>排版往返实验台</h1><p>在独立页面之间核对样张、复现阅读位置和交接画面。</p></div>',
    '<div class="run-actions"><button class="primary" id="begin-run">开始实验</button><button id="finish-run">封存实验</button></div>',
    '</div>',
    '<div class="workspace">',
    '<aside class="side-tools" aria-label="样张设置">',
    '<section class="panel setup-panel"><h2>样张设置</h2>',
    '<label for="edition-option">版次</label><select id="edition-option"></select>',
    '<label for="measure-option">版宽</label><select id="measure-option"></select>',
    '<label for="profile-option">响应条件</label><select id="profile-option"></select>',
    '</section>',
    '<section class="panel contents"><h2>正文目录</h2><div id="contents"></div></section>',
    '<section class="panel readings"><h2>本轮计量</h2>',
    '<div class="clock"><strong id="clock">0.00 s</strong><span>阅校时长</span></div>',
    '<div id="visibility-count" class="metrics-caption">离开 0 次 · 回到 0 次</div>',
    '<div id="reading-gate" class="status-mini">开始后检查阅校时长</div>',
    '<div id="frame-status" class="status-mini">等待画面</div>',
    '</section>',
    '</aside>',
    '<section class="paper-column" aria-label="读页和核样工具">',
    '<div class="paper-toolbar">',
    '<button id="mark-place">记下位置</button><button id="return-place">回到书签</button>',
    '<button id="load-plate">打开图版</button><button id="toggle-ruler" aria-pressed="false">校准尺</button>',
    '<button id="capture-frame" class="primary">画面取样</button>',
    '</div>',
    '<div id="reader-view" class="reader-view" tabindex="0">',
    '<div id="view-banner" class="view-banner"><span>阅读窗口</span><span id="paper-status"></span></div>',
    '<div id="sheet-host"></div>',
    '</div>',
    '<div id="return-banner" class="desk-strip">尚无资料往返</div>',
    '<p id="desk-message" class="desk-message" role="status"></p>',
    '</section>',
    '<aside class="side-notes" aria-label="批注及定位">',
    '<section class="panel note-panel"><h2>句子与批注</h2><p id="selection" class="selection"></p>',
    '<form id="note-form">',
    '<label for="note-kind">批注类别</label><select id="note-kind"></select>',
    '<label for="note-text">对本句的说明</label>',
    '<textarea id="note-text" maxlength="240" rows="3" placeholder="记录一处折行、字样或图版的问题"></textarea>',
    '<button type="submit">登记批注</button></form>',
    '<p id="notes-summary" class="metrics-caption"></p><ul id="notes-list"></ul></section>',
    '<section class="panel coverage"><h2>段落入窗</h2><ul id="coverage"></ul></section>',
    '</aside>',
    '</div>',
    '<div class="instrument">',
    '<nav class="bench-nav" aria-label="证据面板">',
    '<button data-tab="timeline" aria-pressed="true">生命周期</button>',
    '<button data-tab="resources" aria-pressed="false">资源与分包</button>',
    '<button data-tab="comparison" aria-pressed="false">两轮对照</button>',
    '<button data-tab="handover" aria-pressed="false">交接架</button>',
    '</nav>',
    '<section class="bench-panel" id="timeline-panel">',
    '<header><h2>浏览器流水</h2><p id="event-count"></p></header><div id="timeline-list"></div></section>',
    '<section class="bench-panel" id="resources-panel" hidden>',
    '<header><h2>资源与分包</h2><p id="resource-gate"></p></header>',
    '<div id="cost-totals"></div><div id="resource-list"></div><h3>按需模块</h3><ul id="chunk-list"></ul></section>',
    '<section class="bench-panel" id="comparison-panel" hidden>',
    '<header><h2>两轮对照</h2><button id="repeat-run">复跑右列条件</button></header>',
    '<div class="pair-controls"><label>左列 <select id="left-record"></select></label>',
    '<label>右列 <select id="right-record"></select></label></div>',
    '<p id="comparison-status"></p><div id="comparison-list"></div></section>',
    '<section class="bench-panel" id="handover-panel" hidden>',
    '<header><h2>交接架</h2><a id="review-latest" class="button" href="/review" target="_blank" rel="noopener">打开交接检视 ↗</a></header>',
    '<ul id="archive-list"></ul></section>',
    '</div></main>',
    '<footer class="desk-footer">Tab Lifecycle Proof · 本地排版样张</footer></div>',
  ].join('');
  return root.querySelector('.desk');
}

export function control(root, id) {
  return root.querySelector('#' + id);
}

export function installOptions(select, items) {
  select.replaceChildren();
  for (const [id, label] of items) {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = label;
    select.append(option);
  }
}

export function bindTabs(root, activate) {
  const buttons = [...root.querySelectorAll('[data-tab]')];
  root.querySelector('.bench-nav').addEventListener('click', event => {
    const current = event.target.closest('button[data-tab]');
    if (!current) return;
    for (const button of buttons) {
      const selected = current === button;
      button.setAttribute('aria-pressed', String(selected));
      control(root, button.dataset.tab + '-panel').hidden = !selected;
    }
    activate(current.dataset.tab);
  });
}
