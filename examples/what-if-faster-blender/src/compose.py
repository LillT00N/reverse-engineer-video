"""Upscales the Blender frames to 1080x1920 and draws the 2D layer (banner, captions with a yellow active word, speech bubbles
at the characters' heads, comic action words, +1 MPH pops, speed lines, progress bar, cut flashes), then encodes with ffmpeg.
python compose.py FRAMES_DIR heads.json out.mp4   (run from src/)"""
import json, math, os, random, subprocess, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
FR, HEADS, OUT = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3]
EV = json.load(open('events.json')); TL = json.load(open('audio/timeline.json')); MK = EV['marks']
W, H, FPS = 1080, 1920, 24
YEL, INK, ORANGE = (255, 210, 63), (22, 17, 13), (240, 127, 42)
def clamp(x, a=0., b=1.): return max(a, min(b, x))
def ss(a, b, x): k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k)
def backout(k): c = 2.2; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2
_F = {}
def mont(size):
    if size not in _F: f = ImageFont.truetype('fonts/Montserrat.ttf', size); f.set_variation_by_name('Black'); _F[size] = f
    return _F[size]
def bang(size):
    k = ('b', size)
    if k not in _F: _F[k] = ImageFont.truetype('fonts/Bangers-Regular.ttf', size)
    return _F[k]
ID = {'K': 'kid', 'SP': 'sp', 'DR': 'dr', 'N1': 'n1', 'X1': 'kid', 'X2': 'x2'}

# caption chunks (1-3 words, break on punctuation)
CH = []
for l in TL['lines']:
    cur = []
    for w in l['words']:
        cur.append(w)
        if w['w'][-1] in '.,?!' or len(cur) >= 3 or len(' '.join(x['w'] for x in cur)) > 14: CH.append(cur); cur = []
    if cur: CH.append(cur)
for i, c in enumerate(CH):
    nx = CH[i + 1] if i + 1 < len(CH) else None
    c_t0 = -1 if i == 0 else c[0]['start'] - .05
    c_t1 = min(nx[0]['start'] - .05, c[-1]['end'] + .9) if nx else c[-1]['end'] + 1.2
    CH[i] = (c_t0, c_t1, c)

def layer_text(txt, font, fill, stroke, sw, shadow=True):
    """text sprite with stroke and a soft drop shadow"""
    bb = font.getbbox(txt, stroke_width=sw); w, h = bb[2] - bb[0] + 20, bb[3] - bb[1] + 24
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if shadow: d.text((10 - bb[0] + 4, 10 - bb[1] + 8), txt, font=font, fill=(0, 0, 0, 140), stroke_width=sw, stroke_fill=(0, 0, 0, 140))
    d.text((10 - bb[0], 10 - bb[1]), txt, font=font, fill=fill, stroke_width=sw, stroke_fill=stroke); return im
def paste_scaled(base, sprite, cx, cy, k, rot=0., alpha=1.):
    if k <= .01: return
    s = sprite.resize((max(1, int(sprite.width * k)), max(1, int(sprite.height * k))), Image.LANCZOS)
    if rot: s = s.rotate(rot, resample=Image.BICUBIC, expand=True)
    if alpha < 1: a = s.getchannel('A').point(lambda v: int(v * alpha)); s.putalpha(a)
    base.alpha_composite(s, (int(cx - s.width / 2), int(cy - s.height / 2)))

