// Снимок страницы «Голосование»: колонка 1100 px, полная высота, голоса в номинациях 1 и 6, открыта номинация 1.
//   node tools/shot_golosovanie.js
const {chromium} = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '../chempionat-golosovanie-final/preview/index.html');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({viewport: {width: 1180, height: 900}, deviceScaleFactor: 1});
  await p.goto(URL + '?w=1100');
  for (const k of [1, 6]) {
    await p.click(`#cgl-tab-${k}`);
    await p.locator(`.cgl-slot[data-slot="${k}"] label`).nth(k === 1 ? 2 : 0).click();
    await p.click(`.cgl-slot[data-slot="${k}"] input[type=submit]`);
  }
  await p.click('#cgl-tab-1');
  await p.evaluate(() => document.activeElement.blur());
  await p.mouse.move(0, 0);
  await p.waitForFunction(() => document.querySelector('.cgl-bg-img').classList.contains('is-on'));
  await p.waitForTimeout(600);
  const out = path.resolve(__dirname, '../chempionat-golosovanie-final/screens/golosovanie.png');
  require('fs').mkdirSync(path.dirname(out), {recursive: true});
  await (await p.$('.cgl')).screenshot({path: out});
  console.log('screens/golosovanie.png готов');
  // Шапка без вложения: только размытая заглушка
  const p2 = await b.newPage({viewport: {width: 1180, height: 900}, deviceScaleFactor: 1});
  await p2.goto(URL + '?w=1100&nobg=1');
  await p2.waitForTimeout(600);
  await (await p2.$('.cgl-hero')).screenshot({path: path.resolve(__dirname, '../chempionat-golosovanie-final/screens/shapka-fallback.png')});
  console.log('screens/shapka-fallback.png готов');
  await b.close();
})();
