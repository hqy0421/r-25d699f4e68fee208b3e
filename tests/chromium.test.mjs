import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startServer } from '../server/http.mjs';
import { launch } from './cdp.mjs';

test('run a sample, load distinct optional chunks, traverse a local entry and review its saved proof', { timeout: 35000 }, async () => {
  const server = await startServer({ port: 0 });
  let browser;
  try {
    browser = await launch();
    const session = await browser.context();
    const page = await session.page();
    await page.go(server.origin);
    await page.ready();
    assert.equal(await page.text('h1'), '排版往返实验台');
    assert.deepEqual(await page.js('performance.getEntriesByType("resource").filter(e=>e.name.includes("/chunks/")).map(e=>e.name)'), []);
    await page.click('#begin-run');
    await page.click('#toggle-ruler');
    await page.wait('document.querySelector(".ruler")?.dataset.measuredWidth', 'calibrated ruler');
    await page.click('#load-plate');
    await page.wait('document.querySelector("#plate-holder img")?.naturalWidth === 920', 'decoded plate');
    await page.wait('performance.getEntriesByType("resource").filter(e=>e.name.includes("/chunks/")).length === 2');
    await page.click('[data-jump="sounding"]');
    await page.click('#mark-place');
    await page.click('[data-jump="register"]');
    await page.click('#return-place');
    await page.wait('document.querySelector("#frame-status").textContent.includes("100%")', 'settled selected sentence');
    await page.click('#capture-frame');
    assert.match(await page.text('#desk-message'), /已保存取样/);
    await page.click('#finish-run');

    const original = await page.js('JSON.parse(localStorage.getItem("tlp:records")).at(-1)');
    assert.equal(original.proof.sentence, 'drift');
    assert.equal(original.proof.plate.plate, 'fog');

    await page.click('a[href="/archive"]');
    await page.wait('location.pathname === "/archive" && document.querySelector("#return-reader")', 'local detour');
    await page.click('#return-reader');
    await page.ready();
    await page.wait('document.querySelector("#return-banner").textContent.includes("资料室")', 'native pageshow captured return');
    const events = await page.js('Array.from(document.querySelectorAll("#timeline-list details pre"), pre => JSON.parse(pre.textContent))');
    assert.ok(events.some(event => event.kind === 'pageshow' && event.trusted && typeof event.detail.persisted === 'boolean'));

    const other = await session.page();
    await other.go(server.origin + '/review?record=' + original.id);
    await other.wait('document.querySelector("#review-output")?.dataset.recordId');
    assert.equal(await other.text('#review-verdict'), '可交接');
    assert.match(browser.version.product, /(Chrome|Edge)\//);
    await session.close();
  } finally {
    await browser?.close();
    await server.close();
  }
});

test('switch active Chromium tabs and collect the native hidden and visible states', { timeout: 35000 }, async () => {
  const server = await startServer({ port: 0 });
  let browser;
  try {
    browser = await launch();
    const session = await browser.context();
    const reader = await session.page();
    const other = await session.page();
    await reader.go(server.origin);
    await other.go(server.origin + '/reference');
    await reader.activate();
    await reader.ready();
    await reader.wait('document.visibilityState === "visible"');
    await reader.click('#begin-run');
    await reader.click('[data-jump="sounding"]');
    await reader.wait('document.querySelector("#frame-status").textContent.includes("100%")', 'settled selected sentence');
    await other.activate();
    await reader.wait('document.visibilityState === "hidden"');
    const beforeReturn = await reader.js('performance.now()');
    // Register a same-task click on the return's visibilitychange, the tightest possible sample.
    await reader.js('window.__returnClick = new Promise(ok => document.addEventListener("visibilitychange", () => {'
      + ' if (document.visibilityState !== "visible") return;'
      + ' document.querySelector("#capture-frame").click(); ok(document.querySelector("#desk-message").textContent);'
      + '}, { once: true })); true');
    await reader.activate();
    await reader.wait('document.visibilityState === "visible"');
    await reader.wait('document.querySelector("#visibility-count").textContent.includes("离开 1 次 · 回到 1 次")');
    for (const row of await reader.js('Array.from(document.querySelectorAll("#timeline-list details pre"), el=>JSON.parse(el.textContent))')) {
      if (row.kind === 'visibilitychange' && row.state === 'hidden') assert.equal(row.trusted, true);
      if (row.kind === 'visibilitychange' && row.state === 'visible') assert.equal(row.trusted, true);
    }

    // Capturing in the same beat as the return must not save the pre-hide frame.
    const immediate = await reader.js('window.__returnClick');
    assert.doesNotMatch(immediate, /已保存取样/);
    assert.match(immediate, /等待|画面变化|后台/);
    assert.equal(await reader.js('JSON.parse(localStorage.getItem("tlp:records"))?.length ?? 0'), 0);

    await reader.wait('document.querySelector("#frame-status").textContent.includes("画面稳定")', 'fresh frame after return');
    const status = await reader.text('#frame-status');
    assert.match(status, /回页 \d+ ms 后稳定/);
    await reader.click('#capture-frame');
    assert.match(await reader.text('#desk-message'), /已保存取样/);

    await reader.click('#finish-run');
    const record = await reader.js('JSON.parse(localStorage.getItem("tlp:records")).at(-1)');
    assert.ok(Number.isFinite(record.proof.settleWait) && record.proof.settleWait >= 0);
    assert.equal(record.proof.settle.resumed, true);
    assert.ok(record.proof.settle.visibleAt >= beforeReturn - 50);
    assert.ok(record.proof.at >= record.proof.settle.visibleAt);
    assert.ok(record.proof.settle.settledAt >= record.proof.settle.visibleAt);
    assert.ok(record.proof.settle.settledAt <= record.proof.at + 1);
    assert.ok(record.events.some(row => row.kind === 'steady-frame' && Number.isFinite(row.detail.wait)));
    await session.close();
  } finally {
    await browser?.close();
    await server.close();
  }
});

