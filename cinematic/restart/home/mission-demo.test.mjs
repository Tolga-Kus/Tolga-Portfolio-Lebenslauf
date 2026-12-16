import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate} from '../visitor-ai/customer-capabilities.mjs';
import {runExample,formatReport} from './mission-demo.mjs';
test('ramp example uses existing calculation core',()=>{
 const result=runExample('ramp',calculate);
 assert.ok(result.lines.includes('Terminabweichung: 10 min'));
 assert.ok(result.lines.includes('Wartezeit: 15 min'));
 assert.ok(result.lines.includes('Abfertigung: 35 min'));
});
test('margin and ROI examples derive real numbers',()=>{
 const margin=runExample('margin',calculate);
 assert.match(margin.lines[1],/860/);
 assert.match(margin.lines[2],/60/);
 const roi=runExample('roi',calculate);
 assert.ok(roi.lines.includes('Zeit: 25 h pro Monat'));
 assert.match(roi.lines[1],/1[.\s]000/);
});
test('only known examples can execute; report preserves local disclaimer',()=>{
 for(const id of ['__proto__','constructor','publish',''])assert.throws(()=>runExample(id,calculate));
 assert.match(formatReport(runExample('ramp',calculate)),/Synthetische Beispieldaten/);
});
