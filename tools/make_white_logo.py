#!/usr/bin/env python3
"""Белый прозрачный логотип для шапки «Лагуна» из текущего JPEG-логотипа (tools/logo.b64, 915×112).

  python3 tools/make_white_logo.py

Белый фон -> прозрачность, знак и надпись -> белые. Результат: src/startovaya-sm/logo-white.b64 (PNG 610×74).
"""
import base64, io, pathlib
import numpy as np
from PIL import Image

R = pathlib.Path(__file__).resolve().parent.parent
jpeg_img = Image.open(io.BytesIO(base64.b64decode((R / 'tools/logo.b64').read_text().strip())))
L = np.asarray(jpeg_img.convert('RGB')).astype(float)
a = np.clip(((255 - L.min(axis=2)) - 18) / 122, 0, 1) * 255
out = np.zeros((*a.shape, 4), np.uint8); out[..., :3] = 255; out[..., 3] = a.astype(np.uint8)
png = Image.fromarray(out, 'RGBA').resize((610, 74), Image.LANCZOS)
buf = io.BytesIO(); png.save(buf, 'PNG', optimize=True)
b64 = base64.b64encode(buf.getvalue()).decode()
(R / 'src/startovaya-sm/logo-white.b64').write_text(b64)
print('PNG', png.size, len(buf.getvalue()), 'Б, base64', len(b64), 'Б')
