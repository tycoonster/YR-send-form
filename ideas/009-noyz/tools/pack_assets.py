"""Pack the demo layers into one JSON blob of data URIs.

Usage: python3 -I pack_assets.py <assets-dir> <photo-dir> <out.json> [hair.json]

hair.json is the one line visitors trace in direction 10: a list of [x, y] photo points
along the long hair line of the 'mom' piece (see hair_line.py).
"""
import base64
import io
import json
import os
import sys

from PIL import Image

AS, IMG, OUT = sys.argv[1:4]


def uri_bytes(b, mime):
    return f'data:{mime};base64,' + base64.b64encode(b).decode()


def uri(path, mime):
    return uri_bytes(open(path, 'rb').read(), mime)


names = ['mom', 'vase', 'rose', 'botanical', 'turtle', 'phoenix']
A = {'img': {}, 'map': {}, 'meta': {}}
for n in names:
    A['map'][n] = uri(f'{AS}/{n}_map.png', 'image/png')
    m = json.load(open(f'{AS}/{n}.json'))
    for k in ('brk', 'step', 'name', 'strokes', 'length'):
        m.pop(k, None)
    if not m.get('pts'):
        m.pop('pts', None)      # shaded pieces without a traced needle path
    A['meta'][n] = m
    p = f'{AS}/{n}_clean.jpg'
    if os.path.exists(p):
        A['img'][n] = uri(p, 'image/jpeg')

# the studio's stamp logo, as black + alpha so CSS can colour it through a mask
im = Image.open(f'{IMG}/2021_06_logo1.png').convert('RGBA').resize((340, 340), Image.LANCZOS)
st = Image.new('RGBA', im.size, (0, 0, 0, 0))
st.putalpha(im.getchannel('A'))
buf = io.BytesIO()
st.quantize(colors=12, method=Image.Quantize.FASTOCTREE).save(buf, 'PNG', optimize=True)
if len(buf.getvalue()) > 90000:
    buf = io.BytesIO()
    st.save(buf, 'PNG', optimize=True)
A['stamp'] = uri_bytes(buf.getvalue(), 'image/png')
print('stamp', len(buf.getvalue()) // 1024, 'KB')

ph = Image.open(f'{IMG}/2021_06_97546936W.jpg').convert('L').resize((432, 540), Image.LANCZOS)
buf = io.BytesIO()
ph.save(buf, 'JPEG', quality=70, optimize=True)
A['noy'] = uri_bytes(buf.getvalue(), 'image/jpeg')
print('photo', len(buf.getvalue()) // 1024, 'KB')

if len(sys.argv) > 4:
    A['hair'] = json.load(open(sys.argv[4]))

s = json.dumps(A, separators=(',', ':'))
open(OUT, 'w').write(s)
print('total', len(s) // 1024, 'KB')
