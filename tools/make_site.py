#!/usr/bin/env python3
"""Builds the website's pictures and map from the Logbook app repo.

    python3 tools/make_site.py <Logbook-app-store checkout> <folder with a screenshots run's PNGs>

The best screens come from the run "iphone 17 pro" (branch screens-17-pro of the app repo), which
have the frame's own shape; a "small phone" run (se-*.png) is laid out again to fit.

Writes shots/*.webp (screens from a "small phone" screenshots run), icon.png, apple-touch-icon.png,
favicon.png and map.js (Europe's outlines in the app's own data, Resources/world.txt, projected
to a 1000-wide Mercator box, plus the demo airports)."""
import json, math, os, sys
from PIL import Image

app, shots = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# website name: (screenshot, height in pixels of its bottom strip: tab bar or buttons, kept at the bottom)
SCREENS = {
    'overview': ('se-01-overview', 100), 'logbook': ('se-02-logbook', 100), 'newflight': ('se-03-newflight', 190),
    'map': ('se-04-map', 100), 'stats': ('se-05-stats', 100), 'focus': ('se-06-focus', 100),
    'search': ('se-08-logbook-search', 100), 'editflight': ('se-09-editflight', 140), 'route': ('se-12-focus-route', 100),
    'recency': ('se-24-settings-recency', 0), 'export': ('se-29-export', 192),
    'validity': ('se-32-validity', 0), 'welcome': ('se-33-welcome-1', 252), 'backup': ('se-36-welcome-4', 252),
}
# The website's phone (frame.webp, 978 x 2000) has a modern screen, 874 x 1900. An iPhone 17 Pro run
# (1206 x 2622, the same shape; the site's usual source since HOVR #25) goes in as it is, at 828 x 1800.
# Screenshots
# from the 4.7-inch iPhone SE (750 x 1334), so each is laid out again for the taller screen at 750 x 1630:
# a modern status bar beside the Dynamic Island, the screen's content (fading out at its foot when it
# runs on), then its tab bar or buttons above the home indicator. A Pro Max run (1320 x 2868, the same
# shape) needs none of this: put its pictures in as they are.
from PIL import ImageDraw, ImageFont
FONT = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', 29)
CW, CH, TOP, HOME = 750, 1630, 104, 56

def status_bar(img):
    d = ImageDraw.Draw(img)
    d.text((146, 61), '9:41', font=FONT, fill='white', anchor='mm')
    x = 540                                                         # signal: four bars
    for i, h in enumerate((8, 12, 16, 20)):
        d.rounded_rectangle((x + i * 9, 70 - h, x + i * 9 + 6, 70), 1.5, fill='white')
    cx, cy = 600, 71                                                # wi-fi: three arcs and a dot
    for r in (22, 15, 8):
        d.arc((cx - r, cy - r, cx + r, cy + r), 225, 315, fill='white', width=4)
    d.pieslice((cx - 4, cy - 4, cx + 4, cy + 4), 225, 315, fill='white')
    d.rounded_rectangle((632, 49, 674, 71), 6, outline=(150, 150, 150), width=2)   # battery
    d.rounded_rectangle((636, 53, 670, 67), 3, fill='white')
    d.rounded_rectangle((676, 56, 679, 64), 1, fill=(150, 150, 150))

def compose(src, bottom):
    se = Image.open(src).convert('RGB')
    out = Image.new('RGB', (CW, CH), 'black')
    status_bar(out)
    room = CH - HOME - bottom - TOP                                  # height left for the content
    content = se.crop((0, 40, 750, 1334 - bottom))
    if content.height > room:
        content = content.crop((0, 0, 750, room))
    fade = 90                                                        # content running on fades out
    foot = content.crop((0, content.height - 12, 750, content.height)).convert('L')
    if max(foot.getdata()) > 40:
        mask = Image.new('L', content.size, 255)
        md = ImageDraw.Draw(mask)
        for i in range(fade):
            md.line((0, content.height - fade + i, 750, content.height - fade + i), fill=int(255 * (1 - (i + 1) / fade)))
        out.paste(content, (0, TOP), mask)
    else:
        out.paste(content, (0, TOP))
    if bottom:
        out.paste(se.crop((0, 1334 - bottom, 750, 1334)), (0, CH - HOME - bottom))
    ImageDraw.Draw(out).rounded_rectangle((259, CH - 22, 491, CH - 13), 5, fill=(235, 235, 235))
    return out

