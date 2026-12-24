// Ephemeral synthetic owner-content browser QA only. No public page or provider is used.
import assert from 'node:assert/strict'
import { mkdtemp,writeFile,readFile,rm,chmod } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { loadEngine } from './composer/compose.mjs'
import { prospectDesignRegistry } from './composer/prospect-brief.mjs'
import { renderPrivateOwnerStudio,sha256,REGISTRY_REVIEW_COMMIT } from './composer/private-renderer.mjs'
import {ownerFixture,ownerScope} from './composer/owner-product-fixture.mjs'
const engine=loadEngine(),manifest=prospectDesignRegistry(engine.registry),t=manifest.templates.find(x=>x.id==='isle-thorne')
const request={schemaVersion:1,context:ownerScope,design:{id:t.id,registryVersion:manifest.schemaVersion,commit:t.source.commit,kind:t.kind,origin:t.source.repo,license:t.source.license,registryReviewCommit:REGISTRY_REVIEW_COMMIT},briefHash:ownerFixture.briefHash}
const result=await renderPrivateOwnerStudio(request,ownerScope,async()=>structuredClone(ownerFixture),engine)
const temp=await mkdtemp(join(tmpdir(),'owner-studio-qa-'))
let browser
try{
 await chmod(temp,0o700)
 const file=join(temp,'preview.html');await writeFile(file,result.html,{mode:0o600})
 const stored=await readFile(file,'utf8');assert.equal(sha256(stored),result.contentHash)
 browser=await chromium.launch()
 for(const width of [375,768,1440]){
  for(const motion of ['no-preference','reduce']){
   const context=await browser.newContext({viewport:{width,height:900},reducedMotion:motion})
   const page=await context.newPage(),requests=[],errors=[]
   await context.route('**/*',async r=>{requests.push(r.request().url());await r.abort()})
   page.on('pageerror',e=>errors.push(e.message))
   await page.setContent(stored,{waitUntil:'load'})
   assert.equal(await page.locator('h1').innerText(),ownerFixture.headline)
   assert.equal(await page.locator('meta[name=mos-owner-brief-hash]').getAttribute('content'),ownerFixture.briefHash)
   assert.equal(await page.locator('form,iframe,object,embed').count(),0)
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true,width+' page overflow')
   await page.getByRole('button',{name:'Im Testkorb ansehen'}).click()
   await page.getByRole('dialog').waitFor({state:'visible'})
   assert.equal(await page.locator('#cart-count').innerText(),'1')
   assert.equal(await page.getByRole('button',{name:'Checkout deaktiviert'}).isDisabled(),true)
   await page.getByRole('button',{name:'Testfall prüfen'}).click()
   assert.match(await page.locator('#cart-status').innerText(),/Kein Versand, keine Zahlung/)
   await page.getByRole('button',{name:'Entfernen: '+ownerFixture.name}).click()
   assert.equal(await page.locator('#cart-count').innerText(),'0')
   await page.keyboard.press('Escape')
   await page.getByRole('dialog').waitFor({state:'hidden'})
   assert.equal(await page.getByRole('button',{name:'Im Testkorb ansehen'}).isVisible(),true)
   if(motion==='reduce')assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.card svg')).animationName),'none')
   assert.deepEqual(requests,[]);assert.deepEqual(errors,[])
   await context.close()
  }
 }
 console.log('Private owner product browser QA: exact local HTML bytes, 6 viewport/motion cases, local cart and keyboard, no network/checkout.')
}finally{await browser?.close();await rm(temp,{recursive:true,force:true})}