def captions(base, t):
    c = next((c for c in CH if c[0] <= t < c[1]), None)
    if not c: return
    t0, t1, words = c; k = 1 if t0 < 0 else backout(clamp((t - t0) / .16)); f = mont(88); sp = 26
    ws = [w['w'].upper() for w in words]; act = [t >= w['start'] - .04 and (i == len(words) - 1 or t < words[i + 1]['start'] - .04) for i, w in enumerate(words)]
    widths = [f.getlength(x) for x in ws]; tot = sum(widths) + sp * (len(ws) - 1)
    lines = [(0, len(ws))] if tot < W - 100 or len(ws) == 1 else [(0, math.ceil(len(ws) / 2)), (math.ceil(len(ws) / 2), len(ws))]
    im = Image.new('RGBA', (W, 260), (0, 0, 0, 0))
    for li, (a, b) in enumerate(lines):
        lw = sum(widths[a:b]) + sp * (b - a - 1); x = (W - lw) / 2; y = 130 + (li - (len(lines) - 1) / 2) * 95
        for i in range(a, b):
            spr = layer_text(ws[i], f, YEL if act[i] else (255, 255, 255), INK, 9); im.alpha_composite(spr, (int(x - 10), int(y - spr.height / 2))); x += widths[i] + sp
    paste_scaled(base, im, W / 2, 1310, k)
