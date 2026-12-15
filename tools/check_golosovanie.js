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
  await page.locator(`${slot} .radio label`).nth(idx).click();
  await page.waitForTimeout(250);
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
  ok(await page.$$eval('.cgl-soon', e => e.length) === 0 && await page.$$eval('a.cgl-pr', e => e.length) === 34, 'все 34 практики со ссылками, меток «Страница готовится» нет');
  ok(await page.$$eval('a.cgl-pr', e => ['601391260','602538058','598705720','602538121'].every(id => e.some(a => a.href.endsWith('pageId=' + id)))), 'новые ссылки № 12, № 13, № 14, № 28 на месте');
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

  console.log('Вид формы опроса');
  await page.click('#cgl-tab-2');
  const fv = await page.evaluate(() => {
    const slot = document.querySelector('.cgl-slot[data-slot="2"]');
    const r = slot.querySelector('div.radio'), inp = r.querySelector('input'), lab = r.querySelector('label');
    const cs = getComputedStyle(r), ci = getComputedStyle(inp);
    return {h: r.getBoundingClientRect().height, border: cs.borderTopColor, radius: cs.borderTopLeftRadius, inpOpacity: ci.opacity,
      inpInside: inp.getBoundingClientRect().left > r.getBoundingClientRect().left, glyph: getComputedStyle(slot.querySelector('.aui-form-glyph')).display,
      labelFill: lab.getBoundingClientRect().right > r.getBoundingClientRect().right - 20};
  });
  ok(fv.h >= 44 && fv.border === 'rgb(220, 229, 233)' && fv.radius === '12px', 'вариант — строка 44+ px, рамка #DCE5E9, скругление 12');
  ok(fv.inpOpacity === '1' && fv.inpInside && fv.glyph === 'none', 'кружок выбора виден внутри строки');
  ok(fv.labelFill, 'подпись занимает всю строку (щелчок в любом месте строки)');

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
  // переголосования нет: ссылка плагина «отменить» убирается вместе со скобками
  await page.click('#cgl-tab-1');
  const uv = await page.evaluate(() => [...document.querySelectorAll('.cgl-slot .poll-uservote')].map(p => p.textContent.replace(/\s+/g, ' ').trim()));
  ok(await page.$$eval('.cgl .reset-votes', e => e.length) === 0, 'ссылки «отменить» на странице нет');
  ok(uv.length === 2 && uv.every(t => /^Вы проголосовали за .+, голос отдан .+ г\.$/.test(t) && !/[()]/.test(t)), 'подпись «Вы проголосовали за …» без пустых скобок: ' + uv[0]);
  ok(await count(page) === '2', 'после уборки ссылки — по-прежнему «2 из 6»');
  ok(await page.$eval('#nom-1 .cgl-slot', s => s.closest('.cgl-panel').id) === 'nom-1', 'опрос остался в своём слоте');
  ok(await page.$eval('#nom-1 .cgl-vote-note', e => e.textContent) === 'Один голос · изменить нельзя · до 25 декабря', 'подпись блока: «изменить нельзя»');
  const blk = await page.evaluate(() => {
    const p1 = document.querySelector('#nom-1'), p2 = document.querySelector('#nom-2');
    return {info: p1.querySelector('.cgl-info h3').textContent, infoP: p1.querySelector('.cgl-info .cgl-bh p').textContent,
      listIn: !!p1.querySelector('.cgl-info .cgl-list'), slotOut: !p1.querySelector('.cgl-info .cgl-slot'),
      open: document.querySelectorAll('a.cgl-pr ~ .cgl-open, .cgl-row-b:has(a.cgl-pr) + .cgl-open').length,
      h1: p1.querySelector('.cgl-vote h3').textContent, v1: p1.querySelector('.cgl-vote').classList.contains('is-v'),
      h2: p2.querySelector('.cgl-vote h3').textContent, v2: p2.querySelector('.cgl-vote').classList.contains('is-v'),
      border: getComputedStyle(p2.querySelector('.cgl-vote')).borderTopColor, bg: getComputedStyle(p2.querySelector('.cgl-vote')).backgroundColor,
      infoBg: getComputedStyle(p1.querySelector('.cgl-info')).backgroundColor};
  });
  ok(blk.info === 'Описания практик' && /Здесь голосовать нельзя/.test(blk.infoP) && blk.listIn && blk.slotOut, 'блок 1 «Описания практик»: список со ссылками, опроса внутри нет, «Здесь голосовать нельзя»');
  ok(blk.open === 34, 'у каждой из 34 практик метка «Описание» со значком перехода');
  ok(blk.h2 === 'Оставьте ваш голос здесь' && !blk.v2 && blk.border === 'rgb(23, 122, 132)' && blk.bg === 'rgb(240, 248, 247)' && blk.infoBg === 'rgba(0, 0, 0, 0)', 'блок 2 до голоса: «Оставьте ваш голос здесь», цветная рамка и фон (блок 1 без фона)');
  ok(blk.h1 === 'Ваш голос учтён' && blk.v1, 'блок 2 после голоса: «Ваш голос учтён», зелёная отметка');
  ok(await page.$eval('.cgl-steps li:nth-child(3)', e => /Выбирайте внимательно/.test(e.textContent) && !/можно изменить/.test(e.textContent)), 'шаг 03 без обещания переголосовать');
  const pr = await page.evaluate(() => {
    const slot = document.querySelector('.cgl-slot[data-slot="1"]'), sr = slot.getBoundingClientRect();
    const bars = [...slot.querySelectorAll('.poll-bar')], opt = [...slot.querySelectorAll('.poll-option')];
    const td = slot.querySelector('td.poll-options'), tw = td.clientWidth - 28;
    const full = bars.find(b => b.dataset.percentage === '100%');
    return {n: bars.length, color: getComputedStyle(full).backgroundColor, fullW: Math.round(full.getBoundingClientRect().width), tw: Math.round(tw),
      clipped: opt.filter(o => o.scrollWidth > o.clientWidth + 1 || o.scrollHeight > o.clientHeight + 1).length,
      wrapsInside: [...slot.querySelectorAll('*')].every(e => e.getBoundingClientRect().right <= sr.right + 0.5),
      scroll: [...slot.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible').length,
      thead: getComputedStyle(slot.querySelector('thead')).display,
      cols: [...slot.querySelector('tbody tr').children].map(c => c.className).join(' '),
      radioVisible: null};
  });
  ok(pr.n === 8 && pr.color === 'rgb(23, 122, 132)', 'полосы результатов #177A84 (поверх цветов плагина)');
  ok(Math.abs(pr.fullW - pr.tw) <= 1, `полоса 100% = ширине дорожки (${pr.fullW} / ${pr.tw})`);
  ok(pr.clipped === 0, 'названия вариантов в результатах не обрезаются');
  ok(pr.wrapsInside && pr.scroll === 0, 'нет горизонтальной прокрутки, всё внутри блока');
  ok(pr.thead === 'none', 'строка сортировки скрыта');
  ok(pr.cols === 'poll-options poll-percentages poll-votes', 'три колонки: вариант, проценты, голоса');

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
  ({page, ctx, errs} = await open(browser, '', {clock: new Date('2026-12-24T23:58:29+03:00')}));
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
  ({page, ctx, errs} = await open(browser, '?voted=1', {clock: new Date('2026-12-26T00:00:05+03:00')}));
  const cl = await page.evaluate(() => ({h1: document.querySelector('#cgl-h1').textContent, bot: document.querySelector('.cgl-hero-bot').hidden,
    forms: [...document.querySelectorAll('.cgl-slot form')].map(f => getComputedStyle(f).display), res: getComputedStyle(document.querySelector('.cgl-slot table.poll-results')).display,
    note: document.querySelector('#nom-2 .cgl-vote-note').textContent, vh: [...document.querySelectorAll('.cgl-vote h3')].map(e => e.textContent)}));
  ok(cl.vh.length === 6 && cl.vh.every(t => t === 'Результаты голосования'), 'заголовок блока голосования после окончания: «Результаты голосования»');
  ok(cl.h1 === 'Голосование завершено' && cl.bot, 'после 25.12 23:59 — заголовок «Голосование завершено», таймер убран');
  ok(cl.forms.length === 5 && cl.forms.every(d => d === 'none') && cl.res === 'table', 'варианты для выбора скрыты, результаты у проголосовавших видны');
  ok(cl.note === 'Голосование завершено', 'подпись блока опроса: «Голосование завершено»');
  await ctx.close();
  ({page, ctx, errs} = await open(browser, '', {clock: new Date('2026-12-25T23:58:00+03:00')}));
  ok(await page.$eval('#cgl-h1', e => e.textContent) === 'Голосование открыто' && await page.$$eval('.cgl-cd-num', e => e.map(x => x.textContent).join(':')) === '00:00:02', '25.12 в 23:58 голосование ещё открыто, осталось 2 минуты');
  await ctx.close();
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

  console.log('Фон шапки');
  ({page, ctx, errs} = await open(browser));
  await page.waitForTimeout(600);
  const bg = await page.evaluate(() => {
    const img = document.querySelector('.cgl-bg-img'), box = document.querySelector('[data-cgl-bg]');
    return {on: img.classList.contains('is-on'), loaded: img.complete && img.naturalWidth, op: getComputedStyle(img).opacity,
      lqip: /^url\("data:image\/jpeg;base64,/.test(box.style.backgroundImage), fit: getComputedStyle(img).objectFit, pos: getComputedStyle(img).objectPosition,
      alt: img.getAttribute('alt'), hid: img.getAttribute('aria-hidden')};
  });
  ok(bg.lqip, 'размытая заглушка подставлена сразу');
  ok(bg.loaded > 0 && bg.on && bg.op === '1', 'фото загрузилось и проявилось (opacity 1)');
  ok(bg.fit === 'cover' && bg.pos === '50% 85%' && bg.alt === '' && bg.hid === 'true', 'object-fit cover, center 85%, alt="" aria-hidden');
  ok(await page.$eval('.cgl-bg-img', e => getComputedStyle(e).transitionDuration) === '0.4s', 'проявление 400 мс');
  ok(errs.length === 0, 'нет ошибок в консоли');
  await ctx.close();
  ({page, ctx, errs} = await open(browser, '?nobg=1'));
  await page.waitForTimeout(400);
  const nb = await page.evaluate(() => {
    const img = document.querySelector('.cgl-bg-img'), box = document.querySelector('[data-cgl-bg]');
    return {on: img.classList.contains('is-on'), op: getComputedStyle(img).opacity, lqip: box.style.backgroundImage.length > 100,
      bgc: getComputedStyle(document.querySelector('.cgl-hero')).backgroundColor};
  });
  ok(!nb.on && nb.op === '0' && nb.lqip && nb.bgc === 'rgb(4, 26, 31)', 'без вложения: остаётся заглушка на #041A1F');
  const nonNet = errs.filter(e => !/Failed to load resource/.test(e));
  ok(nonNet.length === 0, 'без вложения: ошибок нет, кроме сетевой (' + (errs.length - nonNet.length) + ' сетевая)');
  const crNo = await heroContrast(page), minNo = Math.min(...Object.values(crNo));
  ok(minNo >= 4.5, `без вложения текст читается: худший контраст на заглушке ${minNo}`);
  await ctx.close();
  ({page, ctx, errs} = await open(browser, '', {ctx: {reducedMotion: 'reduce'}}));
  await page.waitForTimeout(300);
  ok(await page.$eval('.cgl-bg-img', e => getComputedStyle(e).transitionDuration === '0s' && getComputedStyle(e).opacity === '1'), 'reduced motion: фото появляется сразу');
  await ctx.close();

  // Контраст текста шапки по пикселям: текст скрыт, снимок шапки с фото и затемнением, самый светлый пиксель под каждой строкой.
  async function heroContrast(page) {
    await page.addStyleTag({content: '.cgl-hero *{-webkit-text-fill-color:transparent!important;caret-color:transparent!important}'});
    await page.mouse.move(0, 0);
    await page.waitForTimeout(500);
    const hero = await page.$('.cgl-hero');
    const hb = await hero.boundingBox();
    const shot = (await hero.screenshot()).toString('base64');
    const items = await page.evaluate(() => {
      const hr = document.querySelector('.cgl-hero').getBoundingClientRect(), out = [];
      const add = (sel, color) => document.querySelectorAll(sel).forEach(e => {
        if (e.closest('[hidden]')) return;
        const r = document.createRange(); r.selectNodeContents(e);
        [...r.getClientRects()].forEach(b => { if (b.width > 1) out.push({sel, color, x: b.left - hr.left, y: b.top - hr.top, w: b.width, h: b.height}); });
      });
      add('.cgl-tag', '#FFFFFF'); add('.cgl-stats', '#D3E4E8'); add('.cgl-hero h1', '#FFFFFF'); add('.cgl-lead', '#D3E4E8');
      add('.cgl-cd-label', '#D3E4E8'); add('.cgl-cd-num', '#FFFFFF'); add('.cgl-cd-cap', '#D3E4E8');
      return out;
    });
    const p2 = await page.context().newPage();
    const res = await p2.evaluate(async ({shot, items, scale}) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + shot; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      const L = (r, gg, b) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b);
      const hex = h => L(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16));
      const worst = {};
      for (const it of items) {
        const x = Math.max(0, Math.floor(it.x * scale)), y = Math.max(0, Math.floor(it.y * scale));
        const w = Math.min(c.width - x, Math.ceil(it.w * scale)), h = Math.min(c.height - y, Math.ceil(it.h * scale));
        if (w <= 0 || h <= 0) continue;
        const d = g.getImageData(x, y, w, h).data; let mx = 0;
        for (let i = 0; i < d.length; i += 4) mx = Math.max(mx, L(d[i], d[i + 1], d[i + 2]));
        const lt = hex(it.color), cr = (Math.max(lt, mx) + 0.05) / (Math.min(lt, mx) + 0.05);
        if (!worst[it.sel] || cr < worst[it.sel]) worst[it.sel] = +cr.toFixed(2);
      }
      return worst;
    }, {shot, items, scale: 1});
    await p2.close();
    return res;
  }

  for (const w of [1100, 640]) {
    console.log(`Ширина контейнера ${w}`);
    ({page, ctx, errs} = await open(browser, `?w=${w}`, {ctx: {viewport: {width: w + 80, height: 900}}}));
    await page.waitForTimeout(500);
    const g = await page.evaluate(() => {
      const root = document.querySelector('.cgl'), rr = root.getBoundingClientRect();
      const over = [...root.querySelectorAll('*')].filter(e => {
        if (e.closest('[hidden]') || e.closest('.cgl-bg')) return false;
        const r = e.getBoundingClientRect(); return r.width && (r.right > rr.right + 0.5 || r.left < rr.left - 0.5);
      }).map(e => e.className.baseVal !== undefined ? 'svg' : e.className);
      const box = s => document.querySelector(s).getBoundingClientRect();
      const darks = [...root.querySelectorAll('*')].filter(e => {
        const cs = getComputedStyle(e); return /^rgb\((4, 26, 31|11, 58, 71)\)$/.test(cs.backgroundColor) && e.getBoundingClientRect().height > 100 && !e.parentElement.closest('.cgl-hero');
      }).length;
      const cells = [...document.querySelectorAll('.cgl-cd-cell')].map(c => c.getBoundingClientRect());
      const small = [...root.querySelectorAll('a[href],button')].filter(e => !e.closest('[hidden]') && e.getBoundingClientRect().height < 44 && !e.classList.contains('cgl-pr')).map(e => e.textContent);
      const hero = box('.cgl-hero'), st = box('.cgl-stats'), tag = box('.cgl-tag'), col = box('.cgl-hero-col');
      const shade = getComputedStyle(document.querySelector('.cgl-shade')).backgroundImage;
      return {width: Math.round(rr.width), over, darks, small, heroH: Math.round(hero.height),
        cellsRow: new Set(cells.map(c => Math.round(c.top))).size === 1, cellW: Math.round(cells[0].width),
        statsCorner: Math.round(hero.right - st.right) === 48 && Math.round(st.top - hero.top) === 48,
        statsUnderTag: st.top >= tag.bottom, colW: Math.round(col.width), shadeGrad: /linear-gradient/.test(shade),
        objPos: getComputedStyle(document.querySelector('.cgl-bg-img')).objectPosition,
        menuAbove: box('.cgl-menu').bottom <= box('.cgl-panels').top + 1};
    });
    ok(g.width === w, `ширина блока ${g.width}`);
    ok(g.over.length === 0, 'ничего не вылезает за край' + (g.over.length ? ': ' + g.over.slice(0, 5).join(', ') : ''));
    ok(g.darks === 1, 'одна тёмная карточка (шапка)');
    ok(g.cellsRow, 'таймер: 3 ячейки в ряд');
    ok(g.small.length === 0, 'интерактивные элементы ≥ 44 px' + (g.small.length ? ': ' + g.small.join(', ') : ''));
    if (w === 640) {
      ok(g.heroH >= 460, `высота шапки ${g.heroH} (auto, ≥ 460)`);
      ok(g.statsUnderTag && !g.statsCorner, 'цифры итогов в потоке под меткой');
      ok(!g.shadeGrad && g.objPos === '78% 85%', 'затемнение во всю ширину, фото сдвинуто 78% 85%');
      ok(g.menuAbove, 'меню номинаций над контентом');
    } else {
      ok(g.heroH === 500, `высота шапки ${g.heroH} = 500`);
      ok(g.statsCorner, 'цифры итогов в правом верхнем углу (48/48)');
      ok(g.colW === 640 && g.shadeGrad, 'колонка 640, градиентное затемнение');
      ok(g.cellW === 84, `ячейка таймера ${g.cellW} px`);
      ok(!g.menuAbove, 'меню слева от контента');
    }
    ok(errs.length === 0, 'нет ошибок в консоли');
    for (const [name, src] of [['превью-фото', null], ['полное фото 1672×941', '../chempionat-bg.jpg']]) {
      if (src) { await page.evaluate(s => { const i = document.querySelector('.cgl-bg-img'); i.classList.remove('is-on'); i.onload = () => i.classList.add('is-on'); i.src = s; }, src); await page.waitForTimeout(500); }
      const cr = await heroContrast(page);
      const min = Math.min(...Object.values(cr));
      ok(min >= 4.5, `контраст текста шапки (${name}), худшее ${min}: ` + Object.entries(cr).map(([k, v]) => k + ' ' + v).join(', '));
    }
    await ctx.close();
  }

  await browser.close();
  console.log(fails ? `\nПровалено: ${fails}` : '\nВсе проверки пройдены');
  process.exit(fails ? 1 : 0);
})();
