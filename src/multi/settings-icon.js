// A crisp gear outline, independent of emoji fonts on Android and iPhone.
const teeth=Array.from({length:32},(_,i)=>{const angle=(Math.floor(i/4)*45+[0,7,22,29][i%4]-90)*Math.PI/180,r=[8,10,10,8][i%4];return `${i?'L':'M'}${(12+Math.cos(angle)*r).toFixed(2)} ${(12+Math.sin(angle)*r).toFixed(2)}`;}).join(' ');
export const settingsIcon=`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${teeth}Z"/><circle cx="12" cy="12" r="3"/></svg>`;