def banner(base, t):
    cur, since = EV['banners'][0], 0
    for b in EV['banners']:
        if t >= b[0]: cur, since = b, t - b[0]
    txt = cur[1]; size = 58; f = mont(size)
    while f.getlength(txt) > 860: size -= 2; f = mont(size)
    tw, bh = f.getlength(txt) + 70, 100; im = Image.new('RGBA', (int(tw) + 30, bh + 30), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((12, 16, tw + 12, bh + 16), 26, fill=(0, 0, 0, 90)); d.rounded_rectangle((4, 4, tw + 4, bh + 4), 26, fill=ORANGE, outline=(255, 255, 255), width=6)
    d.text((tw / 2 + 4, bh / 2 + 6), txt, font=f, fill=(255, 255, 255), anchor='mm')
    paste_scaled(base, im, W / 2, 210, 1 if cur[0] == 0 else backout(clamp(since / .3)))
def bubble(base, x, y, txt, age, alpha):
    k = backout(clamp(age / .2)); f = mont(48); tw = f.getlength(txt) + 64; bh = 96
    im = Image.new('RGBA', (int(tw) + 40, bh + 70), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    bx = min(max(x, tw / 2 + 24), W - tw / 2 - 24); by = min(max(y - 110, 360), 1120); tx = min(max(x - bx, -tw / 2 + 40), tw / 2 - 40) + tw / 2 + 10
    for off, col in (((6, 9), (0, 0, 0, 70)), ((0, 0), None)):
        ox, oy = off; poly = [(tx - 18 + ox, bh - 2 + 10 + oy), (tx + (x - bx) * .08 + ox, bh + 46 + oy), (tx + 20 + ox, bh - 2 + 10 + oy)]
        if col: d.rounded_rectangle((10 + ox, 10 + oy, tw + 10 + ox, bh + 10 + oy), 46, fill=col); d.polygon(poly, fill=col)
        else: d.polygon(poly, fill=(255, 255, 255), outline=INK, width=6); d.rounded_rectangle((10, 10, tw + 10, bh + 10), 46, fill=(255, 255, 255), outline=INK, width=6); d.polygon([(p[0], p[1] - 8) for p in poly], fill=(255, 255, 255))
    d.text((tw / 2 + 10, bh / 2 + 12), txt, font=f, fill=INK, anchor='mm')
    paste_scaled(base, im, bx, by + 35, k, alpha=alpha)
def action_words(base, t):
    for t0, t1, txt, x, y, rot in EV['actions']:
        if t < t0 or t > t1 + .15: continue
        k = backout(clamp((t - t0) / .22)) * (1 - clamp((t - t1) / .15)); spr = layer_text(txt, bang(118 if len(txt) <= 12 else 86), YEL, INK, 9)
        paste_scaled(base, spr, W / 2, 470, k, rot=-rot - math.sin((t - t0) * 9) * 1.5)
def plus_ones(base, t, head):
    if not head: return
    for tk in EV['ticks']:
        a = t - tk
        if 0 <= a <= .8: paste_scaled(base, layer_text('+1 MPH', bang(76), YEL, INK, 7), head[0] + 200, head[1] + 60 - a * 170, backout(clamp(a / .15)), alpha=1 - clamp((a - .5) / .3))
def speed_lines(base, t, n, k, col, seed):
    if k <= 0: return
    d = ImageDraw.Draw(base); r = random.Random(seed)
    for i in range(n):
        y = 300 + r.random() * 1350; ln = (140 + r.random() * 360) * k; spd = 1800 + r.random() * 2600; x = W + 300 - ((t * spd + r.random() * 4000) % (W + 900))
        a = int(255 * (.3 + r.random() * .35) * min(1, k)); d.line((x, y, x + ln, y), fill=(*col, a), width=int(3 + r.random() * 5))

ff = subprocess.Popen([os.environ.get('FFMPEG', 'ffmpeg'), '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', OUT], stdin=subprocess.PIPE)
have = sorted(int(x[:4]) for x in os.listdir(FR) if x.endswith('.png'))
NF = int(EV['duration'] * FPS); files = range(1, int(os.environ.get('MAXF', NF)) + 1); last = (None, None)
for f in files:
    t = (f - 1) / FPS; src = max([h for h in have if h <= f] or have[:1])  # rendered at 12 fps: hold the nearest earlier frame
    if last[0] != src: last = (src, Image.open(os.path.join(FR, '%04d.png' % src)).convert('RGB').resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 40, 2)).convert('RGBA'))
    base = last[1].copy()
    if str(f) not in HEADS and str(src) in HEADS: HEADS[str(f)] = HEADS[str(src)]
    i = max(j for j, s in enumerate(EV['scenes']) if t >= s[1]); name, t0 = EV['scenes'][i]
    hd = {k: (v[0] * W, v[1] * H) for k, v in HEADS.get(str(f), {}).items()}
    over = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    if name in ('track', 'highway', 'smoke', 'boom', 'meteor'):
        k = ss(MK['s4:passed'] - .3, MK['s4:passed'] + .2, t) * .7 if name == 'track' else (0 if name == 'boom' and t > MK['s7:sound'] else 1)
        speed_lines(over, t, 10 if name == 'track' else 20, k, (255, 208, 138) if name == 'meteor' else (255, 255, 255), i * 7)
    grad = Image.linear_gradient('L').resize((W, H - 1150)).point(lambda v: int(v * .35)); shade = Image.new('RGBA', (W, H - 1150), (0, 0, 0, 0)); shade.putalpha(grad); over.alpha_composite(shade, (0, 1150))
    if name == 'rule': plus_ones(over, t, hd.get('kid'))
    for b0, b1, txt, who in EV['bubbles']:
        if b0 <= t < b1 + .1 and ID[who] in hd: bubble(over, hd[ID[who]][0], hd[ID[who]][1], txt, t - b0, 1 - clamp((t - b1) / .1))
    banner(over, t); action_words(over, t); captions(over, t)
    d = ImageDraw.Draw(over); d.rectangle((0, H - 12, W, H), fill=(0, 0, 0, 90)); d.rectangle((0, H - 12, int(W * clamp(t / EV['duration'])), H), fill=(*YEL, 255))
    fl = 1 - clamp((t - t0) / .12)
    if i > 0 and fl > 0: over.alpha_composite(Image.new('RGBA', (W, H), (255, 255, 255, int(180 * fl))))
    if name == 'light':
        sp = MK['s10:speed']; fl2 = ss(sp, sp + .5, t) * (1 - ss(sp + .6, sp + 1.6, t))
        if fl2 > 0: over.alpha_composite(Image.new('RGBA', (W, H), (255, 255, 255, int(215 * fl2))))
    base.alpha_composite(over); ff.stdin.write(base.convert('RGB').tobytes())
ff.stdin.close(); ff.wait(); print('ok', OUT, len(files), 'frames')
