export function squareCenter(square,reverse=false){
 if(!/^[a-h][1-8]$/.test(square))return null;
 const x=square.charCodeAt(0)-97+.5,y=8-Number(square[1])+.5;
 return reverse?{x:8-x,y:8-y}:{x,y};
}
export function boardArrows(arrows,reverse=false,{showArrows=true,showGuides=false}={}){
 const valid=arrows.map(a=>({...a,start:squareCenter(a.from,reverse),end:squareCenter(a.to,reverse)})).filter(a=>a.start&&a.end&&a.from!==a.to);
 if(!valid.length||(!showArrows&&!showGuides))return '';
 const colors={hint:'var(--hint-arrow,#81e2b8)',w:'var(--white-arrow,#79c8ff)',b:'var(--black-arrow,#f4b774)'};
 return `<svg class="board-overlay" viewBox="0 0 8 8" aria-hidden="true">${showArrows?`<defs>${Object.entries(colors).map(([id,color])=>`<marker id="arrow-tip-${id}" viewBox="0 0 10 10" markerWidth=".48" markerHeight=".48" refX="8" refY="5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 L10 5 L0 10 Z" fill="${color}"/></marker>`).join('')}</defs>`:''}${valid.map(a=>{const kind=colors[a.kind]?a.kind:'hint',color=colors[kind],ends=`x1="${a.start.x}" y1="${a.start.y}" x2="${a.end.x}" y2="${a.end.y}"`;return `${showGuides?`<g class="move-guide" stroke="${color}" fill="none" opacity=".8"><line ${ends} stroke-width=".07" stroke-dasharray=".13 .13"/>${[a.start,a.end].map(p=>`<circle cx="${p.x}" cy="${p.y}" r=".37" stroke-width=".035" stroke-dasharray=".09 .08"/>`).join('')}</g>`:''}${showArrows?`<line class="move-arrow" ${ends} stroke="${color}" stroke-width=".105" stroke-linecap="round" opacity=".88" marker-end="url(#arrow-tip-${kind})"/>`:''}`;}).join('')}</svg>`;
}
