// Browser bars and keyboards may resize height while scrolling; keep board sizing stable.
export function installBoardViewport(win=window,doc=document){
 let width=win.innerWidth;const touch=(win.navigator?.maxTouchPoints||0)>0||!!win.matchMedia?.('(pointer:coarse)').matches;
 const update=()=>{width=win.innerWidth;doc.documentElement.style.setProperty('--board-stable-height',Math.round(win.innerHeight)+'px');};
 update();
 win.addEventListener('resize',()=>{if(Math.abs(win.innerWidth-width)>2||(!touch&&win.innerWidth>900))update();},{passive:true});
 win.addEventListener('orientationchange',()=>setTimeout(update,200),{passive:true});
 doc.addEventListener('fullscreenchange',()=>{update();setTimeout(update,150);});
}
