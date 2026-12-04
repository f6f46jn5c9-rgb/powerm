// Проверка варианта 04b (новые практики из нативного макроса «Содержимое по меткам»).
//   node tools/check_startovaya_sm_metki.js
// Случаи: HTML-макрос после нативного, перед нативным, нативного нет; ширины 1100 / 860 / 400.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const OUT = path.resolve(__dirname, '../startovaya-sm-final');
const base = fs.readFileSync(path.join(OUT, 'preview/metki.html'), 'utf8');
const NATIVE = base.match(/<div class="conf-macro[\s\S]*?<\/ul><\/div>/)[0];

(async () => {
  const browser = await chromium.launch();
  let ok = true;
  const fail = m => { ok = false; console.log('FAIL', m); };
  const cases = { after: base, before: base.replace(NATIVE + '\n', '').replace('</main>', NATIVE + '</main>'), none: base.replace(NATIVE, '') };
  for (const [name, html] of Object.entries(cases)) {
    const f = path.join(OUT, `preview/_metki_${name}.html`);
    fs.writeFileSync(f, html);
    for (const w of name === 'after' ? [1100, 860, 400] : [1100]) {
      const page = await browser.newPage({ viewport: { width: w + 40, height: 900 }, deviceScaleFactor: 1 });
      const errors = [];
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', e => errors.push(String(e)));
      await page.goto('file://' + f);
      await page.waitForTimeout(name === 'none' ? 2200 : 300);
      const r = await page.evaluate(() => {
        const n = document.querySelector('ul.content-by-label');
        const box = n && (n.parentElement.style.display === 'none' ? n.parentElement : n);
        return { rows: document.querySelectorAll('.lg-new__row').length, first: (document.querySelector('.lg-new__n') || {}).textContent,
          firstHref: (document.querySelector('.lg-new__row') || {}).getAttribute && document.querySelector('.lg-new__row').getAttribute('href'),
          nativeVisible: !!(n && getComputedStyle(box).display !== 'none' && n.offsetParent),
          empty: !!document.querySelector('.lg-new__empty'), sk: !!document.querySelector('.lg-new__sk'),
          all: !document.querySelector('.lg-new__all').hidden, cols: getComputedStyle(document.querySelector('.lg-new__list')).gridTemplateColumns.split(' ').length,
          overflowX: document.documentElement.scrollWidth > innerWidth };
      });
      console.log(name, w, JSON.stringify(r));
      if (errors.length) fail(`${name} ${w}: ошибки ${errors}`);
      if (name === 'none') { if (!r.empty || r.sk) fail('none: нет заглушки'); }
      else {
        if (r.rows !== 15 || r.nativeVisible || r.sk || !r.all || r.firstHref !== '/pages/viewpage.action?pageId=1000') fail(`${name} ${w}: ${JSON.stringify(r)}`);
        if ((w >= 860 && r.cols !== 2) || (w === 400 && r.cols !== 1)) fail(`${name} ${w}: колонок ${r.cols}`);
      }
      if (r.overflowX) fail(`${name} ${w}: горизонтальная прокрутка`);
      if (name === 'after' && w === 1100) {
        fs.mkdirSync(path.join(OUT, 'screens'), { recursive: true });
        await page.locator('section.lg-new').screenshot({ path: path.join(OUT, 'screens/novye-praktiki-metki.png') });
      }
      await page.close();
    }
    fs.unlinkSync(f);
  }
  await browser.close();
  console.log(ok ? 'OK' : 'ЕСТЬ ЗАМЕЧАНИЯ');
  process.exit(ok ? 0 : 1);
})();
