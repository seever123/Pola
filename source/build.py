"""Builds index.html (Kurdish), en.html and ar.html in the folder above this one. Run: python3 source/build.py
Copy lives in src/copy_ku.py, src/copy_en.py, src/copy_ar.py; layout in src/body.html."""
import pathlib, re, json, importlib.util
from urllib.parse import quote
R = pathlib.Path(__file__).resolve().parent   # source/
OUT = R.parent                               # repository root, where the pages live
css = (R/'src/site.css').read_text()
tpl = (R/'src/body.html').read_text()
js = (R/'src/product3d.js').read_text() + "\n" + (R/'src/app.js').read_text()
FONTS = "".join(
    "@font-face{font-family:'IBM Plex Sans Arabic';font-style:normal;font-weight:%d;font-display:swap;src:url(fonts/ibm-plex-sans-arabic-%s-%d-normal.woff2) format('woff2');unicode-range:%s}\n"
    % (w, sub, w, rng) for w in (200, 300, 400, 500, 600) for sub, rng in (
        ('arabic', 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC'),
        ('latin', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD')))
GF = ('<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
      '<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@200;300;400;500;600;700&display=swap" rel="stylesheet">\n')

def load(code):
    spec = importlib.util.spec_from_file_location('c_' + code, R/f'src/copy_{code}.py')
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

for code in ('ku', 'en', 'ar'):
    c = load(code)
    T = dict(c.T); T['wa_text'] = quote(T['wa_text']); T['b1_hint0'] = c.JS['b1']['hint0']; T['b1_steel'] = c.JS['b1']['steel']; T['c5_go'] = c.JS['c5'][0]
    for k in ('ku', 'en', 'ar'): T['cur_' + k] = ' aria-current="page"' if k == code else ''
    vb = re.search(r'viewBox="([\d. ]+)"', (OUT/'assets'/T['logo_full']).read_text()).group(1).split(); T['logo_full_h'] = str(round(336 * float(vb[3]) / float(vb[2])))
    a3 = c.JS['a3'][0]; T.update(a3_1=a3[0], a3_2=a3[1], a3_1_sub=a3[2], a3_2_sub=a3[3])
    def fill(m):
        k = m.group(1)
        if k in T: return T[k]
        if k.endswith('_sub') or k.startswith('e_'): return ''
        raise KeyError(f'{code}: missing {k}')
    body = re.sub(r'\{\{(\w+)\}\}', fill, tpl)
    strjs = 'const STR = ' + json.dumps(c.JS, ensure_ascii=False) + ';\n'
    M = c.META
    def page(lib, fonts):
        return (f'<!DOCTYPE html>\n<html lang="{M["lang"]}" dir="{M["dir"]}">\n<head>\n<meta charset="utf-8">\n'
                f'<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>{M["title"]}</title>\n'
                f'<link rel="alternate" hreflang="ckb" href="index.html"><link rel="alternate" hreflang="en" href="en.html"><link rel="alternate" hreflang="ar" href="ar.html">\n'
                f'<meta name="description" content="{M["desc"]}">\n<meta name="theme-color" content="#0b0c0e">\n'
                f'<meta property="og:type" content="website">\n<meta property="og:site_name" content="Tokma">\n<meta property="og:title" content="{M["title"]}">\n'
                f'<meta property="og:description" content="{M["desc"]}">\n<meta property="og:image" content="assets/og.jpg">\n<meta property="og:locale" content="{M["locale"]}">\n<meta name="twitter:card" content="summary_large_image">\n'
                f'<link rel="icon" type="image/png" sizes="32x32" href="assets/favicon_32.png">\n<link rel="apple-touch-icon" href="assets/apple_touch_icon_180.png">\n'
                f'{fonts[0]}<style>\n{fonts[1]}{css}\n</style>\n</head>\n<body>\n{body}\n<script type="module">\nimport * as THREE from \'{lib}\';\n{{\n{strjs}{js}\n}}\n</script>\n</body>\n</html>\n')
    (OUT/M['file']).write_text(page('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js', (GF, '')))
    print(code, M['file'], len(body)//1024, 'KB body')
