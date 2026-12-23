import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import responsive_photos as rp  # noqa: E402


class ResponsivePhotosTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        photos = self.root / 'cinematic-assets/business/photos'
        photos.mkdir(parents=True)
        for suffix in ('.jpg', '-640.jpg', '.webp', '-640.webp', '.avif', '-640.avif'):
            (photos / ('shop' + suffix)).write_bytes(b'x')

    def tearDown(self):
        self.tmp.cleanup()

    def page(self, html):
        p = self.root / 'business/index.html'
        p.parent.mkdir(exist_ok=True)
        p.write_text(html)
        return p

    def test_wraps_photo_with_avif_webp_and_dimensions(self):
        p = self.page('<img loading="lazy" src="../cinematic-assets/business/photos/shop.jpg" alt="Paket">')
        self.assertEqual(rp.main(self.root), 1)
        html = p.read_text()
        self.assertIn('type="image/avif" srcset="../cinematic-assets/business/photos/shop-640.avif 640w', html)
        self.assertIn('type="image/webp"', html)
        self.assertIn('width="1280" height="853"', html)
        self.assertIn('alt="Paket"', html)
        self.assertEqual(html.count('loading='), 1)

    def test_is_idempotent(self):
        p = self.page('<img src="./cinematic-assets/business/photos/shop.jpg" alt="">')
        rp.main(self.root)
        once = p.read_text()
        self.assertEqual(rp.main(self.root), 0)
        self.assertEqual(p.read_text(), once)

    def test_fails_closed_when_variant_missing(self):
        (self.root / 'cinematic-assets/business/photos/shop.avif').unlink()
        self.page('<img src="../cinematic-assets/business/photos/shop.jpg" alt="">')
        with self.assertRaises(SystemExit):
            rp.main(self.root)

    def test_leaves_svg_illustrations_untouched(self):
        p = self.page('<img src="../cinematic-assets/business/shop.svg" alt="">')
        self.assertEqual(rp.main(self.root), 0)
        self.assertNotIn('<picture', p.read_text())


if __name__ == '__main__':
    unittest.main()