os.makedirs(os.path.join(here, 'shots'), exist_ok=True)
for name, (f, bottom) in SCREENS.items():
    src = os.path.join(shots, f + '.png')
    if not os.path.exists(src):                   # an iPhone 17 Pro run: "01-overview.png", no "se-"
        src = os.path.join(shots, f[3:] + '.png')
    im = Image.open(src)
    if im.height / im.width > 2:                  # already the frame's shape: in as it is
        pic = im.convert('RGB').resize((828, round(828 * im.height / im.width)), Image.LANCZOS)
    else:                                         # the iPhone SE: laid out again
        pic = compose(src, bottom)
    pic.save(os.path.join(here, 'shots', name + '.webp'), 'WEBP', quality=84, method=6)

icon = Image.open(os.path.join(app, 'Logbook/Assets.xcassets/AppIcon.appiconset/icon-1024.png')).convert('RGB')
icon.resize((256, 256), Image.LANCZOS).save(os.path.join(here, 'icon.png'))
icon.resize((180, 180), Image.LANCZOS).save(os.path.join(here, 'apple-touch-icon.png'))
icon.resize((64, 64), Image.LANCZOS).save(os.path.join(here, 'favicon.png'))

# Map: Mercator, longitude -30..45, latitude 24..68, 1000 wide.
LON0, LON1, LAT0, LAT1, W = -30.0, 45.0, 24.0, 68.0, 1000.0
merc = lambda la: math.log(math.tan(math.pi / 4 + math.radians(la) / 2))
Y0, Y1 = merc(LAT1), merc(LAT0)
H = W * (Y0 - Y1) / math.radians(LON1 - LON0)
px = lambda lo: (lo - LON0) / (LON1 - LON0) * W
py = lambda la: (Y0 - merc(max(-85, min(85, la)))) / (Y0 - Y1) * H

parts = []
for line in open(os.path.join(app, 'Logbook/Resources/world.txt')):
    v = list(map(float, line.split()))
    pts = list(zip(v[0::2], v[1::2]))
    if not any(LON0 - 25 < lo < LON1 + 25 and LAT0 - 15 < la < LAT1 + 15 for lo, la in pts):
        continue
    seg, segs = [], []
    for i, (lo, la) in enumerate(pts):
        if seg and abs(lo - seg[-1][0]) > 180:
            segs.append(seg); seg = []
        seg.append((lo, la))
    segs.append(seg)
    closed = len(segs) == 1
    for s in segs:
        if len(s) < 2: continue
        d = 'M' + ' '.join('%.1f %.1f' % (px(lo), py(la)) for lo, la in s)
        parts.append(d + ('Z' if closed else ''))

airports = {}
want = 'LPPT LEBL LEMD EDDM EHAM LOWW EIDW EGKK LFPG LIRF LSZH EKCH LGAV GCLP LPFR LPPR ENGM LEPA'.split()
for row in open(os.path.join(app, 'Logbook/Resources/airports.csv'), encoding='utf-8'):
    c = row.rstrip('\n').split(',')
    if c[0] in want:
        la, lo = float(c[2]), float(c[3])
        airports[c[0]] = {'iata': c[1], 'lat': la, 'lon': lo, 'x': round(px(lo), 1), 'y': round(py(la), 1), 'city': c[4].split(' (')[0]}
airports['LGAV']['city'] = 'Athens'
airports['GCLP']['city'] = 'Gran Canaria'
airports['LEPA']['city'] = 'Palma'

with open(os.path.join(here, 'map.js'), 'w') as f:
    f.write('// Made by tools/make_site.py from the app\'s own map data (Natural Earth, public domain)\n')
    f.write('// and airports (OurAirports, public domain).\n')
    f.write('window.MAP = %s;\n' % json.dumps({'w': W, 'h': round(H, 1), 'path': ''.join(parts), 'airports': airports}, separators=(',', ':')))
print('map', round(H), 'h,', len(parts), 'outlines,', os.path.getsize(os.path.join(here, 'map.js')) // 1024, 'KB')
