#!/usr/bin/env python3
"""README.txt и архив startovaya-sm-final/startovaya-sm-all.zip.

  python3 tools/pack_startovaya_sm.py
"""
import pathlib
import zipfile

R = pathlib.Path(__file__).resolve().parent.parent
OUT = R / 'startovaya-sm-final'
readme = (R / 'tools/readme_startovaya_sm.txt').read_text('utf-8')
(OUT / 'README.txt').write_text(readme.replace('\n', '\r\n'), 'utf-8-sig')  # Блокнот Windows
files = ['01_shapka.html', '02_knopki.html', '03_katalog.html', '04_novye-praktiki.html', '04b_novye-praktiki-metki.html', '05_kuratory.html',
         'README.txt', 'preview/index.html', 'preview/hero-zaglushka.jpg', 'preview/metki.html',
         'screens/startovaya-sm.png', 'screens/novye-praktiki-metki.png']
z = OUT / 'startovaya-sm-all.zip'
with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as f:
    for n in files:
        f.write(OUT / n, 'startovaya-sm-final/' + n)
print(z.relative_to(R), z.stat().st_size, 'Б:', ', '.join(files))
