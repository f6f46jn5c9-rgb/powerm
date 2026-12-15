#!/usr/bin/env python3
"""Аудит макроса «Голосование»: размер, внешние URL, эмодзи, запреты, контраст пар цветов «Лагуны».

  python3 tools/audit_golosovanie.py   (печатает отчёт; код выхода 1 при нарушении)
"""
import pathlib
import re
import sys

R = pathlib.Path(__file__).resolve().parent.parent
OUT = R / 'chempionat-golosovanie-final'
LIMIT = 38 * 1024
KB = 'https://kb.severstal.com/pages/viewpage.action?pageId='
bad = 0


def ok(cond, msg):
    global bad
    print(('  OK   ' if cond else '  FAIL ') + msg)
    if not cond:
        bad += 1


def lum(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def blend(fg, a, bg):
    f = [int(fg[i:i + 2], 16) for i in (1, 3, 5)]
    b = [int(bg[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(a * x + (1 - a) * y):02X}' for x, y in zip(f, b))


def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


macros = sorted(OUT.glob('0*_golosovanie_macro-*.html'))
print('Размер макросов')
for m in macros:
    s = m.read_bytes()
    ok(len(s) <= LIMIT, f'{m.name}: {len(s)} Б = {len(s) / 1024:.1f} КБ (≤ 38 КБ)')

for m in macros:
    t = m.read_text('utf-8')
    print(f'Содержимое {m.name}')
    urls = re.findall(r'https?://[^\s\'"<>)]+', t)
    ext = [u for u in urls if not u.startswith(KB)]
    ok(not ext, f'внешних URL нет (кроме ссылок на практики: {len([u for u in urls if u.startswith(KB)])})' + (f': {ext}' if ext else ''))
    emoji = re.findall('[\U0001F000-\U0001FAFF☀-➿⬀-⯿️]', t)
    ok(not emoji, 'эмодзи нет' + (f': {emoji}' if emoji else ''))
    for word, pat in [('localStorage/sessionStorage', r'localStorage|sessionStorage'), ('position:fixed', r'position:\s*fixed'),
                      ('100vh', r'100vh'), ('@import и url() в CSS', r'@import|url\((?!"\'\+BG_LQIP)'), ('<html>/<head>/<body>', r'<(html|head|body)\b'),
                      ('text-shadow (кроме сброса)', r'text-shadow:(?!none)'), ('градиентный текст', r'background-clip:\s*text'),
                      ]:
        ok(not re.search(pat, t), f'нет {word}')
    imgs = re.findall(r'<img\b[^>]*>', t)
    ok(len(imgs) == 1 and 'alt=""' in imgs[0] and 'src=' not in imgs[0], 'единственный <img> — фон шапки, alt="", адрес вложения строит скрипт')
    ok(re.search(r"var BG_FILE='chempionat-bg\.jpg'", t) and re.search(r"var BG_LQIP='data:image/jpeg;base64,", t), 'константы BG_FILE и BG_LQIP в настройках')
    lq = len(re.search(r"var BG_LQIP='([^']*)'", t).group(1))
    ok(lq < 1024, f'заглушка BG_LQIP {lq} Б (< 1 КБ); фото в макрос не встроено')
    css = re.search(r'<style>(.*?)</style>', t, re.S).group(1)
    sels = re.findall(r'(?:^|})([^{}@]+)\{', css)
    glob = [s for s in sels for x in re.split(r',(?![^()]*\))', s) if x.strip() and not x.strip().startswith('.cgl') and not re.match(r'^(from|to|[\d.]+%)$', x.strip())]
    ok(not glob, 'все селекторы под .cgl' + (f': {glob[:3]}' if glob else ''))
    ok(t.count('class="cgl-hero"') == 1, 'одна тёмная карточка (.cgl-hero)')

print('Контраст (WCAG, ≥ 4.5:1)')
W, G, S2, P100, P50 = '#FFFFFF', '#EEF3F5', '#F6F9FA', '#DFF2EF', '#F0F8F7'
D = '#0B3A47'
pairs = [
    ('ink на surface', '#0E2A33', W), ('ink на ground', '#0E2A33', G), ('ink на surface-2', '#0E2A33', S2),
    ('ink-2 на ground', '#46616C', G), ('ink-2 на surface', '#46616C', W), ('ink-2 на surface-2', '#46616C', S2),
    ('ink-2 на petrol-50 (hover вкладки)', '#46616C', P50), ('ink-2 на petrol-100 (номер активной номинации)', '#46616C', P100),
    ('ink-3 на surface', '#5E7784', W), ('ink на petrol-100 (активный пункт)', '#0E2A33', P100), ('ink на petrol-50', '#0E2A33', P50),
    ('petrol-700 на surface (номер шага, hover ссылки)', '#12626F', W), ('petrol-700 на ground (номер шага)', '#12626F', G),
    ('petrol-900 на surface (стартовый номер)', D, W),
    ('белый на petrol-900 (активная вкладка, кнопка)', W, D),
    # шапка: текст поверх фото проверяется по пикселям в tools/check_golosovanie.js; здесь — заглушка без фото
    ('белый на заглушке #041A1F', W, '#041A1F'), ('#D3E4E8 на заглушке #041A1F', '#D3E4E8', '#041A1F'),
    ('белый на petrol-800 (hover кнопки)', W, '#0E4D5B'),
    ('petrol-900 на белом (кнопка на шапке)', D, W), ('petrol-900 на petrol-100 (hover кнопки)', D, P100),
    ('success на success-bg', '#17704A', '#E3F4EC'), ('success на surface (галочка шкалы)', '#17704A', W),
    ('warning на warning-bg', '#8A5A10', '#FBF1DE'),
    ('petrol-700 на petrol-50 (кнопка «Описание» при наведении, номер блока)', '#12626F', P50),
    ('белый на petrol-700 (номер блока голосования)', W, '#12626F'), ('белый на success (номер блока после голоса)', W, '#17704A'),
    ('ink на petrol-100 (вариант опроса при наведении)', '#0E2A33', P100),
]
for name, fg, bg in pairs:
    r = ratio(fg, bg)
    ok(r >= 4.5, f'{name}: {fg} / {bg} = {r:.2f}')
# декоративное (не текст): фокус-кольцо на белом и на шапке — правило 3:1 для неконстантных элементов
for name, fg, bg in [('фокус-кольцо #86CFC8 на petrol-900', '#86CFC8', D)]:
    r = ratio(fg, bg)
    ok(r >= 3, f'{name} (не текст, ≥ 3:1) = {r:.2f}')

print('\nНарушений: %d' % bad if bad else '\nАудит пройден')
sys.exit(1 if bad else 0)
