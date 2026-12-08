#!/usr/bin/env python3
"""Сборка страницы «Голосование» (Чемпионат лучших практик БС СМ 2026, «Лагуна»).

  python3 tools/build_golosovanie.py

* src/golosovanie/golosovanie.{css,html,js} -> один самодостаточный HTML-макрос
  chempionat-golosovanie-final/01_golosovanie_macro-A.html (<style> + разметка + <script>);
  CSS: без комментариев, !important у всех объявлений вне @keyframes, ужатые пробелы;
* предпросмотр chempionat-golosovanie-final/preview/index.html: макрос + 6 фиктивных опросов div.poll;
* tools/golosovanie_polls.txt — тексты вариантов для 6 нативных опросов (из данных скрипта);
* проверка размера макроса <= 38 КБ.
"""
import html
import json
import pathlib
import re
import sys

R = pathlib.Path(__file__).resolve().parent.parent
SRC = R / 'src/golosovanie'
OUT = R / 'chempionat-golosovanie-final'
LIMIT = 38 * 1024
KEYSEL = re.compile(r'^\s*(from|to|[\d.]+%)(\s*,\s*(from|to|[\d.]+%))*\s*$')


SAFE_TAGS = ('div', 'span', 'svg', 'section', 'b')


def safe_classes(*sources):
    """Классы, которые стоят только на div/span/svg/section/b: такие элементы Confluence не стилизует,
    поэтому их правилам !important не нужен (экономия размера). Остальным (a, p, h1–h3, button, ol, li…) — нужен."""
    on = {}
    for src in sources:
        for tag, cls in re.findall(r'<(\w+)[^>]*?class="([^"]*)"', src):
            for c in cls.split():
                on.setdefault(c, set()).add(tag.lower())
    return {c for c, tags in on.items() if tags <= set(SAFE_TAGS)}


def subject_safe(sel, safe):
    sel = sel.strip()
    last = re.split(r'[\s>+~]+', sel)[-1]
    if '::' in last or not last.startswith('.'):
        return False
    return any(c in safe for c in re.findall(r'\.([\w-]+)', last))


def build_css(text, safe=frozenset()):
    text = re.sub(r'/\*.*?\*/', '', text, flags=re.S)

    def fix(m):
        sel, body = m.group(1), m.group(2)
        if KEYSEL.match(sel.split('}')[-1].split('{')[-1]):
            return m.group(0)
        decls = [d.strip() for d in body.split(';') if d.strip()]
        sels = [x for x in re.sub(r'\s+', ' ', sel).split(',') if x.strip()]
        need = not all(subject_safe(x, safe) for x in sels)
        out = []
        for d in decls:
            if need and '!important' not in d and not d.startswith('--'):  # переменные на корне Confluence не трогает
                d += '!important'
            out.append(d)
        return sel + '{' + ';'.join(out) + '}'

    text = re.sub(r'([^{}]*)\{([^{}]*)\}', fix, text)
    text = re.sub(r'\s+', ' ', text)
    text = re.sub(r'\s*([{};,])\s*', r'\1', text)
    text = re.sub(r':\s+', ':', text)  # после двоеточия; пробел ПЕРЕД двоеточием сохраняется (.cgl :focus-visible)
    text = text.replace(' !important', '!important')
    return text.strip()


def build_html(text):
    return '\n'.join(line.strip() for line in text.strip().splitlines() if line.strip())


def nominations(js):
    """Достать данные NOMS из скрипта (источник правды — сам макрос)."""
    block = re.search(r'var NOMS=\[(.*?)\n\];', js, re.S).group(1)
    noms = []
    for m in re.finditer(r"\{t:'([^']*)',s:'([^']*)',p:\[(.*?\])\]\}", block, re.S):
        items = re.findall(r"\['([^']*)','([^']*)','([^']*)'\]", m.group(3))
        noms.append({'t': m.group(1), 's': m.group(2), 'p': items})
    return noms


def polls_text(noms):
    lines, n = [], 0
    for i, nm in enumerate(noms, 1):
        lines.append(f'Опрос {i} — «{nm["t"]}»:')
        for p in nm['p']:
            n += 1
            lines.append(f'  № {n:02d} {p[0]}')
        lines.append('')
    return '\n'.join(lines).rstrip() + '\n'


