import test from 'node:test';
import assert from 'node:assert/strict';
import {makeFilesClient,readTextFile,MAX_BYTES} from './files.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333',parent='44444444-4444-4444-8444-444444444444';
const cfg={files:true,url:'https://abcdefghijklmnopqrst.supabase.co',key:'sb_publishable_fake_key_for_test'};
const row={id,tenant_id:a,parent_id:parent,kind:'document',name:'test.txt'};
const response=rows=>new Response(JSON.stringify(rows));
test('requires separate file activation and safe provider',()=>{
 assert.throws(()=>makeFilesClient({...cfg,files:false}));
 assert.throws(()=>makeFilesClient({...cfg,url:'https://auhccyenplvtcxxjicjg.supabase.co'}));
 assert.throws(()=>makeFilesClient({...cfg,key:'sb_secret_not_public'}));
});
test('lists selected folder without requesting body and validates tenant and parent',async()=>{
 const c=makeFilesClient(cfg,async(url,o)=>{const q=new URL(url).searchParams;assert.equal(q.get('tenant_id'),'eq.'+a);assert.equal(q.get('parent_id'),'eq.'+parent);assert.ok(!q.get('select').includes('body'));assert.equal(o.headers.Authorization,'Bearer test');return response([row])});
 assert.deepEqual(await c.list('test',a,parent),[row]);
 for(const x of [{...row,tenant_id:b},{...row,parent_id:null}])await assert.rejects(makeFilesClient(cfg,async()=>response([x])).list('test',a,parent));
});
test('root folder and nested document mutations are scoped; empty insert fails',async()=>{
 const c=makeFilesClient(cfg,async(url,o)=>{const q=new URL(url).searchParams,p=JSON.parse(o.body);assert.equal(p.tenant_id,a);assert.equal(q.get('parent_id'),p.parent_id===null?'is.null':'eq.'+parent);return response([{id,...p}])});
 await c.folder('test',a,null,'Reports');await c.document('test',a,parent,'test.txt','hello');
 assert.throws(()=>c.document('test',a,parent,'payload.html','hello'));
 assert.throws(()=>c.folder('test',a,parent,'../other'));
 assert.throws(()=>c.document('test',a,parent,'test.txt','é'.repeat(MAX_BYTES)));
 await assert.rejects(makeFilesClient(cfg,async()=>response([])).folder('test',a,null,'Reports'));
});
test('preview is an exact document read, never executes HTML',async()=>{
 const text='<script>alert(1)</script>';
 const c=makeFilesClient(cfg,async(url)=>{const q=new URL(url).searchParams;assert.equal(q.get('id'),'eq.'+id);assert.equal(q.get('kind'),'eq.document');assert.ok(q.get('select').includes('body'));return response([{...row,body:text}])});
 assert.equal((await c.preview('test',a,parent,id)).body,text);
 await assert.rejects(makeFilesClient(cfg,async()=>response([{...row,id:b,body:text}])).preview('test',a,parent,id));
});
test('bounded UTF-8 file import',async()=>{
 assert.deepEqual(await readTextFile(new File(['Hallo'],'note.md')),{name:'note.md',body:'Hallo'});
 await assert.rejects(readTextFile(new File(['x'],'bad.exe')));
 await assert.rejects(readTextFile(new File(['x'.repeat(MAX_BYTES+1)],'big.txt')));
 await assert.rejects(readTextFile(new File([new Uint8Array([255,254])],'bad.txt')));
});
