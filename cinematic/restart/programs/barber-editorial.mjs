// Build-time only: approved local illustrative photos, no external runtime requests.
import {readFile} from 'node:fs/promises';
export async function barberEditorial(){
 const [hero,detail]=await Promise.all(['studio.jpg','detail.jpg'].map(async name=>'data:image/jpeg;base64,'+(await readFile(new URL('./barber-assets/'+name,import.meta.url))).toString('base64')));
 return {hero,detail};
}
