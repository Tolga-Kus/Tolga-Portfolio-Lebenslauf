"""Upgrade every <img> that shows a self-hosted business photo to a responsive <picture>.

AVIF and WebP sources with 640/1280 widths, JPEG fallback, intrinsic width/height (no layout shift),
async decoding and lazy loading. The <picture> wrapper uses display:contents so existing layout and
descendant selectors keep targeting the <img> unchanged. Idempotent: already wrapped images are skipped.
Usage: python3 cinematic/restart/business/responsive_photos.py public
"""
import re
import sys
from pathlib import Path

WIDTH, HEIGHT = 1280, 853
IMG = re.compile(r'<img\b(?P<attrs>[^>]*?)\ssrc="(?P<base>[^"]*cinematic-assets/business/photos/)(?P<key>[a-z]+)\.jpg"(?P<rest>[^>]*)>')
SIZES = 'auto, (max-width: 760px) 100vw, 50vw'  # 'auto' (lazy images) lets the browser use the rendered width


def srcset(base, key, ext):
    return f'{base}{key}-640.{ext} 640w, {base}{key}.{ext} 1280w'


def upgrade(match, html, photo_dir):
    start = match.start()
    if html.rfind('<picture', 0, start) > html.rfind('</picture>', 0, start):
        return match.group(0)
    base, key = match['base'], match['key']
    for suffix in ('-640.jpg', '.webp', '-640.webp', '.avif', '-640.avif'):
        if not (photo_dir / (key + suffix)).is_file():
            raise SystemExit(f'responsive_photos: missing {key}{suffix}')
    attrs = (match['attrs'] + match['rest']).rstrip(' /')
    if 'width=' not in attrs:
        attrs += f' width="{WIDTH}" height="{HEIGHT}"'
    if 'loading=' not in attrs:
        attrs += ' loading="lazy"'
    if 'decoding=' not in attrs:
        attrs += ' decoding="async"'
    img = f'<img{attrs} src="{base}{key}.jpg" srcset="{srcset(base, key, "jpg")}" sizes="{SIZES}">'
    return ('<picture style="display:contents">'
            f'<source type="image/avif" srcset="{srcset(base, key, "avif")}" sizes="{SIZES}">'
            f'<source type="image/webp" srcset="{srcset(base, key, "webp")}" sizes="{SIZES}">'
            f'{img}</picture>')


def main(root):
    photo_dir = root / 'cinematic-assets/business/photos'
    if not photo_dir.is_dir():
        raise SystemExit('responsive_photos: photo directory missing')
    changed = upgraded = 0
    for page in sorted(root.rglob('*.html')):
        html = page.read_text()
        if 'cinematic-assets/business/photos/' not in html:
            continue
        out, pos, count = [], 0, 0
        for m in IMG.finditer(html):
            out.append(html[pos:m.start()])
            new = upgrade(m, html, photo_dir)
            count += new != m.group(0)
            out.append(new)
            pos = m.end()
        out.append(html[pos:])
        if count:
            page.write_text(''.join(out))
            changed += 1
            upgraded += count
    print(f'responsive business photos: {upgraded} images on {changed} pages')
    return upgraded


if __name__ == '__main__':
    if main(Path(sys.argv[1] if len(sys.argv) > 1 else 'public')) < 1:
        raise SystemExit('responsive_photos: no business photo found to upgrade')
