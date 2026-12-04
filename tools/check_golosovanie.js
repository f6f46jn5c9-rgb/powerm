// Автопроверка страницы «Голосование» на предпросмотре с фиктивными опросами.
//   node tools/check_golosovanie.js
const {chromium} = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '../chempionat-golosovanie-final/preview/index.html');

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? '  OK   ' : '  FAIL ') + msg); if (!cond) fails++; };

async function open(browser, q = '', opts = {}) {
  const ctx = await browser.newContext({viewport: {width: 1200, height: 900}, ...opts.ctx});
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));
  if (opts.clock) await page.clock.install({time: opts.clock});
  await page.goto(URL + q);
  await page.waitForTimeout(300);
  return {page, ctx, errs};
}
const active = p => p.evaluate(() => {
  const v = [...document.querySelectorAll('.cgl-panel')].filter(x => !x.hidden).map(x => x.id);
  const t = document.querySelector('.cgl-mi[aria-selected="true"]');
  return v.join(',') + '|' + (t && t.id);
});
const count = p => p.$eval('[data-cgl-n]', e => e.textContent);
async function vote(page, k, idx) {
  await page.click(`#cgl-tab-${k}`);
  const slot = `.cgl-slot[data-slot="${k}"]`;
  await page.locator(`${slot} label`).nth(idx).click();
  await page.click(`${slot} input[type=submit]`);
  await page.waitForTimeout(150);
}

