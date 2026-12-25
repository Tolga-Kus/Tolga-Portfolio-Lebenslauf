/** A local capacity model, not an actual saving or cash-flow calculation. */
export const ROI_FIELDS = ['volume','before','after','rate','monthly','setup'];

export function calculateRoi(values) {
  if(!values || ROI_FIELDS.some(key=>typeof values[key]!=='number'||!Number.isFinite(values[key])||values[key]<0))return null;
  const {volume,before,after,rate,monthly,setup}=values;
  if(!Number.isSafeInteger(volume))return null;
  const hours=volume*(before-after)/60;
  const netCents=Math.round((hours*rate-monthly)*100);
  if(!Number.isFinite(hours)||!Number.isSafeInteger(netCents))return null;
  const net=netCents===0?0:netCents/100;
  const payback=net>0?setup/net:null;
  if(payback!==null&&!Number.isFinite(payback))return null;
  return {hours,net,payback};
}

export function wireRoi(form,root=document) {
  if(!form)return;
  const targets=['hours','net','payback'].map(id=>root.getElementById(id));
  if(targets.some(el=>!el))return;
  const fields=ROI_FIELDS.map(key=>form.querySelector('[name="'+key+'"]'));
  if(fields.some(el=>!el))return;
  const update=()=>{
    const values={};
    for(let i=0;i<fields.length;i++){
      const field=fields[i];
      const valid=field.value.trim()!==''&&field.validity.valid&&Number.isFinite(field.valueAsNumber)&&field.valueAsNumber>=0;
      if(valid)field.removeAttribute('aria-invalid');else field.setAttribute('aria-invalid','true');
      values[ROI_FIELDS[i]]=valid?field.valueAsNumber:NaN;
    }
    const result=calculateRoi(values);
    const [hours,net,payback]=targets;
    if(!result){
      hours.textContent='–';net.textContent='–';
      payback.textContent='Bitte alle Felder mit gültigen, nicht negativen Werten ausfüllen.';
      return;
    }
    hours.textContent=result.hours.toLocaleString('de-DE',{maximumFractionDigits:1,signDisplay:'exceptZero'})+' Std.';
    net.textContent=result.net.toLocaleString('de-DE',{style:'currency',currency:'EUR'});
    payback.textContent=result.payback===null?'Kein positiver rechnerischer Rückfluss':result.payback.toLocaleString('de-DE',{maximumFractionDigits:1})+' Monate';
  };
  form.addEventListener('input',update);update();
}
