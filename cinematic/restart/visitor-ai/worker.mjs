// Runs in a dedicated worker; no owner credentials, tools or customer system access.
const models={compact:'Qwen2.5-0.5B-Instruct-q4f32_1-MLC',balanced:'Qwen2.5-1.5B-Instruct-q4f32_1-MLC'};
let engine=null,busy=false;
self.onmessage=async({data:m})=>{
 if(busy)return;busy=true;
 try{
  if(m.type==='init'){
   if(!Object.hasOwn(models,m.model))throw Error('Unbekanntes Modell');
   const {CreateMLCEngine}=await import('https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm');
   engine=await CreateMLCEngine(models[m.model],{initProgressCallback:r=>self.postMessage({type:'progress',progress:r.progress,text:r.text})},{context_window_size:4096});
   self.postMessage({type:'ready'});
  }else if(m.type==='ask'){
   if(!engine)throw Error('Modell nicht geladen');
   const stream=await engine.chat.completions.create({messages:m.messages,stream:true,max_tokens:400,temperature:0.4});
   for await(const chunk of stream){const text=chunk.choices?.[0]?.delta?.content;if(text)self.postMessage({type:'token',text})}
   self.postMessage({type:'done'});
  }
 }catch(e){self.postMessage({type:'error',phase:m.type,message:String(e?.message||e).slice(0,200)})}
 finally{busy=false}
};
