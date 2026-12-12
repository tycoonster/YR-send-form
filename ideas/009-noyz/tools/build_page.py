"""Assemble concepts.html from the parts in src/ and inline the asset blob.

Usage: python3 build_page.py <src-dir> <assets> <out.html>

<assets> is either the JSON written by pack_assets.py, or an already built
page: then the blob is taken from between its ASSETS markers, so the page can
be rebuilt after a text or code change without the original photos.

The scripts are joined in the order listed in <src-dir>/order.txt, one file
name per line. Without that file, the order of the concepts page is used.
"""
import os
import sys

SRC, ASSETS, OUT = sys.argv[1:4]
A0, A1 = '/*ASSETS*/', '/*END*/'


def rd(name):
    return open(f'{SRC}/{name}', encoding='utf-8').read()


assets = open(ASSETS, encoding='utf-8').read()
if ASSETS.endswith('.html'):
    assets = assets[assets.index(A0) + len(A0):assets.index(A1)]
order = f'{SRC}/order.txt'
names = rd('order.txt').split() if os.path.exists(order) else ['core.js', 'c1.js', 'c4.js', 'c7.js', 'c8.js', 'c9.js', 'c10.js']
js = '\n'.join(rd(n) for n in names)
assert '</script' not in js.lower() and '</script' not in assets.lower()
html = (rd('head.html') + rd('body.html')
        + '<script>\nconst A = ' + A0 + assets + A1 + ';\n</script>\n<script>\n' + js + '\n</script>\n</body>\n</html>\n')
open(OUT, 'w', encoding='utf-8').write(html)
print('built', OUT, len(html) // 1024, 'KB')
