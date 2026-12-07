# Regenerates src/styles-mono.css (Minimal and Custom looks). Run from frontend/src:  python3 ../scripts/gen-minimal-colours.py . > styles-mono.css
import re, os, sys, colorsys
SRC = sys.argv[1]
files = []
for d in ('pages', 'components'):
    for root, _, fs in os.walk(os.path.join(SRC, d)):
        files += [os.path.join(root, f) for f in fs if f.endswith(('.jsx', '.js'))]
text = ''.join(open(f).read() for f in files)

FAM = {}
for f in 'indigo violet purple fuchsia'.split(): FAM[f] = 'lav'
for f in 'blue sky cyan'.split(): FAM[f] = 'sky'
for f in 'emerald green teal lime'.split(): FAM[f] = 'mint'
for f in 'amber yellow orange'.split(): FAM[f] = 'peach'
for f in 'red rose pink'.split(): FAM[f] = 'pink'
PASTEL = {'lav': '#ECEAFD', 'sky': '#E0EFFB', 'mint': '#E1F5E8', 'peach': '#FDF0DC', 'pink': '#FBE4E3'}
ACC = 'var(--ui-accent)'
# Boxes filled with the accent pass light text colours to what is inside them
ON_ACC = ';--ui-ib-muted:rgba(255,255,255,0.8);--ui-ib-chip:rgba(255,255,255,0.16)'
INK, MUTED, SOFT, LINE, LINE2, TINT = '#15151A', '#55555F', '#8E8E98', '#ECECEF', '#DCDCE2', '#F7F7F9'
KEEP = {c.upper() for c in ['#15151A','#8E8E98','#55555F','#ECECEF','#E7E7EA','#F3F3F5','#ECEAFD','#E6E3FB','#FDF0DC','#FCEBCF',
        '#FBE4E3','#FBE0DF','#E1F5E8','#DDF3E5','#E0EFFB','#DCEBFB','#1E6B3E','#A2312B','#1F5A96','#8A5A0B','#4B4B55','#4A3FA8','#EFEFF2']}

VAR = r'(?:hover:|group-hover:|focus:|focus-visible:|active:|sm:|md:|lg:|xl:|peer-checked:)?'
fams = '|'.join(FAM)
tw = re.compile(r'(?<![\w-])(' + VAR + r')(text|bg|border|ring|from|via|to|shadow|divide|accent|fill|stroke|border-l|border-t|border-b|border-r|outline|decoration|placeholder)-(' + fams + r')-(\d{2,3})(?:/(\d+))?(?![\w-])')
hx = re.compile(r'(?<![\w-])(' + VAR + r')(text|bg|border|from|via|to|ring|fill|stroke)-\[(#[0-9A-Fa-f]{6})\](?:/(\d+))?(?![\w\[-])')

def hexinfo(h):
    r, g, b = (int(h[i:i+2], 16) / 255 for i in (1, 3, 5))
    hh, l, s = colorsys.rgb_to_hls(r, g, b)
    return hh * 360, l, s
def hue_group(h):
    deg, _, _ = hexinfo(h)
    if deg < 20 or deg >= 330: return 'pink'
    if deg < 60: return 'peach'
    if deg < 170: return 'mint'
    if deg < 225: return 'sky'
    return 'lav'

def color_for(kind, group, shade, alpha):
    # shade: 0..1000 scale; returns css colour. A strong colour at low opacity is a light tint.
    if alpha and int(alpha) <= 30 and kind in ('bg', 'from', 'via', 'to'):
        base = PASTEL[group] if int(alpha) >= 15 else TINT
        return 'var(--ui-ib-chip,%s)' % base if kind == 'bg' else base
    if kind == 'text':
        return 'var(--ui-ib-muted,%s)' % SOFT if shade <= 300 else (MUTED if shade <= 500 else INK)
    if kind == 'bg':
        if shade <= 100: return TINT if alpha else PASTEL[group]
        if shade <= 400: return PASTEL[group]
        return ACC
    if kind in ('border', 'border-l', 'border-t', 'border-b', 'border-r', 'divide', 'outline'):
        return LINE if shade <= 200 else (LINE2 if shade <= 400 else ACC)
    if kind == 'ring': return LINE if shade <= 300 else 'rgba(21,21,26,0.18)'
    if kind == 'shadow': return 'rgba(16,16,24,0.08)'
    if kind in ('from', 'via', 'to'):
        if shade <= 100: return '#FFFFFF' if alpha else PASTEL[group]
        if shade <= 400: return PASTEL[group]
        return ACC
    if kind in ('fill', 'stroke', 'accent', 'decoration', 'placeholder'):
        return SOFT if shade <= 300 else INK
    return None

def sel(variant, token):
    a = '[class~="%s"]' % token
    if variant == 'hover:': return '.orison-soft %s:hover' % a
    if variant == 'group-hover:': return '.orison-soft .group:hover %s' % a
    if variant in ('focus:', 'focus-visible:'): return '.orison-soft %s:%s' % (a, variant[:-1])
    if variant == 'active:': return '.orison-soft %s:active' % a
    if variant == 'peer-checked:': return '.orison-soft .peer:checked ~ %s' % a
    return '.orison-soft ' + a

