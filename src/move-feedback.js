export function createMoveFeedback({settle,prepare,play}){
 const recent=new Set();
 return function notify({id,capture=false,valid=()=>true}){
  if(recent.has(id))return Promise.resolve();recent.add(id);if(recent.size>64)recent.delete(recent.values().next().value);
  // Unlock/decode during the gesture, but play only after the board arrives.
  try{Promise.resolve(prepare?.(capture)).catch(()=>{});}catch{}
  return Promise.resolve().then(()=>settle()).then(()=>{if(valid())return play(capture,{valid});}).catch(()=>{});
 };
}
