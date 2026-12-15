import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildPrograms} from './build.mjs';
test('V110 generated public tools execute the exact shared calculation functions with no server modules',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'mos-programs-'));
 try{
  await buildPrograms(dir);
  assert.deepEqual((await readdir(dir)).sort(),['index.html','program-logic.mjs','programs.css','programs.mjs']);
  const logic=await readFile(join(dir,'program-logic.mjs'),'utf8');
  assert.doesNotMatch(logic,/node:|process\.env|fetch\(|https?:\/\/|customer_private|createHash/);
  const html=await readFile(join(dir,'index.html'),'utf8');
  assert.match(html,/form-action 'none'/);assert.match(html,/connect-src|default-src 'none'/);
  const {evaluate}=await import(pathToFileURL(join(dir,'programs.mjs')).href);
  const ramp={planned:'2026-12-15T08:00',arrival:'2026-12-15T08:10',start:'2026-12-15T08:25',end:'2026-12-15T09:00'};
  assert.match(evaluate('ramp',ramp),/Wartezeit: 15 min/);
  assert.throws(()=>evaluate('ramp',{...ramp,start:'2026-12-15T08:00'}));
  assert.match(evaluate('margin',{netRevenueCents:'59',variableCostCents:'16',fixedCostCents:'800',units:'20'}),/Ergebnis vor Steuern: 60,00/);
  assert.throws(()=>evaluate('margin',{netRevenueCents:'0.001',variableCostCents:'16',fixedCostCents:'800',units:'20'}));
  const roi={minutesSaved:'5',runsPerMonth:'300',hourlyCents:'40',monthlyCostCents:'0',setupCents:'790'};
  assert.match(evaluate('roi',roi),/0,79 Monate/);
  assert.match(evaluate('roi',{...roi,monthlyCostCents:'1000'}),/nicht erreichbar/);
  assert.throws(()=>evaluate('roi',{...roi,runsPerMonth:'1.2'}));
 }finally{await rm(dir,{recursive:true,force:true})}
});