PREVIEW = '''<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Предпросмотр — Голосование · Чемпионат лучших практик 2026</title>
<style>
/* Имитация окружения Confluence: эти стили намеренно «мешают» макросу. */
body{margin:0;background:#fff;font:14px/20px Arial,sans-serif;color:#172b4d}
.pv-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:12px 20px;background:#f4f5f7;border-bottom:1px solid #dfe1e6;font:13px Arial,sans-serif}
.pv-bar button{padding:6px 12px;border:1px solid #c1c7d0;border-radius:3px;background:#fff;cursor:pointer}
.pv-bar button[aria-pressed=true]{background:#0052cc;color:#fff;border-color:#0052cc}
.pv-page{padding:24px 20px 60px}
#main-content{margin:0 auto;width:1100px;max-width:100%}
.wiki-content h1{font-size:24px;color:#172b4d;margin:30px 0 10px}
.wiki-content h2{font-size:20px;color:#172b4d;margin:24px 0 8px}
.wiki-content h3{font-size:16px;margin:20px 0 6px}
.wiki-content p{margin:10px 0}
.wiki-content a{color:#0052cc;text-decoration:underline}
.wiki-content ol,.wiki-content ul{margin:10px 0;padding-left:40px}
.wiki-content table{border-collapse:collapse;margin:10px 0}
.wiki-content th,.wiki-content td{border:1px solid #c1c7d0;padding:7px 10px}
.wiki-content button,.wiki-content input[type=submit]{font:14px Arial,sans-serif;padding:4px 10px;border-radius:3px;border:1px solid #c1c7d0;background:#f4f5f7}
.wiki-content label{font-weight:bold;display:inline}
.polls-macro{overflow-x:auto}
.poll-results{min-width:640px;table-layout:fixed}
.poll-results td{white-space:nowrap}
.poll-option{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;height:16px;position:relative;z-index:1}
.poll-bar{position:absolute;top:0;left:0;height:100%;opacity:.25}
.bar-color-1{background:#d04437}.bar-color-2{background:#f6c342}.bar-color-3{background:#59afe1}.bar-color-4{background:#8eb021}.bar-color-5{background:#654982}
.aui .radio{position:relative;padding-left:20px}
.aui .radio input.radio{position:absolute;left:0;opacity:0}
.aui-form-glyph{display:inline-block;width:14px;height:14px;border:1px solid #999;border-radius:50%}
.pv-note{margin:24px auto 0;width:1100px;max-width:100%;font:13px Arial,sans-serif;color:#5e6c84}
</style>
</head>
<body>
<div class="pv-bar">
<b>Предпросмотр</b>
<span>Ширина колонки:</span>
<button type="button" data-w="1100" aria-pressed="true">1100</button>
<button type="button" data-w="640" aria-pressed="false">640</button>
<button type="button" data-w="375" aria-pressed="false">375</button>
<span>?nobg=1 — шапка без вложения (заглушка). Опросы ниже — фиктивные (только для проверки); на странице Confluence это нативные макросы.</span>
</div>
<div class="pv-page">
<div id="main-content" class="wiki-content">
<div class="conf-macro output-block" data-macro-name="html">
__MACRO__
</div>
<p><br></p>
__POLLS__
</div>
</div>
<script>
/* Переключатель ширины колонки */
(function(){
  var mc=document.getElementById('main-content');
  var bs=document.querySelectorAll('.pv-bar [data-w]');
  function set(w){mc.style.width=w+'px';for(var i=0;i<bs.length;i++)bs[i].setAttribute('aria-pressed',bs[i].getAttribute('data-w')==w?'true':'false');}
  for(var i=0;i<bs.length;i++)bs[i].addEventListener('click',function(){set(this.getAttribute('data-w'));});
  var m=/[?&]w=(\\d+)/.exec(location.search);if(m)set(m[1]);
})();
/* Фиктивные опросы в разметке плагина Polls for Confluence (Simplenia), как на kb.severstal.com:
   form.poll-form > fieldset > div.radio (input + span.aui-form-glyph + label); щелчок по варианту сразу голосует ->
   table.poll-results (thead с сортировкой) + p.poll-uservote с ссылкой «отменить» (a.reset-votes) -> снова форма.
   ?voted=1,6 — открыть страницу так, будто в этих номинациях голос уже отдан. */
(function(){
  var DATA=__DATA__;
  var pre=(/[?&]voted=([\\d,]+)/.exec(location.search)||[])[1];
  pre=pre?pre.split(',').map(Number):[];
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  Array.prototype.forEach.call(document.querySelectorAll('div.poll[data-poll]'),function(poll){
    var k=+poll.getAttribute('data-poll'),opts=DATA[k-1].opts;
    var choice=pre.indexOf(k)>=0?0:-1;
    function form(){
      poll.innerHTML='<form action="#" method="post" class="aui poll-form" autocomplete="off"><input type="hidden" name="atl_token" value="x"><input type="hidden" name="pollGuid" value="g'+k+'"><fieldset class="group">'+
        opts.map(function(o,i){var id='option-'+k+'-'+i;return '<div class="radio"><input class="radio" type="radio" id="'+id+'" name="optionGuid" value="'+i+'"><span class="aui-form-glyph"></span><label for="'+id+'">'+esc(o)+'</label></div>';}).join('')+
        '</fieldset></form>';
      poll.querySelector('fieldset').addEventListener('change',function(e){choice=+e.target.value;setTimeout(results,80);});
    }
    function results(){
      var c=opts.map(function(_,i){return i===choice?1:0;});
      var th='<th><div class="tablesorter-header-inner"><button class="headerButton"></button></div></th>';
      poll.innerHTML='<table class="poll-results tablesorter tablesorter-default" role="grid"><thead><tr class="tablesorter-headerRow">'+th+th+
        '<th><div class="tablesorter-header-inner"><button class="headerButton"></button><button id="sort-button" class="aui-button aui-button-subtle poll-sort-button"><div class="poll-sort-icon"></div></button></div></th></tr></thead><tbody>'+
        opts.map(function(o,i){var pc=c[i]*100;
          return '<tr role="row"><td class="poll-options"><div class="poll-bar bar-color-'+(i+1)+'" data-percentage="'+pc+'%" style="width: '+pc+'%;"></div><div class="poll-option" title="'+esc(o)+'">'+esc(o)+'</div></td>'+
            '<td class="poll-percentages">'+pc+'%</td><td class="poll-votes">'+c[i]+'&nbsp;'+(c[i]===1?'голос':'голосов')+'</td></tr>';}).join('')+
        '</tbody></table><p class="poll-uservote">Вы проголосовали за <em><strong>'+esc(opts[choice])+'</strong></em>, голос отдан вторник, 8 декабря 2026 г. (<a class="reset-votes" href="'+location.href.split('#')[0]+'#">отменить</a>)</p>';
      poll.querySelector('.reset-votes').addEventListener('click',function(e){e.preventDefault();choice=-1;form();});
    }
    if(choice>=0)results();else form();
  });
})();
</script>
</body>
</html>
'''


