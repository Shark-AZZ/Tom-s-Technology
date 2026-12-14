export function createFormationPlanner(){
 let worker=null,rejectPending=null,timer=null;
 function clear(){clearTimeout(timer);timer=null;worker?.terminate();worker=null;rejectPending=null;}
 return {
  cancel(){const reject=rejectPending;clear();reject?.(new DOMException('已取消','AbortError'));},
  plan(side,used,onProgress){
   this.cancel();
   return new Promise((resolve,reject)=>{
    let latest=null;
    rejectPending=reject;
    try{worker=new Worker(new URL('./army-formation-worker.js',import.meta.url),{type:'module'});}
    catch(error){clear();reject(error);return;}
    const finish=result=>{clear();resolve(result);};
    worker.onmessage=({data})=>{
     if(data.progress){latest=data.progress;onProgress(data.progress);return;}
     if(data.ok)finish(data);else{clear();reject(Error(data.message||'布阵推演失败'));}
    };
    worker.onerror=error=>{clear();reject(Error(error.message||'布阵推演失败'));};
    timer=setTimeout(()=>{
     if(latest?.formation)finish({...latest,source:'内置 AI · 满级'});
     else{clear();reject(Error('布阵推演超时，请重试'));}
    },14500);
    worker.postMessage({side,used});
   });
  }
 };
}
