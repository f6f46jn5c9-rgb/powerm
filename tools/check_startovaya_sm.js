// Проверка стартовой страницы СМ («Лагуна») по превью startovaya-sm-final/preview/index.html.
//   node tools/check_startovaya_sm.js
// Ширины контейнера 1100 / 860 / 400; ошибки консоли; кнопки и группы каталога в одну линию;
// совпадение строки шапки с высотой букв логотипа (по пикселям); чипы «Бизнес-системы СМ»; заглушка при ошибке REST;
// контраст текста на градиентах (самая светлая точка фона под текстом). Итог — reports/startovaya-sm-check.json,
// скриншот screens/startovaya-sm.png (1100 px, полная высота).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { PNG } = (() => { try { return require('pngjs'); } catch (e) { return {}; } })();

const R = path.resolve(__dirname, '..');
const OUT = path.join(R, 'startovaya-sm-final');
const URL0 = 'file://' + path.join(OUT, 'preview/index.html');
const PAD = 20;

function lum(r, g, b) { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }
function ratio(a, b) { const [x, y] = [lum(...a), lum(...b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }
function hex(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); }

async function open(browser, w, q = '') {
  const page = await browser.newPage({ viewport: { width: w + 2 * PAD, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(URL0 + '?w=' + w + q);
  await page.waitForFunction(() => !document.querySelector('.lg-new__sk'), null, { timeout: 5000 });
  await page.waitForTimeout(400);
  return { page, errors };
}

// строки с «яркими» пикселями (текст белый/светлый на тёмном фоне) внутри прямоугольника
async function brightRows(page, box) {
  const buf = await page.screenshot({ clip: box, fullPage: true });
  const png = PNG.sync.read(buf);
  const rows = [];
  for (let y = 0; y < png.height; y++) {
    let n = 0;
    for (let x = 0; x < png.width; x++) { const i = (y * png.width + x) * 4; if (Math.max(png.data[i], png.data[i + 1], png.data[i + 2]) > 165) n++; }
    if (n >= 2) rows.push(y);
  }
  return rows.length ? { top: box.y + rows[0], bottom: box.y + rows[rows.length - 1] + 1 } : null;
}

async function heroFit(page) {
  const g = await page.evaluate(() => {
    const r = e => { const b = document.querySelector(e).getBoundingClientRect(); return { x: b.left, y: b.top + scrollY, width: b.width, height: b.height }; };
    return { logo: r('.lg-hero__logo'), title: r('.lg-hero__title'), sub: r('.lg-hero__sub'), txt: r('.lg-hero__txt') };
  });
  const lettersTop = g.logo.y + g.logo.height * 13 / 74, lettersBottom = g.logo.y + g.logo.height * 62 / 74;
  const box = { x: Math.floor(g.txt.x), y: Math.floor(g.txt.y - 12), width: Math.ceil(Math.min(g.txt.width, 600)), height: Math.ceil(g.txt.height + 24) };
  const t = await brightRows(page, box);
  return { lettersTop: +lettersTop.toFixed(1), lettersBottom: +lettersBottom.toFixed(1), textTop: t && t.top, textBottom: t && t.bottom,
    dTop: t && +(t.top - lettersTop).toFixed(1), dBottom: t && +(t.bottom - lettersBottom).toFixed(1) };
}

async function contrast(page) {
  const targets = [
    ['.lg-hero__title', '#FFFFFF'], ['.lg-hero__sub', '#E6F1F0'], ['.lg-hero__acc', '#86CFC8'],
    ['.lg-cta__btn--main:not(.lg-cta__btn--berry) .lg-cta__t', '#FFFFFF'], ['.lg-cta__btn--main:not(.lg-cta__btn--berry) .lg-cta__h', '#F0F8F7'],
    ['.lg-cta__btn--berry .lg-cta__t', '#FFFFFF'], ['.lg-cta__btn--berry .lg-cta__h', '#FBE3EC'],
    ['.lg-cat__name', '#FFFFFF'], ['.lg-cat__note', '#FFFFFF'], ['.lg-cat__chip', '#FFFFFF'],
    ['.lg-new__chip', '#FFFFFF'], ['.lg-new__all', '#FFFFFF']];
  const boxes = await page.evaluate(t => t.map(([s, c]) => [s, c, Array.from(document.querySelectorAll(s)).map(e => {
    const b = e.getBoundingClientRect(); return { x: b.left, y: b.top + scrollY, width: b.width, height: b.height, label: e.textContent.trim().slice(0, 40) }; })]), targets);
  // пиксели букв = отличие кадра с текстом от кадра без текста; фон берём из кадра без текста
  const A = PNG.sync.read(await page.screenshot({ fullPage: true }));
  await page.addStyleTag({ content: '*{color:transparent!important;text-shadow:none!important;transition:none!important}svg{visibility:hidden!important}' });
  const B = PNG.sync.read(await page.screenshot({ fullPage: true }));
  const res = [];
  for (const [sel, col, list] of boxes) for (const b of list) {
    let worst = null;
    for (let y = Math.max(0, Math.floor(b.y)); y < Math.min(B.height, Math.ceil(b.y + b.height)); y++)
      for (let x = Math.max(0, Math.floor(b.x)); x < Math.min(B.width, Math.ceil(b.x + b.width)); x++) {
        const i = (y * B.width + x) * 4;
        const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]);
        if (d < 60) continue;
        const px = [B.data[i], B.data[i + 1], B.data[i + 2]];
        const r = ratio(hex(col), px); if (!worst || r < worst.r) worst = { r, px };
      }
    if (worst) res.push({ sel, label: b.label, text: col, bg: 'rgb(' + worst.px.join(',') + ')', ratio: +worst.r.toFixed(2) });
  }
  await page.evaluate(() => document.querySelectorAll('style').forEach(s => { if (s.textContent.indexOf('*{color:transparent') === 0) s.remove(); }));
  return res;
}

(async () => {
  const browser = await chromium.launch();
  const report = { widths: {}, ok: true };
  const fail = m => { report.ok = false; (report.fails = report.fails || []).push(m); console.log('FAIL', m); };
  for (const w of [1100, 860, 400]) {
    const { page, errors } = await open(browser, w);
    const lines = await page.evaluate(() => {
      const tops = s => Array.from(document.querySelectorAll(s)).map(e => Math.round(e.getBoundingClientRect().top));
      return { cta: new Set(tops('.lg-cta__btn')).size,
        groups: Array.from(document.querySelectorAll('.lg-cat__group')).map(g => new Set(Array.from(g.querySelectorAll('.lg-cat__tile')).map(e => Math.round(e.getBoundingClientRect().top))).size),
        catCols: getComputedStyle(document.querySelector('.lg-cat__grid')).gridTemplateColumns.split(' ').length,
        newRows: document.querySelectorAll('.lg-new__row').length, newChips: document.querySelectorAll('.lg-new__chip').length,
        overflowX: document.documentElement.scrollWidth > innerWidth,
        fs: getComputedStyle(document.getElementById('lg-cat-root')).getPropertyValue('--fs'),
        clipped: Array.from(document.querySelectorAll('.lg-cat__name,.lg-cta__t,.lg-new__n')).filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent) };
    });
    const r = { consoleErrors: errors, ...lines };
    if (w !== 400) r.hero = await heroFit(page);
    r.contrast = await contrast(page);
    report.widths[w] = r;
    if (errors.length) fail(w + ': ошибки консоли ' + errors.join(' | '));
    if (w >= 860 && lines.cta !== 1) fail(w + ': кнопки не в одну линию');
    if (w === 1100 && lines.groups.some(n => n !== 1)) fail('1100: группа каталога не в одну линию ' + lines.groups);
    if (lines.newRows !== 6 || lines.newChips !== 2) fail(w + ': новые практики ' + lines.newRows + '/' + lines.newChips);
    if (lines.overflowX) fail(w + ': горизонтальная прокрутка');
    if (lines.clipped.length) fail(w + ': обрезан текст ' + lines.clipped);
    if (r.hero && (Math.abs(r.hero.dTop) > 2 || Math.abs(r.hero.dBottom) > 2)) fail(w + ': шапка не совпадает с буквами ' + JSON.stringify(r.hero));
    r.contrast.filter(c => c.ratio < 4.5).forEach(c => fail(w + ': контраст ' + c.sel + ' «' + c.label + '» ' + c.ratio));
    if (w === 1100) {
      // чипы «Бизнес-системы СМ»: верхний элемент в точке чипа — сам чип; клик открывает его адрес, а не раздел
      const hit = await page.evaluate(() => {
        const tile = document.querySelector('.lg-cat__tile:has(.lg-cat__subs)'); tile.scrollIntoView({ block: 'center' });
        const at = e => { const b = e.getBoundingClientRect(); const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return t && (t.closest('a') || t).className; };
        return { chips: Array.from(tile.querySelectorAll('.lg-cat__chip')).map(at), tileBottom: (() => { const b = tile.getBoundingClientRect(); const t = document.elementFromPoint(b.left + 24, b.bottom - 24); return t ? ((t.closest('a') || t).className || t.tagName) : 'none'; })() };
      });
      await page.context().route(/kb\.severstal\.com|allforms/, rt => rt.fulfill({ status: 200, body: 'ok' }));
      const opened = [];
      for (const sel of ['.lg-cat__chip >> nth=0', '.lg-cat__chip >> nth=1', '.lg-cat__main']) {
        const [p] = await Promise.all([page.context().waitForEvent('page'), page.click(sel, { position: sel.includes('main') ? undefined : undefined })]);
        opened.push(decodeURIComponent(p.url()).replace(/^https:\/\/kb\.severstal\.com\/spaces\/BSS\/pages\//, '')); await p.close();
      }
      const shift = await page.evaluate(() => Array.from(document.querySelectorAll('.lg-cat__tile,.lg-cta__btn,.lg-hero__in,.lg-new__card,.lg-cur__p')).filter(e => e.scrollTop || e.scrollLeft).length);
      r.chips = { hit, opened, shiftedAfterClick: shift };
      if (shift) fail('после клика содержимое плиток сдвинулось: ' + shift);
      if (!hit.chips.every(c => c === 'lg-cat__chip') || hit.tileBottom !== 'lg-cat__main' || new Set(opened).size !== 3) fail('чипы: ' + JSON.stringify(r.chips));
      // скриншот 1100 px, полная высота
      fs.mkdirSync(path.join(OUT, 'screens'), { recursive: true });
      const h = await page.evaluate(() => document.querySelector('.pv-col').getBoundingClientRect().height);
      await page.setViewportSize({ width: w + 2 * PAD, height: Math.ceil(h) });
      await page.screenshot({ path: path.join(OUT, 'screens/startovaya-sm.png'), clip: { x: PAD, y: 0, width: w, height: Math.ceil(h) } });
    }
    await page.close();
  }
  for (const mode of ['fail', 'empty']) {
    const { page, errors } = await open(browser, 1100, '&rest=' + mode);
    const st = await page.evaluate(() => ({ empty: !!document.querySelector('.lg-new__empty'), btn: !!document.querySelector('.lg-new__empty .lg-new__btn'), diag: document.getElementById('lg-new-diag').textContent }));
    report['rest_' + mode] = { ...st, consoleErrors: errors.filter(e => !/500/.test(e)) };
    if (!st.empty || !st.btn) fail('REST ' + mode + ': нет заглушки');
    if (mode === 'fail') await page.screenshot({ path: path.join(R, 'reports/startovaya-sm-rest-fail.png'), fullPage: true, clip: await page.evaluate(() => { const b = document.querySelector('.lg-new').getBoundingClientRect(); return { x: b.left, y: b.top + scrollY, width: b.width, height: b.height }; }) });
    await page.close();
  }
  await browser.close();
  fs.mkdirSync(path.join(R, 'reports'), { recursive: true });
  fs.writeFileSync(path.join(R, 'reports/startovaya-sm-check.json'), JSON.stringify(report, null, 1));
  for (const w of Object.keys(report.widths)) { const x = report.widths[w]; console.log(w, 'cta', x.cta, 'groups', x.groups, 'cols', x.catCols, 'fs', x.fs, 'hero', JSON.stringify(x.hero || {})); }
  const minC = {}; for (const w of Object.keys(report.widths)) for (const c of report.widths[w].contrast) { const k = c.sel; if (!minC[k] || c.ratio < minC[k].ratio) minC[k] = { ...c, w }; }
  Object.values(minC).forEach(c => console.log('contrast', c.ratio, c.sel, c.label, c.bg, '@' + c.w));
  console.log(report.ok ? 'OK' : 'ЕСТЬ ЗАМЕЧАНИЯ');
})();
