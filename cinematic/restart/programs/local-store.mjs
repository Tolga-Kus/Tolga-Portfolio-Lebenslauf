// Validated browser-local persistence for the program pages. Data never leaves the device.
// load() returns {ok,value,error}; a corrupt or foreign entry is reported, never used.
const PREFIX='mos.program.';
const MAX_CHARS=500000;
export function makeStore(name,validate,storage){
 if(storage===undefined){try{storage=globalThis.localStorage;}catch{storage=null;}}
 if(!/^[a-z][a-z0-9-]{1,40}$/.test(name)||typeof validate!=='function')throw Error('Speicher nicht konfiguriert.');
 const key=PREFIX+name+'.v1';
 return Object.freeze({
  key,
  load(){
   try{
    if(!storage)return {ok:false,value:null,error:'Lokaler Speicher nicht verfügbar.'};
    const raw=storage.getItem(key);
    if(raw===null)return {ok:true,value:null,error:null};
    if(raw.length>MAX_CHARS)throw Error('size');
    return {ok:true,value:validate(JSON.parse(raw)),error:null};
   }catch{return {ok:false,value:null,error:'Gespeicherte Daten ungültig – sie wurden nicht geladen.'};}
  },
  save(value){
   try{
    if(!storage)return {ok:false,error:'Lokaler Speicher nicht verfügbar.'};
    const raw=JSON.stringify(validate(value));
    if(raw.length>MAX_CHARS)return {ok:false,error:'Daten zu groß für den lokalen Speicher.'};
    storage.setItem(key,raw);return {ok:true,error:null};
   }catch{return {ok:false,error:'Lokales Speichern fehlgeschlagen (Speicher voll oder gesperrt).'};}
  },
  clear(){try{storage?.removeItem(key);return true;}catch{return false;}}
 });
}
// CSV with formula-injection guard (=,+,-,@,tab,CR at cell start are prefixed with ').
export function toCsv(header,rows){
 const cell=v=>{let s=v===null||v===undefined?'':String(v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return /[";\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
 return '\ufeff'+[header,...rows].map(r=>r.map(cell).join(';')).join('\r\n')+'\r\n';
}
