"""Draws the app icon, splash screens and store art: the warrior in front of the temple island.
Needs: playwright + Chrome, pillow, fonttools, brotli, and "npx vite --port 4201" running.  python3 tools/icon/make.py"""
import base64, glob, io, os, shutil
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from fontTools.ttLib import TTFont
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); LZ = Image.LANCZOS
f = TTFont('node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2'); f.flavor = None; f.save('/tmp/lil.ttf')
HERO = '[0,11],-.95,-.12'; url = lambda u: Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGBA')
shutil.copy('tools/icon/render.html', '_r.html')
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']); pg = b.new_page(); pg.goto('http://localhost:4201/_r.html'); pg.wait_for_function("document.title==='ok'", timeout=60000)
        L = {k: url(pg.evaluate(e)) for k, e in {'bg': "lay('bg',1,2048)", 'fg': f"lay('fg',1,2048,{HERO})", 'bga': "lay('bg',1.5,1296)", 'fga': f"lay('fg',1.5,1296,{HERO})", 'wide': "lay('bg',2.7,2700)"}.items()}; b.close()
finally: os.remove('_r.html')
def cut(fg):  # the warrior with a cream outline and a soft shadow, as his own layer
    N = fg.size[0]; a = fg.split()[3]; ring = a.filter(ImageFilter.GaussianBlur(N * .005)).point(lambda v: min(255, int(max(0, v - 18) * 5))); glow = a.filter(ImageFilter.GaussianBlur(N * .045)).point(lambda v: int(v * .5))
    o = Image.new('RGBA', fg.size, (8, 40, 80, 0)); o.putalpha(glow); r = Image.new('RGBA', fg.size, (255, 252, 235, 0)); r.putalpha(ring); return Image.alpha_composite(Image.alpha_composite(o, r), fg)
hero, heroA = cut(L['fg']), cut(L['fga']); icon = Image.alpha_composite(L['bg'], hero).resize((1024, 1024), LZ)
def shape(im, s, r): im = im.resize((s, s), LZ).convert('RGBA'); m = Image.new('L', (s * 8, s * 8), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, s * 8 - 1, s * 8 - 1), r * s * 8, fill=255); im.putalpha(m.resize((s, s), LZ)); return im
R = 'android/app/src/main/res/'
for d, s in (('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)):
    p = f'{R}mipmap-{d}/'; a = s * 108 // 48; shape(icon, s, .2).save(p + 'ic_launcher.png'); shape(Image.alpha_composite(L['bga'], heroA).crop((180, 180, 1116, 1116)), s, .5).save(p + 'ic_launcher_round.png')
    heroA.resize((a, a), LZ).save(p + 'ic_launcher_foreground.png'); L['bga'].convert('RGB').resize((a, a), LZ).save(p + 'ic_launcher_background.png')
def title(d, x, y, t, size):
    F = ImageFont.truetype('/tmp/lil.ttf', size)
    for o, c, w in ((size * .09, (58, 28, 0), size * .09), (0, (107, 53, 0), size * .06)): d.text((x, y + o), t, font=F, fill=c, anchor='mm', stroke_width=int(w), stroke_fill=c)
    d.text((x, y), t, font=F, fill=(255, 211, 63), anchor='mm')
for x in glob.glob(R + 'drawable*/splash.png'):
    w, h = Image.open(x).size; k = max(w, h); im = L['wide'].resize((int(k * 1.5),) * 2, LZ); c = im.size[0] / 2; im = im.crop((int(c - w / 2), int(c - h / 2), int(c - w / 2) + w, int(c - h / 2) + h)).filter(ImageFilter.GaussianBlur(k / 130)).convert('RGB')
    s = int(min(w, h) * .46); ic = shape(icon, s, .2); im.paste(ic, ((w - s) // 2, int(h * .42 - s / 2)), ic); d = ImageDraw.Draw(im); z = int(min(w, h) * .1); title(d, w / 2, h * .42 + s / 2 + z * .95, 'SUNSTONE', z); title(d, w / 2, h * .42 + s / 2 + z * 2, 'WARRIORS', z); im.save(x)
b = L['wide'].crop((60, 1000, 60 + 2048, 2000)); h = hero.resize((1230, 1230), LZ); big = Image.new('RGBA', b.size, (0, 0, 0, 0)); big.paste(h, (930, -150)); im = Image.alpha_composite(b, big).resize((1024, 500), LZ).convert('RGB'); d = ImageDraw.Draw(im)
title(d, 255, 200, 'SUNSTONE', 88); title(d, 255, 298, 'WARRIORS', 88); d.text((255, 390), '100 STAGES  •  6 WEAPONS', font=ImageFont.truetype('/tmp/lil.ttf', 27), fill='white', anchor='mm', stroke_width=3, stroke_fill=(8, 50, 90)); im.save('store/feature-graphic-1024x500.png')
icon.convert('RGB').resize((512, 512), LZ).save('store/play-icon-512.png'); icon.convert('RGB').resize((192, 192), LZ).save('public/icon.png')
