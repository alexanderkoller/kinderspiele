"""Build only public files, independent of the checkout path."""
from pathlib import Path
import json
import re
import shutil
import hashlib
from html import escape

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist'
GAMES = json.loads((ROOT / 'games.json').read_text())
HOME = '''<a id="home-link" href="../" title="Zur Spieleauswahl" aria-label="Zur Spieleauswahl"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M1 11 11 2q1-1 2 0l10 9-2 2-1-1v9h-6v-7h-4v7H4v-9l-1 1z"/></svg></a>'''

def preload_fonts(page, *fonts):
    # Discover fonts before stylesheet downloads, including on direct game visits.
    prefix = '../' if page.parent != OUT else ''
    links = []
    for font in fonts:
        path = f'shared/fonts/{font}.woff2'
        if not (OUT / path).is_file():
            raise FileNotFoundError(path)
        links.append(f'<link rel="preload" href="{prefix}{path}" as="font" type="font/woff2" crossorigin>')
    charset = '<meta charset="utf-8">'
    page.write_text(page.read_text().replace(charset, '\n  '.join([charset, *links]), 1))

def build_game(slug):
    src = ROOT / 'games' / slug
    dest = OUT / slug
    dest.mkdir()
    if slug == 'zugspiel':
        html = (src / 'index.template.html').read_text()
        scripts = ["import * as THREE from '../shared/vendor/three.module.min.js';"]
        for name in 'audio icons sim levels plan film main'.split():
            scripts.append((src / 'src' / (name+'.js')).read_text())
        (dest / 'game.js').write_text('\n'.join(scripts))
    else:
        html = (src / 'index.html').read_text()
        for pattern in ('*.js','*.mjs'):
            for path in src.glob(pattern):
                shutil.copy(path, dest)
        if (src/'models').is_dir():
            shutil.copytree(src/'models', dest/'models')
    html = html.replace('</head>', '<link rel="stylesheet" href="../shared/style.css"><link rel="icon" href="../icon.png"></head>')
    html = html.replace('<body>', '<body>'+HOME)
    html = html.replace('</body>', '<script src="../register.js"></script></body>')
    assert 'id="home-link"' in html
    (dest/'index.html').write_text(html)

def build():
    if OUT.exists():
        shutil.rmtree(OUT)
    shutil.copytree(ROOT/'overview', OUT)
    shutil.copytree(ROOT/'shared', OUT/'shared')
    shutil.copy(ROOT/'LICENSE',OUT/'LICENSE.txt')
    text = (ROOT/'CREDITS.md').read_text().replace('](LICENSE)', '](LICENSE.txt)')
    paragraphs = []
    in_list = False
    for line in text.splitlines():
        if not line:
            continue
        item = line.startswith('- ')
        if in_list != item:
            paragraphs.append('<ul>' if item else '</ul>')
            in_list = item
        tag = 'li' if item else 'h2' if line.startswith('## ') else 'h1' if line.startswith('# ') else 'p'
        content = re.sub(r'\[([^]]+)\]\(([^)]+)\)', r'<a href="\2">\1</a>', escape(line.lstrip('#- ')))
        paragraphs.append(f'<{tag}>{content}</{tag}>')
    if in_list:
        paragraphs.append('</ul>')
    (OUT/'credits.html').write_text('''<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Credits and licenses</title><link rel="stylesheet" href="shared/style.css">
    <style>body{margin:2em auto;padding:0 5%;max-width:48em;font:18px/1.5 Nunito,sans-serif;
    color:#182f4a;background:#fff6e2;overflow-wrap:anywhere}a{color:#145691}</style>
    <a href="./">← Back to games</a>'''+'\n'.join(paragraphs)+'</html>')

    cards = []
    for game in GAMES:
        slug = game['id']
        build_game(slug)
        cards.append(f'''<a href="./{slug}/" style="--color:{game['color']}">
          <img alt="" src="images/{slug}.jpg" width="720" height="360">
          <span>{escape(game['title'])}<i aria-hidden="true"></i></span></a>''')
    page = OUT/'index.html'
    page.write_text(page.read_text().replace('<!-- games -->','\n'.join(cards)))
    preload_fonts(page, 'baloo-2', 'nunito')
    preload_fonts(OUT/'credits.html', 'nunito')
    preload_fonts(OUT/'ampelspiel/index.html', 'nunito')
    preload_fonts(OUT/'dinos/index.html', 'nunito', 'baloo-2')
    preload_fonts(OUT/'zugspiel/index.html', 'baloo-2')
    preload_fonts(OUT/'silbenwege/index.html', 'abeezee')
    files = sorted(p.relative_to(OUT).as_posix() for p in OUT.rglob('*') if p.is_file())
    digest = hashlib.sha256()
    for name in files:
        digest.update(name.encode())
        digest.update((OUT/name).read_bytes())
    worker = (ROOT/'scripts/sw.js').read_text()
    digest.update(worker.encode())
    (OUT/'sw.js').write_text(f'const VERSION="{digest.hexdigest()[:16]}", FILES={json.dumps(files)};\n'+worker)

if __name__ == '__main__':
    build()
