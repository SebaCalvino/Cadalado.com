# Convierte una fuente (woff2/ttf) al formato typeface JSON que usa FontLoader de three.js.
import json, sys
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
src, dst = sys.argv[1], sys.argv[2]
f = TTFont(src); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
class Pen(BasePen):
    def __init__(s, gs): super().__init__(gs); s.o = []
    def _moveTo(s, p): s.o += ['m', round(p[0]), round(p[1])]
    def _lineTo(s, p): s.o += ['l', round(p[0]), round(p[1])]
    def _qCurveToOne(s, c, p): s.o += ['q', round(p[0]), round(p[1]), round(c[0]), round(c[1])]
    def _curveToOne(s, c1, c2, p): s.o += ['b', round(p[0]), round(p[1]), round(c1[0]), round(c1[1]), round(c2[0]), round(c2[1])]
glyphs = {}
chars = ''.join(chr(c) for c in range(32, 127)) + '¡¿áéíóúñÁÉÍÓÚÑ…·’“”—★♥'
for ch in chars:
    n = cmap.get(ord(ch))
    if not n: continue
    g = gs[n]; pen = Pen(gs); g.draw(pen)
    xs = pen.o
    glyphs[ch] = {'ha': g.width, 'x_min': 0, 'x_max': g.width, 'o': ' '.join(str(v) for v in xs)}
hh = f['hhea']
out = {'glyphs': glyphs, 'familyName': 'Barlow Condensed Black', 'ascender': hh.ascent, 'descender': hh.descent,
       'underlinePosition': -100, 'underlineThickness': 50, 'boundingBox': {'yMin': -300, 'xMin': 0, 'yMax': 1000, 'xMax': 1000},
       'resolution': upm, 'original_font_information': {'format': 0, 'fontFamily': 'Barlow Condensed'}}
json.dump(out, open(dst, 'w'))
print(len(glyphs), 'glifos, upm', upm)
