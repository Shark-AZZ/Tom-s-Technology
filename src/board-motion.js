const active=new WeakMap();
const selector='.multi-board';
function meta(board){try{return {context:board.dataset.motionContext,ply:Number(board.dataset.motionPly),move:JSON.parse(decodeURIComponent(board.dataset.motionAction||'%7B%7D'))};}catch{return null;}}
function stop(board){for(const animation of active.get(board)||[])animation.finish();active.delete(board);for(const ghost of board.querySelectorAll('[data-transient-motion]'))ghost.remove();}
function frame(board,from,to,next){
 const source=board.querySelector(`[data-sq="${from}"]`),target=board.querySelector(`[data-sq="${to}"]`),oldPiece=source?.querySelector('.multi-piece'),piece=oldPiece?.firstElementChild?oldPiece:next?.querySelector(`[data-sq="${to}"] .multi-piece`);
 if(!source||!target||!piece?.firstElementChild)return null;
 const clone=piece.cloneNode(true),win=board.ownerDocument.defaultView;for(const face of piece.querySelectorAll('.token,.covered-token,small')){const copy=clone.querySelector(face.tagName.toLowerCase()+(face.className?'.'+String(face.className).trim().split(/\s+/).join('.') :''));if(copy)copy.style.fontSize=win.getComputedStyle(face).fontSize;}
 return {from,to,source:source.getBoundingClientRect(),target:target.getBoundingClientRect(),rect:oldPiece?.firstElementChild?piece.getBoundingClientRect():source.getBoundingClientRect(),clone};
}
function animate(board,node,frames,options,done=()=>{}){
 if(!node?.animate){done();return;}
 const animation=node.animate(frames,{easing:'linear',...options});
 let set=active.get(board);if(!set){set=new Set();active.set(board,set);}set.add(animation);
 const clean=()=>{set.delete(animation);done();};animation.finished.then(clean,clean);
}
function ghostAt(board,step){
 const ghost=step.clone,bounds=board.getBoundingClientRect();ghost.setAttribute('data-transient-motion','');ghost.removeAttribute('data-dom-key');ghost.classList.remove('lift');
 ghost.style.cssText=`position:absolute;pointer-events:none;z-index:6;left:${step.rect.x-bounds.x}px;top:${step.rect.y-bounds.y}px;width:${step.rect.width}px;height:${step.rect.height}px;transition:none;`;
 board.append(ghost);return ghost;
}
// Read the previous board before patching it. Nothing here waits for the server
// or locks input. A confirmed optimistic move has the same ply and never replays.
export function prepareBoardMotion(root,nextRoot){
 const board=root.querySelector(selector),next=nextRoot.querySelector(selector);if(!board||!next)return ()=>{};
 const before=meta(board),after=meta(next),win=root.ownerDocument.defaultView;
 if(!before||!after)return ()=>{};
 if(before.context!==after.context||before.ply!==after.ply)stop(board);
 const backward=after.ply===before.ply-1;
 if(before.context!==after.context||Math.abs(after.ply-before.ply)!==1||win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return ()=>{};
 const original=backward?before.move:after.move,move=backward&&original.from?{...original,from:original.to,to:original.from}:original;if(!move.to)return ()=>{};
 const previousFace=!move.from?frame(board,move.to,move.to):null;
 const steps=[];
 if(move.from){const step=frame(board,move.from,move.to,backward?next:null);if(step)steps.push(step);
  if(/[kq]/.test(move.flags||'')){
   const rank=original.from.slice(1),kingSide=original.to.charCodeAt(0)>original.from.charCodeAt(0),a=(kingSide?'h':'a')+rank,b=(kingSide?'f':'d')+rank,rook=frame(board,backward?b:a,backward?a:b);if(rook)steps.push(rook);
  }
 }
 return ()=>{
  if(root.querySelector(selector)!==board)return;
  if(!move.from){const face=board.querySelector(`[data-sq="${move.to}"] .multi-piece`);if(face?.firstElementChild)animate(board,face,[{opacity:0,transform:'scale(.82)'},{opacity:1,transform:'scale(1)'}],{duration:180});else if(backward&&previousFace){const ghost=ghostAt(board,previousFace);animate(board,ghost,[{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.82)'}],{duration:180},()=>ghost.remove());}return;}
  for(const step of steps){
   const cell=board.querySelector(`[data-sq="${step.to}"]`),face=cell?.querySelector('.multi-piece'),dx=step.source.x+step.source.width/2-step.target.x-step.target.width/2,dy=step.source.y+step.source.height/2-step.target.y-step.target.height/2;
   const duration=240;
   const sourceColor=step.clone.dataset.pieceFace?.split(':')[1],targetColor=face?.dataset.pieceFace?.split(':')[1];
   if(face?.firstElementChild&&!(sourceColor&&targetColor&&sourceColor!==targetColor)){
    animate(board,cell,[{zIndex:6},{zIndex:6}],{duration});
    animate(board,face,[{transform:`translate(${dx}px,${dy}px)`},{transform:'translate(0,0)'}],{duration});
   }else{
    // In army clashes both pieces can disappear. Keep the attacker visible
    // until it reaches the battle square, then remove the temporary face.
    const ghost=ghostAt(board,step);animate(board,ghost,[{transform:'translate(0,0)'},{transform:`translate(${-dx}px,${-dy}px)`}],{duration},()=>ghost.remove());
   }
  }
 };
}
export function settleBoardMotion(root){const board=root.querySelector(selector);return Promise.allSettled([...(active.get(board)||[])].map(animation=>animation.finished));}
