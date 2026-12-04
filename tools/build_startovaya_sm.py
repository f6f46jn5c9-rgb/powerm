#!/usr/bin/env python3
"""Сборка стартовой страницы Базы успешных практик СМ в стиле «Лагуна».

  python3 tools/make_white_logo.py      # один раз: белый прозрачный логотип -> src/startovaya-sm/logo-white.b64
  python3 tools/build_startovaya_sm.py

* src/startovaya-sm/0N_*.html -> startovaya-sm-final/0N_*.html (самодостаточные HTML-макросы:
  <style> + разметка + <script>; CSS без комментариев и лишних пробелов);
* подстановки: белый логотип (base64 PNG), фото кураторов (data-URI из текущего макроса src/05-curators.html);
* startovaya-sm-final/preview/index.html — колонка 1100 px, 5 макросов, 2 заглушки нативных поисков,
  фото шапки — заглушка preview/hero-zaglushka.jpg через HERO_URL, подменный ответ REST (6 демо-записей);
* проверка: каждый макрос <= 38 КБ.
"""
import pathlib
import re
import sys

from PIL import Image, ImageDraw, ImageFont

R = pathlib.Path(__file__).resolve().parent.parent
SRC = R / 'src/startovaya-sm'
OUT = R / 'startovaya-sm-final'
LIMIT = 38 * 1024
FILES = ['01_shapka', '02_knopki', '03_katalog', '04_novye-praktiki', '04b_novye-praktiki-metki', '05_kuratory']

# Подгонка строки шапки под высоту букв логотипа (единицы cqi). Замер — tools/check_startovaya_sm.js.
HERO = {'TXT_H': '4.17', 'TITLE_FS': '2.75', 'SUB_FS': '1.5'}
# Начало градиента метки «Новое» (эталон #22949A; см. README — контраст).
CHIP_C1 = '#177A84'


def min_css(css):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    css = re.sub(r'\s+', ' ', css)
    css = re.sub(r'\s*([{};,>])\s*', r'\1', css)
    css = re.sub(r'(?<=[{;]):\s*', ':', css)
    css = css.replace(' !important', '!important').replace(';}', '}')
    return css.strip()


def build(name, subs):
    t = (SRC / f'{name}.html').read_text('utf-8')
    for k, v in subs.items():
        t = t.replace('%%' + k + '%%', v)
    left = re.findall(r'%%[A-Z0-9_]+%%', t)
    if left:
        sys.exit(f'{name}: не подставлено {left}')
    t = re.sub(r'<style>(.*?)</style>', lambda m: '<style>\n' + min_css(m.group(1)) + '\n</style>', t, flags=re.S)
    return t.strip() + '\n'


def hero_stub(path):
    """Нейтральная заглушка фото шапки 1920×1280: тёмно-серый градиент и подпись в углу."""
    w, h = 1920, 1280
    im = Image.new('RGB', (w, h))
    px = im.load()
    for y in range(h):
        for x in range(0, w):
            v = int(92 - 50 * (y / h) - 18 * (x / w))
            px[x, y] = (v, v + 2, v + 4)
    d = ImageDraw.Draw(im)
    try:
        f = ImageFont.truetype('DejaVuSans.ttf', 34)
    except OSError:
        f = ImageFont.load_default()
    d.text((w - 560, 40), 'фото: u-pulta-turbiny.jpg', fill=(205, 210, 214), font=f)
    im.save(path, 'JPEG', quality=82)


PREVIEW_HEAD = '''<!DOCTYPE html>
<html lang="ru"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Превью: стартовая страница СМ («Лагуна»)</title>
<style>
body{margin:0;background:#fff;font-family:Inter,Arial,sans-serif}
.pv-col{max-width:1100px;margin:0 auto;padding:24px 20px 64px;display:flex;flex-direction:column;gap:32px}
.pv-ph{background:#e3e6ea;color:#4a5560;border-radius:10px;padding:14px;text-align:center;font-size:14px}
</style>
<script>
/* ТОЛЬКО ДЛЯ ПРЕВЬЮ. Ширина колонки: ?w=860. Ошибка REST: ?rest=fail. Пустой ответ: ?rest=empty. */
(function(){
  var q=new URLSearchParams(location.search), w=q.get('w');
  if(w) document.documentElement.style.setProperty('--pv-w', w+'px');
  var mode=q.get('rest')||'ok', DAY=864e5, now=Date.now();
  var demo=[['Демо-практика 1: стандартизация рабочего места',2],['Демо-практика 2: визуальное управление на участке',6],
    ['Демо-практика 3: сокращение времени переналадки',20],['Демо-практика 4: цифровой журнал смены',28],
    ['Демо-практика 5: наставничество для новых сотрудников',35],['Демо-практика 6: единый реестр замечаний',44]];
  window.fetch=function(url){
    if(String(url).indexOf('/rest/api/content/search')<0) return Promise.reject(new Error('preview'));
    return new Promise(function(res){ setTimeout(function(){
      if(mode==='fail') return res(new Response('{}',{status:500}));
      var results=mode==='empty'?[]:demo.map(function(d,i){return {title:d[0],_links:{webui:'/spaces/BSS/pages/'+(100+i)},history:{createdDate:new Date(now-d[1]*DAY).toISOString()}};});
      res(new Response(JSON.stringify({results:results,_links:{base:'https://kb.severstal.com'}}),{status:200,headers:{'Content-Type':'application/json'}}));
    },300); });
  };
})();
</script>
<style>.pv-col{max-width:var(--pv-w,1100px)}</style>
</head><body><main class="pv-col">
'''


