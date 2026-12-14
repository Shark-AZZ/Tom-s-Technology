function enabled(node){return !!node?.animate&&!node.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;}
export function openUiMotion(node){if(enabled(node))node.animate([{opacity:0,scale:'.985'},{opacity:1,scale:'1'}],{duration:160,easing:'linear'});}
export function closeUiMotion(node){
 if(!enabled(node))return;
 const rect=node.getBoundingClientRect();if(!rect.width||!rect.height)return;
 const doc=node.ownerDocument,style=doc.defaultView.getComputedStyle(node),ghost=node.cloneNode(true);ghost.removeAttribute('id');for(const el of ghost.querySelectorAll('[id]'))el.removeAttribute('id');
 ghost.setAttribute('data-transient-ui','');ghost.setAttribute('aria-hidden','true');ghost.inert=true;
 ghost.style.cssText=`position:fixed!important;left:${rect.left}px!important;top:${rect.top}px!important;right:auto!important;bottom:auto!important;width:${rect.width}px!important;height:${rect.height}px!important;max-height:none!important;margin:0!important;transform:none!important;translate:none!important;pointer-events:none!important;z-index:2147483000!important;`;
 if(node.closest('.duel-top'))ghost.style.rotate='180deg';else ghost.style.rotate=style.rotate||'none';doc.body.append(ghost);
 const opacity=Number.parseFloat(style.opacity),effect=ghost.animate([{opacity:Number.isFinite(opacity)?opacity:1},{opacity:0}],{duration:140,easing:'linear'});effect.finished.then(()=>ghost.remove(),()=>ghost.remove());
}
function key(node){return node.id||node.closest('[data-control-side]')?.dataset.controlSide||node.className;}
export function prepareUiMotion(root,next){
 const selector='.dropdown,.kind-options',old=[...root.querySelectorAll(selector)],upcoming=new Set([...next.querySelectorAll(selector)].map(key));
 for(const node of old)if(!upcoming.has(key(node)))closeUiMotion(node);
 const existing=new Set(old.map(key));return ()=>{for(const node of root.querySelectorAll(selector))if(!existing.has(key(node)))openUiMotion(node);};
}
