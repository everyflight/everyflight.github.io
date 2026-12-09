#!/usr/bin/env python3
"""Builds the website's pictures and map from the Logbook app repo.

    python3 tools/make_site.py <Logbook-app-store checkout> <folder with the se-*.png screenshots>

Writes shots/*.webp (screens from a "small phone" screenshots run), icon.png, apple-touch-icon.png,
favicon.png and map.js (Europe's outlines in the app's own data, Resources/world.txt, projected
to a 1000-wide Mercator box, plus the demo airports)."""
import json, math, os, sys
from PIL import Image

app, shots = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SCREENS = {  # website name: screenshot
    'overview': 'se-01-overview', 'logbook': 'se-02-logbook', 'newflight': 'se-03-newflight',
    'map': 'se-04-map', 'stats': 'se-05-stats', 'focus': 'se-06-focus',
    'search': 'se-08-logbook-search', 'editflight': 'se-09-editflight', 'route': 'se-12-focus-route',
    'recency': 'se-24-settings-recency', 'export': 'se-29-export',
    'validity': 'se-32-validity', 'welcome': 'se-33-welcome-1', 'backup': 'se-36-welcome-4',
}
os.makedirs(os.path.join(here, 'shots'), exist_ok=True)
for name, f in SCREENS.items():
    im = Image.open(os.path.join(shots, f + '.png')).convert('RGB')
    im.save(os.path.join(here, 'shots', name + '.webp'), 'WEBP', quality=84, method=6)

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
