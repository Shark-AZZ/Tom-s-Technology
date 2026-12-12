export function createWarmEngine(factory){
 let worker=null,listener=null,initialized=false,options=new Map(),epoch=0,idleTimer;
 function destroy(){clearTimeout(idleTimer);epoch++;const old=worker;worker=null;listener=null;initialized=false;options.clear();old?.close();}
 return (line,error)=>{
  clearTimeout(idleTimer);listener={line,error};
  if(!worker){const token=++epoch;worker=factory(text=>{if(token!==epoch)return;if(String(text).split(/\r?\n/).includes('uciok'))initialized=true;listener?.line(text);},failure=>{if(token===epoch)listener?.error(failure);});}
  return {send(command){if(command==='uci'&&initialized){const current=listener;queueMicrotask(()=>{if(listener===current)current.line('uciok');});return;}const match=command.match(/^setoption name (.+) value (.+)$/);if(match){if(options.get(match[1])===match[2])return;options.set(match[1],match[2]);}worker.send(command);},close(failure){if(failure)destroy();else{listener=null;idleTimer=setTimeout(destroy,60000);idleTimer.unref?.();}}};
 };
}
