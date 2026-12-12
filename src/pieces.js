const sources={wp:new URL('./assets/pieces/wp.png',import.meta.url).href,wn:new URL('./assets/pieces/wn.png',import.meta.url).href,wb:new URL('./assets/pieces/wb.png',import.meta.url).href,wr:new URL('./assets/pieces/wr.png',import.meta.url).href,wq:new URL('./assets/pieces/wq.png',import.meta.url).href,wk:new URL('./assets/pieces/wk.png',import.meta.url).href,bp:new URL('./assets/pieces/bp.png',import.meta.url).href,bn:new URL('./assets/pieces/bn.png',import.meta.url).href,bb:new URL('./assets/pieces/bb.png',import.meta.url).href,br:new URL('./assets/pieces/br.png',import.meta.url).href,bq:new URL('./assets/pieces/bq.png',import.meta.url).href,bk:new URL('./assets/pieces/bk.png',import.meta.url).href};
export function piece(type,color){const src=sources[color+type];if(!src)return "";return `<img data-dom-key="piece-face" class="piece-image" src="${src}" width="100" height="100" alt="" draggable="false" decoding="sync">`;}

let warmed=false;
export function warmPieceImages(){
 if(warmed||typeof Image==='undefined')return;warmed=true;
 for(const src of Object.values(sources)){const img=new Image();img.decoding='async';img.src=src;img.decode?.().catch(()=>{});}
}