(async () => {
  const browser = await chromium.launch();

  console.log('Перенос опросов');
  let {page, ctx, errs} = await open(browser);
  const moved = await page.evaluate(() => [...document.querySelectorAll('.cgl-slot')].map(s => {
    const p = s.querySelector('div.poll'); return p ? +p.dataset.poll : 0; }));
  ok(JSON.stringify(moved) === '[1,2,3,4,5,6]', 'все 6 опросов в своих слотах: ' + moved);
  ok(await page.evaluate(() => document.querySelectorAll('div.poll').length === 6), 'опросы не клонированы (6 шт.)');
  ok(await page.evaluate(() => [...document.querySelectorAll('.cgl-empty')].every(e => e.hidden)), 'заглушка «Опрос появится…» скрыта, когда опрос на месте');
  ok((await active(page)) === 'nom-1|cgl-tab-1', 'по умолчанию открыта номинация 1');
  ok(await count(page) === '0', 'бюллетень: 0 из 6');
  const nums = await page.$$eval('.cgl-no', e => e.map(x => x.textContent));
  ok(nums.length === 34 && nums[0] === '№ 01' && nums[33] === '№ 34', 'стартовые номера № 01–№ 34');
  ok(await page.$$eval('.cgl-soon', e => e.length) === 4, 'метка «Страница готовится» у 4 практик без ссылки');
  ok(await page.$$eval('a.cgl-pr', e => e.every(a => a.target === '_blank' && a.rel === 'noopener' && a.href.startsWith('https://kb.severstal.com/pages/viewpage.action?pageId='))), 'ссылки практик: короткие, target=_blank, rel=noopener');

  console.log('Вкладки: мышь и клавиатура');
  await page.click('#cgl-tab-3');
  ok((await active(page)) === 'nom-3|cgl-tab-3', 'клик по вкладке 3');
  ok(await page.$$eval('.cgl-panel', e => e.filter(x => x.hidden).length) === 5, 'остальные панели скрыты (hidden), но в DOM');
  await page.focus('#cgl-tab-3');
  await page.keyboard.press('ArrowDown');
  ok((await active(page)) === 'nom-4|cgl-tab-4' && await page.evaluate(() => document.activeElement.id) === 'cgl-tab-4', '↓ — фокус и выбор на вкладке 4');
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp');
  ok((await active(page)) === 'nom-2|cgl-tab-2', '↑↑ — вкладка 2');
  await page.keyboard.press('End');
  ok((await active(page)) === 'nom-6|cgl-tab-6', 'End — вкладка 6');
  await page.click('#nom-6 [data-go="1"]');
  ok((await active(page)) === 'nom-1|cgl-tab-1', '«Следующая» с 6-й — по кругу на 1-ю');
  await page.click('#nom-1 [data-go="-1"]');
  ok((await active(page)) === 'nom-6|cgl-tab-6', '«Предыдущая» с 1-й — на 6-ю');
  await page.click('.cgl-sl[data-k="4"]');
  ok((await active(page)) === 'nom-4|cgl-tab-4', 'клик по подписи шкалы открывает номинацию');
  await page.click('.cgl-seg[data-k="5"]');
  ok((await active(page)) === 'nom-5|cgl-tab-5', 'клик по сегменту шкалы открывает номинацию');

  console.log('Голосование и бюллетень');
  await vote(page, 1, 2);
  await vote(page, 6, 0);
  ok(await count(page) === '2', 'голос в двух номинациях → «2 из 6»');
  ok(await page.getAttribute('.cgl-scale', 'aria-label') === 'Голос отдан в 2 из 6 номинаций', 'aria-label шкалы');
  const badges = await page.$$eval('.cgl-mi-v', e => e.map(x => !x.hidden));
  ok(JSON.stringify(badges) === '[true,false,false,false,false,true]', 'галочки «голос» в меню у 1 и 6');
  const segs = await page.$$eval('.cgl-seg', e => e.map(x => x.className));
  ok(segs[0].includes('is-v') && segs[5].includes('is-v') && segs.filter(c => c.includes('is-v')).length === 2, 'сегменты 1 и 6 заполнены');
  ok(await page.$eval('.cgl-seg.is-v', e => getComputedStyle(e).backgroundColor) === 'rgb(23, 122, 132)', 'цвет заполненного сегмента #177A84');
  // переголосование
  await page.click('#cgl-tab-1');
  await page.click('.cgl-slot[data-slot="1"] [data-change]');
  await page.waitForTimeout(150);
  ok(await count(page) === '1', 'во время переголосования форма активна → номинация временно без отметки');
  ok(await page.$eval('#nom-1 .cgl-slot', s => s.closest('.cgl-panel').id) === 'nom-1', 'опрос остался в своём слоте');
  await page.locator('.cgl-slot[data-slot="1"] label').nth(4).click();
  await page.click('.cgl-slot[data-slot="1"] input[type=submit]');
  await page.waitForTimeout(150);
  ok(await count(page) === '2', 'после переголосования снова «2 из 6»');
  ok(await page.$$eval('.cgl-slot[data-slot="1"] table.poll-results .poll-bar > span', e => e.length) === 8, 'результаты оформлены полосами');
  ok(await page.$eval('.cgl-slot .poll-bar > span', e => getComputedStyle(e).backgroundColor) === 'rgb(23, 122, 132)', 'полоса результата #177A84');

  console.log('Повторный запуск скрипта');
  await page.evaluate(() => {
    const src = [...document.scripts].find(s => s.textContent.includes('var POLL_SEL')).textContent;
    const s = document.createElement('script'); s.textContent = src; document.body.appendChild(s);
  });
  await page.waitForTimeout(150);
  ok(await page.$$eval('.cgl-mi', e => e.length) === 6 && await page.$$eval('div.poll', e => e.length) === 6 && await count(page) === '2', 'ничего не задвоилось и не сломалось');

  console.log('Таймер');
  const caps = await page.$$eval('.cgl-cd-cap', e => e.map(x => x.textContent));
  ok(caps.length === 3 && /^(день|дня|дней)$/.test(caps[0]) && /^(минута|минуты|минут)$/.test(caps[2]), 'три ячейки (дни, часы, минуты), подписи склоняются: ' + caps.join(', '));
  ok(errs.length === 0, 'нет ошибок в консоли' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();

  console.log('Якорь и стартовая номинация');
  ({page, ctx, errs} = await open(browser, '#nom-3'));
  ok((await active(page)) === 'nom-3|cgl-tab-3', 'адрес #nom-3 открывает номинацию 3');
  await page.evaluate(() => { location.hash = '#nom-5'; });
  await page.waitForTimeout(150);
  ok((await active(page)) === 'nom-5|cgl-tab-5', 'смена якоря на #nom-5');
  await ctx.close();
  ({page, ctx, errs} = await open(browser, '?voted=1,2'));
  ok((await active(page)) === 'nom-3|cgl-tab-3' && await count(page) === '2', 'голоса в 1 и 2 → открыта первая без голоса (3)');
  await ctx.close();
  ({page, ctx, errs} = await open(browser, '?voted=1,2,3,4,5,6'));
  ok((await active(page)) === 'nom-1|cgl-tab-1' && await count(page) === '6', 'все голоса отданы → открыта первая');
  await ctx.close();

  console.log('Таймер: раз в минуту');
  ({page, ctx, errs} = await open(browser, '', {clock: new Date('2026-12-17T17:58:30+03:00')}));
  const m1 = await page.$$eval('.cgl-cd-num', e => e.map(x => x.textContent).join(':'));
  ok(m1 === '01:00:02', 'за 1 д 0 ч 1 мин 30 с показывает 01:00:02 (минуты округляются вверх): ' + m1);
  await page.clock.runFor(29000);
  ok(await page.$$eval('.cgl-cd-num', e => e.map(x => x.textContent).join(':')) === m1, 'внутри минуты страница ничего не обновляет');
  await page.clock.runFor(2000);
  const m2 = await page.$$eval('.cgl-cd-num', e => e.map(x => x.textContent).join(':'));
  ok(m2 === '01:00:01', 'на смене минуты значение обновилось: ' + m2);
  await page.clock.runFor(60000);
  ok(await page.$$eval('.cgl-cd-num', e => e.map(x => x.textContent).join(':')) === '01:00:00', 'через минуту — 01:00:00');
  ok(await page.$$eval('.cgl-cd-num', e => e.every(x => getComputedStyle(x).animationName === 'none')), 'анимации цифр нет');
  ok(errs.length === 0, 'нет ошибок в консоли');
  await ctx.close();

  console.log('Окончание голосования');
  ({page, ctx, errs} = await open(browser, '', {clock: new Date('2026-12-18T18:00:05+03:00')}));
  ok(await page.$eval('[data-cgl-done]', e => !e.hidden && e.textContent === 'Голосование завершено') && await page.$eval('[data-cgl-cd]', e => e.hidden), 'после DEADLINE — «Голосование завершено»');
  await ctx.close();

  console.log('Reduced motion');
  ({page, ctx, errs} = await open(browser, '', {ctx: {reducedMotion: 'reduce'}}));
  ok(await page.$eval('.cgl-seg', e => getComputedStyle(e).transitionDuration) === '0s', 'переходы отключены');
  await ctx.close();

  console.log('Пустая страница без опросов');
  ({page, ctx, errs} = await open(browser));
  await page.evaluate(() => { document.querySelectorAll('.cgl-slot').forEach(s => s.innerHTML = ''); });
  await page.waitForTimeout(150);
  ok(await count(page) === '0' && await page.$eval('#nom-1 .cgl-empty', e => !e.hidden), 'без опросов: «0 из 6» и тихая строка-заглушка');
  ok(errs.length === 0, 'нет ошибок в консоли');
  await ctx.close();

  for (const w of [1100, 640]) {
    console.log(`Ширина контейнера ${w}`);
    ({page, ctx, errs} = await open(browser, `?w=${w}`, {ctx: {viewport: {width: w + 80, height: 900}}}));
    const g = await page.evaluate(() => {
      const root = document.querySelector('.cgl'), rr = root.getBoundingClientRect();
      const over = [...root.querySelectorAll('*')].filter(e => {
        if (e.closest('[hidden]') || e.closest('.cgl-glow,.cgl-tracks')) return false;
        const r = e.getBoundingClientRect(); return r.width && (r.right > rr.right + 0.5 || r.left < rr.left - 0.5);
      }).map(e => e.className.baseVal !== undefined ? 'svg' : e.className);
      const box = s => document.querySelector(s).getBoundingClientRect();
      const darks = [...root.querySelectorAll('*')].filter(e => {
        const cs = getComputedStyle(e); return cs.backgroundColor === 'rgb(11, 58, 71)' && e.getBoundingClientRect().height > 100;
      }).length;
      const cells = [...document.querySelectorAll('.cgl-cd-cell')].map(c => Math.round(c.getBoundingClientRect().top));
      const small = [...root.querySelectorAll('a[href],button')].filter(e => !e.closest('[hidden]') && e.getBoundingClientRect().height < 44 && !e.classList.contains('cgl-pr')).map(e => e.textContent);
      const g0 = document.querySelector('.cgl-glow').getBoundingClientRect(), cx = g0.left + g0.width / 2, cy = g0.top + g0.height / 2, R = g0.width / 2;
      let glow = 0, glowCell = 0;
      const at = e => { const r = e.getBoundingClientRect(); const x = Math.max(r.left, Math.min(cx, r.right)), y = Math.max(r.top, Math.min(cy, r.bottom));
        return .55 * Math.max(0, 1 - Math.hypot(x - cx, y - cy) / R); };
      root.querySelectorAll('.cgl-cd-cap').forEach(e => { glowCell = Math.max(glowCell, at(e)); });
      root.querySelectorAll('.cgl-lead,.cgl-cd-label,.cgl-stats span').forEach(e => {
        const r = e.getBoundingClientRect(); if (!r.width) return;
        const x = Math.max(r.left, Math.min(cx, r.right)), y = Math.max(r.top, Math.min(cy, r.bottom));
        glow = Math.max(glow, .55 * Math.max(0, 1 - Math.hypot(x - cx, y - cy) / R));
      });
      return {glow, glowCell, width: Math.round(rr.width), over, darks, cellsRow: new Set(cells).size === 1,
        heroStack: box('.cgl-hero-side').top > box('.cgl-hero-main').bottom - 1,
        menuAbove: box('.cgl-menu').bottom <= box('.cgl-panels').top + 1, small};
    });
    ok(g.width === w, `ширина блока ${g.width}`);
    ok(g.over.length === 0, 'ничего не вылезает за край' + (g.over.length ? ': ' + g.over.slice(0, 5).join(', ') : ''));
    ok(g.darks === 1, 'одна тёмная карточка (шапка)');
    ok(g.glowCell <= .30, `свечение под подписями в ячейках таймера ${(g.glowCell * 100).toFixed(0)}% ≤ 30%`);
    ok(g.glow <= .45, `свечение под светлым текстом ${(g.glow * 100).toFixed(0)}% ≤ 45%`);
    ok(g.cellsRow, 'таймер: 3 ячейки в ряд');
    ok(g.small.length === 0, 'интерактивные элементы ≥ 44 px' + (g.small.length ? ': ' + g.small.join(', ') : ''));
    if (w === 640) { ok(g.heroStack, 'шапка в столбик'); ok(g.menuAbove, 'меню номинаций над контентом'); }
    else { ok(!g.heroStack, 'шапка в две колонки'); ok(!g.menuAbove, 'меню слева от контента'); }
    ok(errs.length === 0, 'нет ошибок в консоли');
    await ctx.close();
  }

  await browser.close();
  console.log(fails ? `\nПровалено: ${fails}` : '\nВсе проверки пройдены');
  process.exit(fails ? 1 : 0);
})();
