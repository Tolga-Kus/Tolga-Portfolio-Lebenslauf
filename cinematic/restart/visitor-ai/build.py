from pathlib import Path
import shutil, os
root=Path('public')
src=Path('cinematic/restart/visitor-ai')
out=root/'visitor-ai'
out.mkdir(exist_ok=True)
for name in ['chat.mjs','worker.mjs','advisor.mjs','advisor-data.json','cloud.mjs','knowledge.mjs','knowledge-data.json','voice.mjs','documents.mjs','vision.mjs','memory.mjs','agents.mjs','README.md']:
    shutil.copyfile(src/name,out/name)
targets=[root/'index.html']
for folder in ['saas','business','functions','lab','showcase']:
    targets.extend((root/folder).glob('*.html'))
targets.append(root/'workspace'/'index.html')
count=0
for page in targets:
    if not page.is_file(): continue
    s=page.read_text()
    if '</body>' not in s or 'data-mos-visitor-ai' in s: continue
    url=os.path.relpath(out/'chat.mjs',page.parent)
    page.write_text(s.replace('</body>',f'<script type="module" data-mos-visitor-ai src="{url}"></script></body>',1))
    count+=1
assert count>=2, 'Missing visitor assistant entry points'
print(f'V69: public visitor AI on {count} pages')
