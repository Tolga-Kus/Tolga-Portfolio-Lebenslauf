"""Build acceptance for the homepage launchpad, not a live-service claim."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import sys

class Launchpad(HTMLParser):
    def __init__(self):
        super().__init__()
        self.active = False
        self.links = []
        self.cards = 0
        self.sections = 0
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'section' and a.get('id') == 'arbeitszentrale':
            self.active = True
            self.sections += 1
        if not self.active:
            return
        if tag == 'article' and 'mission-card' in a.get('class', '').split():
            self.cards += 1
        if tag == 'a':
            self.links.append(a.get('href', ''))
    def handle_endtag(self, tag):
        if tag == 'section':
            self.active = False

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'public')
p = Launchpad()
p.feed((root / 'index.html').read_text())
expected = {
    './programs/website-builder.html', './programs/ramp-register.html',
    './programs/crm.html', './programs/automation-studio.html',
    './design/spatial-studio.html', './jarvis/?mode=advisor', './customer/',
}
assert p.sections == 1, f'Expected one canonical launchpad, got {p.sections}'
assert p.cards == 6, f'Expected six cards, got {p.cards}'
assert len(p.links) == len(expected) and set(p.links) == expected, f'Unexpected launchpad links: {p.links}'
for link in p.links:
    u = urlsplit(link)
    assert not u.scheme and not u.netloc and '..' not in u.path
    dest = root / u.path
    if u.path.endswith('/'):
        dest /= 'index.html'
    assert dest.is_file() and dest.stat().st_size > 0, str(dest)
print('Homepage mission launchpad: six cards and seven generated destinations verified.')
