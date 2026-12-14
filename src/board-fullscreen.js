// Keep the same board and controls mounted, including on iPhone browsers that
// do not expose the document Fullscreen API.
export function createBoardFullscreen({doc=document,win=window,onChange=()=>{}}={}){
 let active=false,nativeEntered=false,savedScroll={x:0,y:0};
 function leave(){
  if(!active)return;
  active=false;nativeEntered=false;doc.documentElement.classList.remove('board-fullscreen');onChange();
  win.requestAnimationFrame(()=>win.scrollTo(savedScroll.x,savedScroll.y));
 }
 async function exit(){leave();if(doc.fullscreenElement)try{await doc.exitFullscreen();}catch{}}
 async function enter({native}={}){
  if(active)return;
  savedScroll={x:win.scrollX,y:win.scrollY};active=true;
  doc.documentElement.classList.add('board-fullscreen');onChange();
  const desktop=win.matchMedia?win.matchMedia('(hover: hover) and (pointer: fine)').matches:win.innerWidth>=761;
  if(!(native??!desktop))return;
  try{if(doc.documentElement.requestFullscreen){await doc.documentElement.requestFullscreen();if(!active&&doc.fullscreenElement){await doc.exitFullscreen();return;}nativeEntered=!!doc.fullscreenElement;}}catch{/* The fixed viewport remains usable if fullscreen is unavailable. */}
 }
 doc.addEventListener('fullscreenchange',()=>{if(doc.fullscreenElement)nativeEntered=true;else if(nativeEntered)leave();});
 doc.addEventListener('keydown',event=>{if(event.key==='Escape'&&active&&!doc.querySelector('dialog[open]')){event.preventDefault();exit();}});
 return {get active(){return active;},enter,exit,toggle:()=>active?exit():enter()};
}
