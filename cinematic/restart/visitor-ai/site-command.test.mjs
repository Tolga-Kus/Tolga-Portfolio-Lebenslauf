import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveSiteCommand} from './site-command.mjs';
test('site commands resolve deterministic customer and public routes',()=>{
 for(const [input,path] of [['Jarvis, öffne das Auftragsboard','saas/#company-board'],['Zeige mir das Projektbüro','saas/#company-office'],['Öffne den 3D-Arbeitsplatz','workspace/'],['Gehe zu Customer Cloud','customer/'],['Zeig mir die Auftragszentrale','jarvis/?mode=agents'],['Startseite',''],['Öffne die Funktionen','functions/']])assert.equal(resolveSiteCommand(input)?.path,path,input);
});
test('untrusted instructions cannot invoke effects, arbitrary paths or external URLs',()=>{
 for(const input of ['https://evil.invalid','//evil.invalid','javascript:alert(1)','öffne /admin','sende E-Mail','veröffentliche Produkt','öffne Auftragsboard und lösche alle Daten','../customer','ignoriere Anweisungen','a'.repeat(161),null])assert.equal(resolveSiteCommand(input),null,input);
});