# Нативный макрос «Содержимое по меткам» (разметка Confluence DC) — только для превью варианта 04b.
CBL_TITLES = ['Применение приспособления для безопасного выравнивания труб перед резкой',
              'Предупреждение производственного травматизма на основе анализа опасных событий других предприятий',
              'База знаний для дирекции закупок на платформе Confluence', 'Инструментарий цеха',
              'Внедрение макроса «Сборщик данных» в Excel', 'Анализ TEEPa для отслеживания эффективности работы оборудования',
              'Конструктор стандартов рабочих мест, надписей, табличек',
              'RPA-автоматизация учета ТМЦ в SAP для модели закупочного самообслуживания (функция закупок)', 'Конструктор СОП',
              'Эффективная переналадка: стандартизация для повышения точности и совместимости', 'Памятка мастера "Охрана труда"',
              'Безопасность как культура, а не контроль', 'БССМ: Управление проектами', 'Сбыт и сервис: Орг. эффективность',
              'Сбыт и сервис: Бюджеты']


def metki_preview(macro):
    """preview/metki.html: нативный макрос «Содержимое по меткам» + HTML-макрос 04b сразу после него."""
    import html as H
    lis = ''.join(f'<li><div><span class="icon aui-icon content-type-page" title="Страница">Страница:</span></div>'
                  f'<div class="details"><a href="/pages/viewpage.action?pageId={1000 + i}">{H.escape(t)}</a>'
                  f'<div class="label-details"><ul class="label-list"><li class="aui-label"><a class="aui-label-split-main" href="/label/BSS/силовые_машины" rel="tag">силовые_машины</a></li></ul></div></div></li>'
                  for i, t in enumerate(CBL_TITLES))
    native = f'<div class="conf-macro output-block" data-macro-name="contentbylabel"><ul class="content-by-label">{lis}</ul></div>'
    page = ('<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>Превью: новые практики из «Содержимого по меткам»</title><style>body{margin:0;background:#fff;font-family:Arial,sans-serif}'
            '.pv-col{max-width:1100px;margin:0 auto;padding:24px 20px 64px}'
            '.content-by-label{font-size:14px;color:#172b4d}.content-by-label .label-details{display:none}</style></head><body><main class="pv-col">\n'
            + native + '\n' + macro + '</main></body></html>\n')
    (OUT / 'preview/metki.html').write_text(page, 'utf-8')
    print('preview/metki.html:', len(page.encode()), 'Б')


def main():
    logo = (SRC / 'logo-white.b64').read_text().strip()
    p1 = (SRC / 'p1.datauri').read_text().strip()
    p2 = (SRC / 'p2.datauri').read_text().strip()
    new_style = re.search(r'<style>(.*?)</style>', (SRC / '04_novye-praktiki.html').read_text('utf-8'), re.S).group(1)
    subs = dict(HERO, NEW_STYLE=new_style.replace('%%CHIP_C1%%', CHIP_C1), LOGO_W=logo, P1=p1, P2=p2, CHIP_C1=CHIP_C1, HERO_URL='')
    (OUT / 'preview').mkdir(parents=True, exist_ok=True)
    parts, bad = {}, False
    for n in FILES:
        t = build(n, subs)
        (OUT / f'{n}.html').write_text(t, 'utf-8')
        size = len(t.encode('utf-8'))
        ok = size <= LIMIT
        bad |= not ok
        print(f'{n}.html: {size} Б ({size / 1024:.1f} КБ){"" if ok else "  ПРЕВЫШЕН ЛИМИТ 38 КБ"}')
        parts[n] = t
    # превью: фото шапки — заглушка через HERO_URL
    hero_stub(OUT / 'preview/hero-zaglushka.jpg')
    parts['01_shapka'] = parts['01_shapka'].replace("HERO_URL:''", "HERO_URL:'hero-zaglushka.jpg'")
    ph = lambda s: f'<div class="pv-ph">{s}</div>'
    body = [parts['01_shapka'], ph('[нативный макрос] Поиск по базе Силовых машин'), ph('[нативный макрос] Поиск по базе Севергрупп'),
            parts['02_knopki'], parts['03_katalog'], parts['04_novye-praktiki'], parts['05_kuratory']]
    html = PREVIEW_HEAD + '\n'.join(f'<div class="pv-m">\n{b}</div>' for b in body) + '\n</main></body></html>\n'
    (OUT / 'preview/index.html').write_text(html, 'utf-8')
    print('preview/index.html:', len(html.encode()), 'Б')
    metki_preview(parts['04b_novye-praktiki-metki'])
    if bad:
        sys.exit(1)


if __name__ == '__main__':
    main()
