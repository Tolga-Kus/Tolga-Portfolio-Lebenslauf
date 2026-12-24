import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { receiveDraft } from './jarvis-preview.mjs';
import { renderOwnerDisplay } from './owner-display.mjs';
const payload={schemaVersion:1,mode:'owner-draft-display',template:'isle-thorne',name:'Checkliste Übergabe-Test',headline:'Checkliste Übergabe-Test',description:'Rein synthetische Testbeschreibung.',benefits:['Checkliste Übergabe-Test'],targetAudience:'B2B',proposedPrice:19.9,currency:'EUR',factsLabel:'Inhalte aus intern bestätigten Entwürfen; noch keine veröffentlichten Verkaufsangaben.',sourceVersions:{product:1,landing:1,funnel:1},reviewRequired:true,published:false,externalActions:false};
const canon=x=>Array.isArray(x)?'['+x.map(canon).join(',')+']':x!==null&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x);
const brief={...payload,presentationHash:'sha256:'+createHash('sha256').update(canon(payload)).digest('hex')};
test('private display verifies hash, rejects extra data and has no publish authority',async()=>{
 const result=await renderOwnerDisplay(brief);assert.match(result.html,/19,90/);assert.match(result.html,/mos-owner-display-hash/);assert.doesNotMatch(result.html,/mos-owner-brief-hash/);assert.equal(result.published,false);assert.equal(result.externalActions,false);
 for(const bad of [{...brief,proposedPrice:99},{...brief,token:'secret'},{...brief,ownerId:'foreign'},{...brief,name:'<script>test</script>'},{...brief,published:true}])await assert.rejects(()=>renderOwnerDisplay(bad));
});
test('one-shot fixed-origin opener receives acknowledged preview, wrong origin/source ignored',async()=>{
 const opener={messages:[],postMessage(m,o){this.messages.push([m,o])}};let listener;const win={opener,addEventListener(_,fn){listener=fn},removeEventListener(){listener=null}};let rendered=0;
 receiveDraft(win,()=>assert.fail('wrong normal route'),async d=>{await renderOwnerDisplay(d);rendered++});
 const send=(origin,source)=>listener?.({origin,source,data:{type:'mos.design.owner.import.v1',brief}});
 await send('https://evil.example',opener);await send('https://maschine-ui-pro.vercel.app',{});assert.equal(rendered,0);
 await send('https://maschine-ui-pro.vercel.app',opener);await send('https://maschine-ui-pro.vercel.app',opener);assert.equal(rendered,1);assert.deepEqual(opener.messages.at(-1),[{type:'mos.design.owner.result.v1',ok:true},'https://maschine-ui-pro.vercel.app']);assert.equal(win.opener,null);
});