def decl(kind, c):
    if kind == 'text': return 'color:%s!important' % c
    if kind == 'bg': return 'background-color:%s!important' % c + (ON_ACC if c == ACC else '')
    if kind in ('border', 'outline'): return '%s-color:%s!important' % (kind, c)
    if kind.startswith('border-'): return 'border-%s-color:%s!important' % ({'l':'left','t':'top','b':'bottom','r':'right'}[kind[-1]], c)
    if kind == 'divide': return None
    if kind == 'ring': return '--tw-ring-color:%s!important' % c
    if kind == 'shadow': return '--tw-shadow-color:%s!important;--tw-shadow:var(--tw-shadow-colored)' % c
    if kind == 'from': return (ON_ACC[1:] + ';' if c == ACC else '') + '--tw-gradient-from:%s var(--tw-gradient-from-position)!important;--tw-gradient-to:transparent var(--tw-gradient-to-position);--tw-gradient-stops:var(--tw-gradient-from),var(--tw-gradient-to)' % c
    if kind == 'via': return '--tw-gradient-to:transparent var(--tw-gradient-to-position);--tw-gradient-stops:var(--tw-gradient-from),%s var(--tw-gradient-via-position),var(--tw-gradient-to)!important' % c
    if kind == 'to': return '--tw-gradient-to:%s var(--tw-gradient-to-position)!important' % c
    if kind in ('fill', 'stroke'): return '%s:%s!important' % (kind, c)
    if kind == 'accent': return 'accent-color:%s!important' % c
    if kind == 'decoration': return 'text-decoration-color:%s!important' % c
    if kind == 'placeholder': return None
    return None

rules = {}
GREY_TEXT = {50:'#F7F7F9',100:'#F3F3F5',200:'#ECECEF',300:'#B4B4BC',400:'#8E8E98',500:'#6B6B75',600:'#55555F',700:'#3A3A44',800:'#15151A',900:'#15151A',950:'#15151A'}
GREY_BG = {50:'#F7F7F9',100:'#F3F3F5',200:'#ECECEF',300:'#DCDCE2',400:'#B4B4BC',500:'#8E8E98',600:'#55555F',700:'#3A3A44',800:'#1F1F25',900:'#15151A',950:'#0E0E12'}
grey = re.compile(r'(?<![\w-])(' + VAR + r')(text|bg|border|border-l|border-t|border-b|border-r|ring|from|via|to|divide|fill|stroke)-(slate|gray)-(\d{2,3})(?:/(\d+))?(?![\w-])')
for m in grey.finditer(text):
    variant, kind, fam, shade, alpha = m.groups()
    shade = int(shade)
    if kind == 'text': c = GREY_TEXT[shade] if shade > 500 or shade < 300 else 'var(--ui-ib-muted,%s)' % GREY_TEXT[shade]
    elif kind in ('fill', 'stroke'): c = GREY_TEXT[shade]
    elif kind == 'ring': c = GREY_BG[shade]
    elif kind.startswith('border') or kind == 'divide': c = GREY_BG[shade] if shade != 100 else '#EFEFF2'
    else: c = GREY_BG[shade]
    if alpha and kind in ('bg', 'from', 'via', 'to', 'border', 'ring'):
        r, g, b = (int(c[i:i+2], 16) for i in (1, 3, 5)); c = 'rgba(%d,%d,%d,%.2f)' % (r, g, b, int(alpha) / 100)
    d = decl(kind, c)
    if d:
        sl = sel(variant, m.group(0))
        if kind == 'divide': sl += ' > * + *'; d = 'border-color:%s!important' % c
        rules[sl] = d
for m in tw.finditer(text):
    variant, kind, fam, shade, alpha = m.groups()
    token = m.group(0)
    c = color_for(kind, FAM[fam], int(shade), alpha)
    d = decl(kind, c) if c else None
    if d:
        s = sel(variant, token)
        if kind == 'divide': s += ' > * + *'; d = 'border-color:%s!important' % c
        rules[s] = d
for m in hx.finditer(text):
    variant, kind, h, alpha = m.groups()
    if h.upper() in KEEP: continue
    deg, l, s = hexinfo(h)
    if s < 0.22 or (l > 0.9 and s < 0.5) or l > 0.96: continue  # greys and near-whites stay
    group = hue_group(h)
    shade = 50 if l > 0.9 else (100 if l > 0.85 else (300 if l > 0.72 else 700))
    c = color_for(kind, group, shade, alpha)
    d = decl(kind, c) if c else None
    if d: rules[sel(variant, m.group(0))] = d

out = ['/* ---------- Reference palette only (generated): maps every coloured utility in school pages to ink, greys and the five pastels ---------- */']
for s in sorted(rules): out.append('%s{%s}' % (s, rules[s]))
# SVG charts and icons that set colours as attributes
for h in ['#4F46E5', '#4338CA', '#6366F1', '#7C3AED', '#a5f3fc', '#10B981', '#0EA5E9', '#0D9488']:
    out.append('.orison-soft main [fill="%s" i]{fill:%s}' % (h, ACC if h != '#a5f3fc' else SOFT))
    out.append('.orison-soft main [stroke="%s" i]{stroke:%s}' % (h, ACC if h != '#a5f3fc' else SOFT))
out.append('.orison-soft main [class*="bg-[linear-gradient(90deg,#10B981"]{background-image:none!important;background-color:var(--ui-accent)!important}')
out.append('.orison-soft main [class*="bg-[linear-gradient(118deg"]{border-color:#E6E3FB!important}')
print('\n'.join(out))
print(len(rules), 'rules', file=sys.stderr)
