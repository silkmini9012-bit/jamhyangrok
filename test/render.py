#!/usr/bin/env python3
"""Replay recorded canvas draw ops into a PNG for layout verification."""
import json, sys, re
from PIL import Image, ImageDraw, ImageFont

FONT_PATH = '/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf'
SCALE = 2
W, H = 390, 844
SIZE = (W*SCALE, H*SCALE)

def parse_color(c, alpha=1.0):
    if isinstance(c, dict):
        stops = c.get('stops') or []
        if stops:
            return parse_color(stops[len(stops)//2], alpha)
        return (120, 110, 180, int(60*alpha))
    if not isinstance(c, str):
        return (120, 110, 180, int(60*alpha))
    c = c.strip()
    m = re.match(r'rgba?\(([^)]+)\)', c)
    if m:
        parts = [p.strip() for p in m.group(1).split(',')]
        try:
            r, g, b = [float(parts[i]) for i in range(3)]
            a = float(parts[3]) if len(parts) > 3 else 1.0
            return (int(r), int(g), int(b), int(max(0, min(255, a*255*alpha))))
        except Exception:
            return (120, 110, 180, int(90*alpha))
    if c.startswith('#'):
        h = c[1:]
        if len(h) == 3:
            h = h[0]*2 + h[1]*2 + h[2]*2
        try:
            return (int(h[0:2],16), int(h[2:4],16), int(h[4:6],16), int(255*alpha))
        except Exception:
            return (255, 0, 255, 200)
    named = {'white':(255,255,255),'black':(0,0,0),'red':(255,0,0)}
    if c in named:
        return named[c] + (int(255*alpha),)
    return (160, 160, 175, int(255*alpha))

def font(size):
    try:
        return ImageFont.truetype(FONT_PATH, max(7, int(size*SCALE)))
    except Exception:
        return ImageFont.load_default()

def gradient_rect(img, box, stops):
    x0,y0,x1,y1 = box
    h = max(1, int(y1-y0)); w = max(1, int(x1-x0))
    cols = [parse_color(s) for s in stops]
    strip = Image.new('RGBA', (1, h), (0,0,0,0))
    for yy in range(h):
        t = yy/max(1,h-1) * (len(cols)-1)
        i = min(len(cols)-2, int(t)) if len(cols) > 1 else 0
        f = t - i
        a = cols[i]; b = cols[min(i+1, len(cols)-1)]
        px = tuple(int(a[k] + (b[k]-a[k])*f) for k in range(4))
        strip.putpixel((0,yy), px)
    strip = strip.resize((w,h))
    layer = Image.new('RGBA', SIZE, (0,0,0,0))
    layer.paste(strip, (int(x0), int(y0)))
    return Image.alpha_composite(img, layer)

def main(src, out):
    ops = json.load(open(src))
    base = Image.new('RGBA', SIZE, (6, 8, 15, 255))
    for o in ops:
        a = o.get('a', 1)
        if a is None or a <= 0.01:
            continue
        t = o['t']
        try:
            if t == 'rect':
                box = [o['x']*SCALE, o['y']*SCALE, (o['x']+o['w'])*SCALE, (o['y']+o['h'])*SCALE]
                c = o['c']
                if isinstance(c, dict) and c.get('stops'):
                    if (box[2]-box[0]) > 300*SCALE or (box[3]-box[1]) > 300*SCALE:
                        base = gradient_rect(base, box, c['stops'] if len(c['stops']) > 2 else c['stops'])
                    else:
                        layer = Image.new('RGBA', SIZE, (0,0,0,0))
                        d = ImageDraw.Draw(layer)
                        col = parse_color(c, a)
                        if col[3] > 2:
                            d.rectangle(box, fill=col)
                        base = Image.alpha_composite(base, layer)
                else:
                    col = parse_color(c, a)
                    if col[3] > 2:
                        layer = Image.new('RGBA', SIZE, (0,0,0,0))
                        d = ImageDraw.Draw(layer)
                        d.rectangle(box, fill=col)
                        base = Image.alpha_composite(base, layer)
            elif t in ('poly','line','srect','text'):
                layer = Image.new('RGBA', SIZE, (0,0,0,0))
                d = ImageDraw.Draw(layer)
                if t == 'poly':
                    pts = [(p[0]*SCALE, p[1]*SCALE) for p in o.get('pts',[]) if p and p[0] is not None]
                    if len(pts) > 2:
                        d.polygon(pts, fill=parse_color(o['c'], a))
                elif t == 'line':
                    pts = [(p[0]*SCALE, p[1]*SCALE) for p in o.get('pts',[]) if p and p[0] is not None]
                    if len(pts) > 1:
                        d.line(pts, fill=parse_color(o['c'], a), width=max(1, int(o.get('w2',1)*SCALE)), joint='curve')
                elif t == 'srect':
                    box = [o['x']*SCALE, o['y']*SCALE, (o['x']+o['w'])*SCALE, (o['y']+o['h'])*SCALE]
                    d.rectangle(box, outline=parse_color(o['c'], a), width=max(1,int(o.get('w2',1)*SCALE)))
                elif t == 'text':
                    s = o.get('text','')
                    if not s.strip():
                        raise StopIteration
                    f = font(o.get('size',12))
                    col = parse_color(o['c'], a)
                    align = o.get('align','left')
                    tw = d.textlength(s, font=f)
                    x = o['x']*SCALE; y = o['y']*SCALE
                    if align == 'center': x -= tw/2
                    elif align == 'right': x -= tw
                    d.text((x, y - o.get('size',12)*SCALE*0.80), s, font=f, fill=col)
                base = Image.alpha_composite(base, layer)
        except StopIteration:
            continue
        except Exception as e:
            print('op error', t, e)
    base = base.convert('RGB')
    base.save(out)
    print('saved', out, base.size, len(ops), 'ops')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'test/frame.png')
