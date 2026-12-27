import unittest
from html.parser import HTMLParser
from quickstart import add_quickstart, CTA, NEW_CTA, BEFORE, GOALS

# Exact hero CTA and logo section anchors emitted by cinematic/restart/lumen/build.py + refine/build.py.
FIXTURE = '<main><section class="hero" data-gl><div class="wrap hero-inner">'+CTA+'<a href="#kontakt">Projekt anfragen</a><canvas id="gl-scene"></canvas></div></section>'+BEFORE+'</section><section id="dienstleistungen"></section></main>'
class Links(HTMLParser):
    def __init__(self): super().__init__(); self.target=False; self.depth=0; self.links=[]
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if tag=='section' and attrs.get('id')=='direkt-starten': self.target=True
        if self.target and tag=='a': self.links.append(attrs.get('href'))
    def handle_endtag(self,tag):
        if self.target and tag=='section': self.target=False
class QuickstartTest(unittest.TestCase):
    def test_goal_links_direct_and_exact(self):
        html=add_quickstart(FIXTURE)
        p=Links();p.feed(html)
        self.assertEqual(p.links,[row[2] for row in GOALS])
        self.assertEqual(len(set(p.links)),4)
        self.assertIn(NEW_CTA,html)
        self.assertNotIn(CTA,html)
    def test_section_after_hero_before_logos_keeps_rest(self):
        html=add_quickstart(FIXTURE)
        self.assertLess(html.index('id="gl-scene"'), html.index('id="direkt-starten"'))
        self.assertLess(html.index('id="direkt-starten"'), html.index(BEFORE))
        self.assertIn('<a href="#kontakt">Projekt anfragen</a>',html)
        self.assertIn('<section id="dienstleistungen">',html)
        self.assertIn('keine Veröffentlichung',html)
        self.assertNotIn('<script',html)
    def test_unknown_or_repeated_structure_fails_closed(self):
        for html in [FIXTURE.replace(CTA,''),FIXTURE.replace(BEFORE,''),FIXTURE+CTA,add_quickstart(FIXTURE)]:
            with self.assertRaises(ValueError): add_quickstart(html)
if __name__=='__main__': unittest.main()