def main():
    markup = build_html((SRC / 'golosovanie.html').read_text('utf-8'))
    js0 = (SRC / 'golosovanie.js').read_text('utf-8')
    css = build_css((SRC / 'golosovanie.css').read_text('utf-8'), safe_classes(markup, js0))
    js = '\n'.join(l.strip() for l in js0.strip().splitlines())
    # После блока «НАСТРОЙКИ» (он остаётся с комментариями) служебные комментарии-строки не нужны в макросе
    head, sep, tail = js.partition('/* ========================================================= */')
    tail = '\n'.join(l for l in tail.splitlines() if l and not re.match(r'^(//|/\*.*\*/$)', l))
    js = head + sep + '\n' + tail
    macro = f'<style>{css}</style>\n{markup}\n<script>\n{js}\n</script>\n'
    OUT.mkdir(exist_ok=True)
    (OUT / 'preview').mkdir(exist_ok=True)
    mpath = OUT / '01_golosovanie_macro-A.html'
    mpath.write_text(macro, 'utf-8')
    size = len(macro.encode('utf-8'))

    noms = nominations(js)
    assert len(noms) == 6, len(noms)
    data, n = [], 0
    for nm in noms:
        opts = []
        for p in nm['p']:
            n += 1
            opts.append(f'№ {n:02d} {p[0]}')
        data.append({'title': nm['t'], 'opts': opts})
    assert n == 34, n
    polls = '\n<p>&nbsp;</p>\n'.join(
        f'<div class="polls-macro polls-content adg choice-poll conf-macro output-block" data-poll-guid="g{i}" data-hasbody="false" data-macro-name="polls"><div class="poll" data-poll="{i}"></div></div>'
        for i in range(1, 7))
    # В предпросмотре вместо вложения Confluence — превью-фото рядом с index.html; ?nobg=1 — вложения нет (заглушка)
    pv_macro, k = re.subn(r"var src=id\?[^\n]*", "var src=/[?&]nobg/.test(location.search)?'chempionat-bg-missing.jpg':'chempionat-bg-preview.jpg';", macro)
    assert k == 1, 'не найдена строка адреса фона'
    pv = PREVIEW.replace('__MACRO__', pv_macro.strip()).replace('__POLLS__', polls) \
        .replace('__DATA__', json.dumps(data, ensure_ascii=False))
    (OUT / 'preview/index.html').write_text(pv, 'utf-8')
    (R / 'tools/golosovanie_polls.txt').write_text(polls_text(noms), 'utf-8')
    print(f'{mpath.relative_to(R)}: {size} Б = {size / 1024:.1f} КБ (лимит 38 КБ)')
    if size > LIMIT:
        print('ОШИБКА: макрос больше 38 КБ')
        sys.exit(1)


if __name__ == '__main__':
    main()
