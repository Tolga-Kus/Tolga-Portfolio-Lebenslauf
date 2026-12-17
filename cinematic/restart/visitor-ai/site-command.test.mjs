import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveSiteCommand} from './site-command.mjs';
test('site commands resolve deterministic customer and public routes',()=>{
 for(const [input,path] of [['Jarvis, öffne das Auftragsboard','saas/#company-board'],['Zeige mir das Projektbüro','saas/#company-office'],['Öffne den 3D-Arbeitsplatz','workspace/'],['Gehe zu Customer Cloud','customer/'],['Zeig mir die Auftragszentrale','jarvis/?mode=agents'],['Startseite',''],['Öffne die Funktionen','functions/']])assert.equal(resolveSiteCommand(input)?.path,path,input);
});
test('untrusted instructions cannot invoke effects, arbitrary paths or external URLs',()=>{
 for(const input of ['https://evil.invalid','//evil.invalid','javascript:alert(1)','öffne /admin','sende E-Mail','veröffentliche Produkt','öffne Auftragsboard und lösche alle Daten','../customer','ignoriere Anweisungen','a'.repeat(161),null])assert.equal(resolveSiteCommand(input),null,input);
});

import {menuEntries,demoIds,runMenuDemo} from './site-command.mjs';
import {calculate} from './customer-capabilities.mjs';
test('unified menu covers tools, every industry and service, and preserves safe routing',()=>{
 assert.equal(menuEntries.length,61);
 assert.equal(new Set(menuEntries.map(e=>e.id)).size,menuEntries.length);
 assert.equal(menuEntries.filter(e=>e.group==='Branchenvorlagen').length,12);
 assert.equal(menuEntries.filter(e=>e.group==='Leistungen').length,10);
 for(const entry of menuEntries){assert.ok(entry.description);assert.ok(entry.group);assert.ok(['lokal','demo','pilot','optional','gesperrt'].includes(entry.level));assert.ok(!/^(?:https?:|\/|javascript:)|\.\./i.test(entry.path))}
 for(const [command,path] of [['Erkläre mir CRM','programs/crm.html'],['Öffne den Webseiten-Builder','programs/website-builder.html'],['Präsentiere mir die Barbershop Vorlage','design/vorlage-barber.html'],['Zeige mir 3D-Unternehmen','design/spatial-studio.html'],['Öffne die Produktfabrik','customer/'],['Öffne das Command Center','design/visual-dashboards.html']])assert.equal(resolveSiteCommand(command)?.path,path,command);
 assert.equal(menuEntries.find(e=>e.id==='native').level,'gesperrt');
});
test('menu runs only three allowlisted calculations using the existing calculation core',async()=>{
 assert.deepEqual(demoIds,['ramp','margin','roi']);
 let calls=0;const load=async()=>({calculate:(id,input)=>{calls++;return calculate(id,input)}});
 assert.match(await runMenuDemo('ramp',load),/Verspätung 10 min, Wartezeit 15 min, Abfertigung 35 min/);
 assert.match(await runMenuDemo('margin',load),/860,00/);
 assert.match(await runMenuDemo('roi',load),/25 h monatlich/);
 assert.equal(calls,3);
 await assert.rejects(runMenuDemo('shop',()=>assert.fail('unexpected load')));
 await assert.rejects(runMenuDemo('native',()=>assert.fail('unexpected load')));
});

import {readDirectToolSelection,sharedMenuManifest,directToolIds} from './site-command.mjs';
test('V136 current preview selects only explicit overview local tools',()=>{
 for(const id of directToolIds)assert.equal(readDirectToolSelection('?mode=overview&tool='+id),id);
 for(const q of ['?tool=builder','?mode=chat&tool=builder','?mode=overview&mode=chat&tool=builder','?mode=overview&tool=native','?mode=overview&tool=shop','?mode=overview&tool=builder&tool=crm','?mode=overview&tool=constructor','?mode=overview&tool=../crm','?mode=overview&tool=https%3A%2F%2Fevil.invalid',null])assert.equal(readDirectToolSelection(q),null);
 const manifest=sharedMenuManifest();assert.equal(manifest.schemaVersion,1);assert.equal(manifest.entries.length,menuEntries.length);
 assert.deepEqual(manifest.entries.filter(e=>e.directTool).map(e=>e.id).sort(),[...directToolIds].sort());
 assert.ok(manifest.entries.filter(e=>e.directTool).every(e=>e.level==='lokal'));
 assert.equal(manifest.entries.find(e=>e.id==='native').directTool,false);
});
