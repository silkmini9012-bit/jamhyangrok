#!/usr/bin/env python3
"""Bundle index.html + css + js into one self-contained html file."""
import os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
css = open(os.path.join(ROOT, 'style.css'), encoding='utf-8').read()
js = []
for f in ['js/sfx.js', 'js/data.js', 'js/game.js']:
    js.append(open(os.path.join(ROOT, f), encoding='utf-8').read())

import base64
img = os.path.join(ROOT, 'assets/title.jpg')
if os.path.exists(img):
    b64 = base64.b64encode(open(img, 'rb').read()).decode()
    css = css.replace("url(assets/title.jpg)", "url(data:image/jpeg;base64," + b64 + ")")
html = html.replace('<link rel="stylesheet" href="style.css?v=4">', '<style>\n' + css + '\n</style>')
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + css + '\n</style>')
block = '<script>\n' + '\n</script>\n<script>\n'.join(js) + '\n</script>'
html = re.sub(r'<script src="js/sfx.js"></script>\s*<script src="js/data.js"></script>\s*<script src="js/game.js"></script>', block, html)

out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'dist', 'echo-ritual.html')
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w', encoding='utf-8').write(html)
print('bundled ->', out, round(len(html)/1024, 1), 'KB')
