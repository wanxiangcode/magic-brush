"""打包 B站 Toy 上传用的 zip：python tools/build_toy.py → dist/magic-brush-toy.zip
只放运行需要的文件（不含 tests / tools / video / promo），并检查 B站 Toy 的后缀白名单和大小限制。"""
import os, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INCLUDE = ['index.html', 'js', 'assets', 'vendor', 'models']
EXCLUDE = {'js/promo.js'}
ALLOW = set('html htm css js json wasm webmanifest txt data md csv tsv xml png jpg jpeg gif svg webp avif ico '
            'woff2 woff ttf eot otf mp3 wav ogg m4a mp4 webm mov bin dat glb'.split())

def files():
    for item in INCLUDE:
        p = os.path.join(ROOT, item)
        if os.path.isfile(p):
            yield item
            continue
        for d, _, fs in os.walk(p):
            for f in fs:
                rel = os.path.relpath(os.path.join(d, f), ROOT).replace(os.sep, '/')
                if rel not in EXCLUDE:
                    yield rel

def main():
    out = os.path.join(ROOT, 'dist', 'magic-brush-toy.zip')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bad, total, n = [], 0, 0
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for rel in sorted(files()):
            ext = rel.rsplit('.', 1)[-1].lower() if '.' in rel else ''
            if ext not in ALLOW:
                bad.append(rel)
                continue
            z.write(os.path.join(ROOT, rel), rel)
            total += os.path.getsize(os.path.join(ROOT, rel)); n += 1
    idx = os.path.getsize(os.path.join(ROOT, 'index.html'))
    print(f'{n} files, {total / 1e6:.1f} MB unpacked, zip {os.path.getsize(out) / 1e6:.1f} MB, index.html {idx / 1e3:.0f} KB')
    print('->', out)
    if bad:
        print('NOT IN WHITELIST (skipped, B站会过滤):', *bad, sep='\n  ')
    if bad or idx > 1_000_000 or total > 50_000_000:
        sys.exit(1)

main()
