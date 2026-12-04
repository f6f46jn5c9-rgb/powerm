#!/usr/bin/env python3
"""Аудит макросов стартовой страницы СМ («Лагуна»).

  python3 tools/audit_startovaya_sm.py

* размер каждого макроса <= 38 КБ;
* нет внешних URL, кроме kb.severstal.com и allforms.severstal.com (и mailto:);
* нет эмодзи и градиентного текста (background-clip:text / text-fill-color);
* контраст пар цветов текста и фона >= 4.5:1 (статические пары из токенов; градиенты — замер
  по пикселям в reports/startovaya-sm-check.json, его делает tools/check_startovaya_sm.js);
* все ссылки дословно совпадают с эталоном из задания (tools/startovaya-sm/etalon_*.html).
Итог — reports/startovaya-sm-audit.json.
"""
import json
import pathlib
import re
import sys

R = pathlib.Path(__file__).resolve().parent.parent
OUT = R / 'startovaya-sm-final'
ET = R / 'tools/startovaya-sm'
FILES = ['01_shapka', '02_knopki', '03_katalog', '04_novye-praktiki', '04b_novye-praktiki-metki', '05_kuratory']
LIMIT = 38 * 1024
ALLOWED = ('kb.severstal.com', 'allforms.severstal.com')
# Ссылки, которых нет в эталоне 6.4 (там демо и href="#"), но которые по заданию 3.4 берутся из текущего макроса.
FROM_OLD_MACRO = {'https://kb.severstal.com/spaces/BSS/pages/161546386/%D0%A1%D0%9C'}

EMOJI = re.compile('[\U0001F000-\U0001FAFF☀-➿⬀-⯿️]')
URL = re.compile(r"https?://[^\s'\"<>)]+")


def lum(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def ratio(a, b):
    x, y = sorted([lum(a), lum(b)], reverse=True)
    return (x + 0.05) / (y + 0.05)


# (текст, фон, где). Для градиентов — самая светлая точка градиента под текстом.
PAIRS = [
    ('#0E2A33', '#FFFFFF', 'ink: заголовки, названия на белом'),
    ('#0E2A33', '#F0F8F7', 'ink на p50 (край градиента карточек)'),
    ('#46616C', '#FFFFFF', 'ink-2: подписи на белом'),
    ('#46616C', '#F0F8F7', 'ink-2 на p50 (светлая кнопка, кураторы)'),
    ('#5E7784', '#FFFFFF', 'ink-3: даты, диагностика на белом'),
    ('#46616C', '#F0F8F7', 'ink-2: даты в карточке новых практик (p50 -> белый)'),
    ('#12626F', '#FFFFFF', 'p700: ссылки, e-mail, номера'),
    ('#12626F', '#F0F8F7', 'p700 на p50'),
    ('#12626F', '#DFF2EF', 'p700: номер в метке (p100)'),
    ('#FFFFFF', '#12626F', 'белый на p700 («Все практики →», конец метки «Новое»)'),
    ('#FFFFFF', '#177A84', 'белый на p600 (самая светлая точка: кнопка «Поделиться», начало «Новое»)'),
    ('#F0F8F7', '#177A84', 'подпись кнопки «Поделиться» на p600'),
    ('#FFFFFF', '#d6406f', 'справочно: угол ягодного градиента, текст там не стоит (см. замер)', 'info'),
    ('#FBE3EC', '#d6406f', 'справочно: угол ягодного градиента, текст там не стоит (см. замер)', 'info'),
    ('#4A5560', '#E3E6EA', 'только превью: заглушка нативного поиска'),
]


def main():
    rep = {'sizes': {}, 'external_urls': [], 'emoji': [], 'gradient_text': [], 'pairs': [], 'measured': [], 'links': {}}
    ok = True
    for n in FILES:
        t = (OUT / f'{n}.html').read_text('utf-8')
        size = len(t.encode('utf-8'))
        rep['sizes'][n] = size
        ok &= size <= LIMIT
        for u in URL.findall(t):
            host = re.match(r'https?://([^/]+)', u).group(1)
            if host not in ALLOWED:
                rep['external_urls'].append([n, u])
        if EMOJI.search(t):
            rep['emoji'].append(n)
        if re.search(r'background-clip:\s*text|text-fill-color', t):
            rep['gradient_text'].append(n)
        # ссылки: дословно как в эталоне
        if not (ET / f'etalon_{n}.html').exists():  # 04b — вариант вне эталона: ссылка только «Все практики →» из текущего макроса
            e = ''
        else:
            e = (ET / f'etalon_{n}.html').read_text('utf-8')
        got, want = set(URL.findall(t)) | set(re.findall(r"mailto:[^\"']+", t)), set(URL.findall(e)) | set(re.findall(r"mailto:[^\"']+", e))
        # каталог: ссылки собираются из K + путь — сравниваем пути
        got |= {'K+' + p for p in re.findall(r"K\+'([^']+)'", t)}
        want |= {'K+' + p for p in re.findall(r"K\+'([^']+)'", e)}
        missing, extra = sorted(want - got), sorted(got - want - FROM_OLD_MACRO)
        rep['links'][n] = {'count': len(want), 'missing': missing, 'extra': extra}
        ok &= not missing and not extra
    ok &= not rep['external_urls'] and not rep['emoji'] and not rep['gradient_text']
    for fg, bg, where, *flag in PAIRS:
        r = round(ratio(fg, bg), 2)
        info = bool(flag)
        rep['pairs'].append({'text': fg, 'bg': bg, 'ratio': r, 'where': where, 'ok': r >= 4.5 or info, 'info': info})
        ok &= r >= 4.5 or info
    chk = R / 'reports/startovaya-sm-check.json'
    if chk.exists():
        c = json.loads(chk.read_text())
        worst = {}
        for w, x in c['widths'].items():
            for m in x['contrast']:
                if m['sel'] not in worst or m['ratio'] < worst[m['sel']]['ratio']:
                    worst[m['sel']] = dict(m, width=int(w))
        rep['measured'] = sorted(worst.values(), key=lambda m: m['ratio'])
        ok &= all(m['ratio'] >= 4.5 for m in rep['measured'])
    else:
        print('нет reports/startovaya-sm-check.json — сначала node tools/check_startovaya_sm.js')
        ok = False
    rep['ok'] = bool(ok)
    (R / 'reports/startovaya-sm-audit.json').write_text(json.dumps(rep, ensure_ascii=False, indent=1), 'utf-8')
    for n, s in rep['sizes'].items():
        print(f'{n}.html  {s / 1024:.1f} КБ', '' if s <= LIMIT else 'ПРЕВЫШЕН')
    print('внешние URL:', rep['external_urls'] or 'нет', '| эмодзи:', rep['emoji'] or 'нет', '| градиентный текст:', rep['gradient_text'] or 'нет')
    for n, l in rep['links'].items():
        print(f'ссылки {n}: эталон {l["count"]}, нет {l["missing"]}, лишние {l["extra"]}')
    for p in rep['pairs']:
        print(f'{p["ratio"]:>5}  {p["text"]} / {p["bg"]}  {p["where"]}')
    for m in rep['measured']:
        print(f'{m["ratio"]:>5}  замер {m["sel"]} «{m["label"]}» фон {m["bg"]} @{m["width"]}')
    print('АУДИТ: OK' if ok else 'АУДИТ: ЕСТЬ ЗАМЕЧАНИЯ')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
