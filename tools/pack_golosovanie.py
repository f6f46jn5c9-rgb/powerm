#!/usr/bin/env python3
"""README.txt (с текстами опросов из данных макроса) и архив chempionat-golosovanie-all.zip."""
import pathlib
import zipfile

R = pathlib.Path(__file__).resolve().parent.parent
OUT = R / 'chempionat-golosovanie-final'
T = R / 'tools'
readme = (T / 'readme_golosovanie_head.txt').read_text('utf-8') + \
    ''.join('  ' + l + '\n' if l and not l.startswith('Опрос') else l + '\n'
            for l in (T / 'golosovanie_polls.txt').read_text('utf-8').splitlines()) + '\n' + \
    (T / 'readme_golosovanie_tail.txt').read_text('utf-8')
readme = readme.replace('\n    № ', '\n  № ')
(OUT / 'README.txt').write_text(readme.replace('\n', '\r\n'), 'utf-8-sig')
z = OUT / 'chempionat-golosovanie-all.zip'
files = ['01_golosovanie_macro-A.html', 'README.txt', 'chempionat-bg.jpg', 'preview/index.html',
         'preview/chempionat-bg-preview.jpg', 'screens/golosovanie.png', 'screens/shapka-fallback.png']
with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as f:
    for n in files:
        f.write(OUT / n, 'chempionat-golosovanie-final/' + n)
print(z.relative_to(R), z.stat().st_size, 'Б:', ', '.join(files))
