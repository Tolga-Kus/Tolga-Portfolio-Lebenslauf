// V125 original parametric building. Units are illustrative metres, not construction plans.
const rooms=Object.freeze([
 Object.freeze({id:'logistics',name:'Logistik',x:-2.2,z:-1.6,width:3.8,depth:2.6,color:0x65bcbf,route:'../programs/ramp-register.html',action:'Lieferverwaltung öffnen'}),
 Object.freeze({id:'office',name:'Büro & Kommunikation',x:2.2,z:-1.6,width:3.8,depth:2.6,color:0xc2b3f1,route:'../design/leistung-office.html',action:'Büroprozess ansehen'}),
 Object.freeze({id:'web',name:'Design Studio',x:-2.2,z:1.6,width:3.8,depth:2.6,color:0xe6b77c,route:'../programs/website-builder.html',action:'Webseiten-Builder öffnen'}),
 Object.freeze({id:'control',name:'Jarvis & Steuerung',x:2.2,z:1.6,width:3.8,depth:2.6,color:0x9bd5a5,route:'../saas/',action:'Jarvis-Prozess-Demo öffnen'})
]);
export const spatialManifest=Object.freeze({id:'mos-company-building',version:1,quality:'geometry-prototype',width:10,depth:7,height:3.2,floors:Object.freeze([0,1,2]),rooms,mediaSlots:Object.freeze(['exterior','floor','room','day','night']),provenance:'original procedural geometry'});
export function cameraTarget(floor,room=null){
 if(!spatialManifest.floors.includes(floor))throw Error('Unknown floor');
 const y=floor*spatialManifest.height;
 if(room===null)return {position:[13,y+10,14],target:[0,y+1,0]};
 const r=rooms.find(x=>x.id===room);if(!r)throw Error('Unknown room');
 return {position:[r.x+3,y+4.4,r.z+4.1],target:[r.x,y+.6,r.z]};
}
export function roomAt(id){const room=rooms.find(x=>x.id===id);if(!room)throw Error('Unknown room');return room;}
