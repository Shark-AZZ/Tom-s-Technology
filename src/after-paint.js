// Background tabs and low-power mobile browsers may suspend animation frames.
// Paint first when frames are available, but never leave a network action queued.
export function afterPaint(fn,{frame=requestAnimationFrame,setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let done=false;const run=()=>{if(done)return;done=true;clearTimer(timer);fn();},timer=setTimer(run,80);
 frame(()=>frame(run));
}
