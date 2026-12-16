// V130: validate real generated destinations and return links; build-time only.
import {access,readFile,writeFile,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {menuEntries,sharedMenuManifest} from './site-command.mjs';
const root=resolve(process.argv[2]||'public'),base=new URL('https://menu.invalid/');
for(const entry of menuEntries){
 const url=new URL(entry.path,base);
 if(url.origin!==base.origin)throw Error('Non-local menu route: '+entry.id);
 const path=url.pathname.slice(1)+(url.pathname.endsWith('/')?'index.html':'');
 await access(join(root,path));
}
for(const folder of ['programs','design']){
 for(const name of await readdir(join(root,folder))){
  if(!name.endsWith('.html'))continue;
  const f=join(root,folder,name),s=await readFile(f,'utf8');
  if(!s.includes('</body>'))throw Error('Missing document body: '+folder+'/'+name);
  if(!s.includes('data-jarvis-menu-return'))await writeFile(f,s.replace('</body>','<footer data-jarvis-menu-return><p><a href="../jarvis/">Zum zentralen JARVIS-Funktionsmenü</a></p></footer></body>'));
 }
}
console.log('V130: '+menuEntries.length+' local menu routes verified, program/design return navigation installed.');

await writeFile(join(root,'visitor-ai','menu-manifest.json'),JSON.stringify(sharedMenuManifest(),null,2)+'\n');
