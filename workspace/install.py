"""Install ARTNOW styles and branding in an existing local layout workspace."""
import argparse
from pathlib import Path
import re
import shutil

HERE = Path(__file__).resolve().parent
STUDIO = HERE.parent / 'studio'


def update(path, replacements):
    original = path.read_text()
    result = original
    for old, new in replacements:
        result = result.replace(old, new)
    if result != original:
        path.write_text(result)


def install(root):
    site = root / 'site'
    styles = site / 'styles'
    editor = root.parent / 'engineering/raw/app/index.html'
    if not all(p.is_file() for p in (editor, root / 'style-compose.mjs', styles / 'panel.js',
                                     styles / 'material.js', root / 'tools/style_metrics.py')):
        raise SystemExit('请选择包含 server.py 和 site/styles 的排版工作台目录。')

    for name in ('layout.js', 'strategies.js', 'reference.js'):
        shutil.copy2(STUDIO / 'engine' / name, root.parent / 'studio/engine' / name)
    # The host supplies the original portfolio frames alongside the shared layout engine.
    update(root / 'render-design.mjs', [
        ("  const lockBatch=request.count===4&&!settings.first;",
         "  const last = request.recent?.at(-1);\n"
         "  const start = op === 'swap' && request.seed == null && Number.isSafeInteger(last?.drawIndex)"
         " ? last.drawIndex + 1 : seed;"),
        ("const serial=(seed+index+trial)>>>0;", "const serial=(start+index+trial)>>>0;"),
        ("const variants=lockBatch?['a','b','c','inset']:['a','b','c',null,null,null];",
         "const variants = request.count===4 && !settings.first && index>=2 ? ['a','b','c'] : ['a','b','c','inset',...Array(12).fill(null)];"),
        ("generateLayout({width,height,seed:serial,fields,excludedPhotoStrategies,grid:grid||nativeRoom,",
         "generateLayout({width,height,seed:serial,fields,excludedPhotoStrategies,"
         "previousReferenceId:op==='swap' ? drafts.at(-1)?.design.signature.structure || last?.structure : null,grid:grid||nativeRoom,"),
        ("signature:{positions:groups.slice", "signature:{drawIndex:serial,positions:groups.slice"),
    ])
    for source in (HERE / 'styles').iterdir():
        if source.is_file():
            shutil.copy2(source, styles / source.name)
    for name in ('refined.css', 'refined.js', 'style-compose.mjs'):
        shutil.copy2(HERE / name, root)
    shutil.copytree(HERE / 'scene-art', site / 'scene-art', dirs_exist_ok=True)
    shutil.copytree(HERE / 'checks', root / 'checks', dirs_exist_ok=True)
    for name in ('directions.js', 'editorial.js', 'direction-art.js', 'draw-layouts.js'):
        shutil.copy2(STUDIO / 'styles' / name, styles)
    for name in ('plates', 'previews'):
        shutil.copytree(STUDIO / 'styles' / name, styles / name, dirs_exist_ok=True)
    shutil.copy2(STUDIO / 'favicon.svg', styles / 'artnow-icon.svg')

    # Match presentation strings only. Stored projects, protocol IDs and sessions use stable keys.
    workspace_page = site / 'app/index.html'
    workspace_page.parent.mkdir(exist_ok=True)
    if not workspace_page.exists():
        shutil.copy2(editor, workspace_page)
    for page in (workspace_page, site / 'index.html', site / 'sign-in/index.html', styles / 'index.html'):
        content = page.read_text()
        content = re.sub(r'\bBanka(?:\.Design)?\b', 'ARTNOW', content, flags=re.I)
        content = re.sub(r'(/site/assets/favicon\.png)" type="image/png"', '/styles/artnow-icon.svg" type="image/svg+xml"', content)
        for src in ('/logo.webp','/site/assets/logo.webp','/brand-mark.webp'):
            content = content.replace('src="' + src + '"', 'src="/styles/artnow-wordmark.svg"')
        page.write_text(content)
    for file in (site / 'assets').glob('signIn-*.js'):
        update(file, [('Banka', 'ARTNOW')])
    for file in (site / 'assets').glob('app-*.js'):
        update(file, [('旧版 banka 作品', '旧版 ARTNOW 作品'), ('banka-未命名', 'ARTNOW-未命名'),
                      ('"banka-"+', '"ARTNOW-"+'), ('`banka-${', '`ARTNOW-${'),
                      ('/^banka-/', '/^(?:banka|ARTNOW)-/')])
    update(site / 'site/js/main.js', [('banka.compose', 'ARTNOW.compose'), ('banka.export', 'ARTNOW.export')])
    update(root / 'server.py', [('original=(ARCHIVE/"app/index.html").read_bytes()',
                                 'original=(SITE/"app/index.html").read_bytes()'),
                                ('<b>Banka</b>', '<b>ARTNOW</b>'), ('Banka · 本机入口', 'ARTNOW · 本机入口'),
                                ('Banka · archived application', 'ARTNOW · archived application'),
                                ('<code>@banka.invalid', '<code>@artnow.invalid')])
    update(root / 'storage.py', [(r'@banka\.invalid$', r'@(?:artnow|banka)\.invalid$'),
                                 ('@banka.invalid 地址', '@artnow.invalid 地址'),
                                 ('+ "@banka.invalid"', '+ "@artnow.invalid"')])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('workspace', type=Path)
    install(parser.parse_args().workspace.resolve())
