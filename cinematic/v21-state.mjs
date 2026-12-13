// Deterministic local mission state; no provider credentials, network actions or customer data.
export function begin(id){return {id,phase:-1,status:'ready'}}
export function advance(state){
 if(!['ready','running'].includes(state.status))return state;
 const phase=state.phase+1;
 if(phase===3)return {...state,phase,status:'review'};
 if(phase>=0&&phase<=2)return {...state,phase,status:'running'};
 return state;
}
export function decide(state,approved){
 if(state.status!=='review')return state;
 return {...state,phase:approved?4:3,status:approved?'complete':'deferred'};
}
