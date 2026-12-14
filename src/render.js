import {prepareBoardMotion} from './board-motion.js';
import {prepareUiMotion} from './ui-motion.js';
// Keep the board, square buttons and decoded piece images alive across status,
// selection and connection updates. Replacing app.innerHTML caused mobile flashes.
function key(node){return node.nodeType===1?(node.id||node.getAttribute('data-dom-key')||node.getAttribute('data-sq')||node.getAttribute('data-player')):null;}
function compatible(a,b){return a&&a.nodeType===b.nodeType&&(a.nodeType!==1||a.tagName===b.tagName)&&key(a)===key(b);}
function patch(old,next){
 if(old.nodeType!==1){if(old.nodeValue!==next.nodeValue)old.nodeValue=next.nodeValue;return;}
 const face=next.getAttribute('data-piece-face'),sameFace=face!==null&&face===old.getAttribute('data-piece-face');
 for(const attr of [...old.attributes])if(!next.hasAttribute(attr.name))old.removeAttribute(attr.name);
 for(const attr of next.attributes)if(old.getAttribute(attr.name)!==attr.value)old.setAttribute(attr.name,attr.value);
 if(!sameFace)children(old,next);
}
function children(old,next){
 const transient=[...old.childNodes].filter(node=>node.nodeType===1&&node.hasAttribute('data-transient-motion'));for(const node of transient)node.remove();
 const keyed=new Map([...old.childNodes].filter(key).map(node=>[key(node),node]));let cursor=old.firstChild;
 for(const desired of [...next.childNodes]){
  let current=key(desired)?keyed.get(key(desired)):cursor;
  if(!compatible(current,desired)){current=desired.cloneNode(true);old.insertBefore(current,cursor);}
  else{if(current!==cursor)old.insertBefore(current,cursor);patch(current,desired);}
  cursor=current.nextSibling;
 }
 while(cursor){const next=cursor.nextSibling;cursor.remove();cursor=next;}
 for(const node of transient)old.append(node);
}
export function renderApp(root,html){const template=root.ownerDocument.createElement('template');template.innerHTML=html;const motion=prepareBoardMotion(root,template.content),ui=prepareUiMotion(root,template.content);children(root,template.content);motion();ui();}
