from pathlib import Path
from html.parser import HTMLParser
import re, json, shutil
root=Path('public');src=Path('cinematic/restart/business');out=root/'cinematic-assets/business';out.mkdir(parents=True,exist_ok=True)
class Media(HTMLParser):
    def __init__(self):super().__init__();self.images={}
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='section' and a.get('data-project') and a.get('data-image'):self.images[a['data-project']]=a['data-image']
p=root/'index.html';s=p.read_text();m=Media();m.feed(s)
assert len(m.images)==10
(out/'original-media.json').write_text(json.dumps(m.images,ensure_ascii=False))
for key,old in m.images.items():
    assert (root/old).is_file()
    shutil.copyfile(src/'visuals'/f'{key}.svg',out/f'{key}.svg')
    new=f'./cinematic-assets/business/{key}.svg'
    # Replace the selection-specific source only; archive retains original evidence.
    old_attr=f'data-project="{key}" data-image="{old}"'
    assert s.count(old_attr)==1
    s=s.replace(old_attr,f'data-project="{key}" data-image="{new}"')
    section=re.compile(r'(<section[^>]*data-project="'+re.escape(key)+r'"[^>]*>.*?<img class="static-project" src=")'+re.escape(old)+r'(")',re.S)
    s,n=section.subn(lambda m:m[1]+new+m[2],s,count=1)
    assert n==1
p.write_text(s)
print('V45: ten original project-specific SVG illustrations, original media preserved')
