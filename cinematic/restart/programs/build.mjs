// Build only the already implemented pure calculation functions. Never publish server modules or credentials.
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {calculate} from '../visitor-ai/customer-capabilities.mjs';
import {calculateRamp} from '../visitor-ai/customer-product-factory.mjs';
export async function buildPrograms(out){
 await mkdir(out,{recursive:true});
 for(const name of ['index.html','programs.css','programs.mjs','ramp-register.html','ramp-register.mjs','ramp-register-ui.mjs','logistics-workbench.html','logistics-workbench.mjs','logistics-workbench-ui.mjs','website-builder.html','website-builder.mjs','website-builder-ui.mjs','sections-studio.html','sections-studio.mjs','sections-studio-ui.mjs','THIRD_PARTY_NOTICES.txt','daisyui-MIT.txt','website-offer-factory.mjs','cinematic-scenes.mjs','cinematic-media.mjs','cinematic-barber-master.mjs','automation-studio.html','automation-studio.mjs','automation-studio-ui.mjs','crm.html','crm.mjs','crm-ui.mjs','controlling.html','controlling.mjs','controlling-ui.mjs','mos-handoff.mjs','mos-handoff-ui.mjs','local-store.mjs','website-handoff.mjs','touchpoint-studio.html','touchpoint-studio.css','touchpoint-studio.js','touchpoint-review.mjs','chain-recipe-catalog.html','chain-recipe-catalog.css','chain-recipe-catalog.mjs','chain-recipe-catalog-ui.mjs'])await copyFile(new URL('./'+name,import.meta.url),resolve(out,name));
 await writeFile(resolve(out,'program-logic.mjs'),'export '+calculate.toString()+'\nexport '+calculateRamp.toString()+'\n','utf8');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await buildPrograms(resolve(process.argv[2]||'public/programs'));

