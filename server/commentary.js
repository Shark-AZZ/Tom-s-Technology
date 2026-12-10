import {Chess} from 'chess.js';
import {moveFromUci,uciMove} from './ai-profiles.js';
export const pieceNames={p:'小兵',n:'马',b:'象',r:'车',q:'后',k:'王'};
const names=pieceNames;
export function namedMove(move){return `${names[move.piece]||'棋子'}（${move.from} → ${move.to}）`;}
export function explainMove(fen,move,row){
 const c=new Chess(fen),m=c.move(move);let plan;
 if(c.isCheckmate())plan='完成将死，结束本局。';
 else if(m.promotion)plan='将兵升变为'+names[m.promotion]+'，增强子力。';
 else if(m.flags.includes('k')||m.flags.includes('q'))plan='王车易位，保护王并连接双车。';
 else if(m.captured)plan='吃掉'+names[m.captured]+'，争取子力或局面优势。';
 else if(['d4','e4','d5','e5'].includes(m.to))plan='争夺中心，增加棋子活动空间。';
 else if(['n','b'].includes(m.piece)&&['1','8'].includes(m.from[1]))plan='发展轻子，为后续配合做准备。';
 else if(m.piece==='k')plan='调整王的位置，兼顾安全与残局活动。';
 else plan='调整'+names[m.piece]+'的位置，改善棋子配合。';
 let reply='局面仍有多种应法，需继续观察。';
 if(c.isCheckmate()||c.isStalemate()||c.isInsufficientMaterial())reply='当前局面已结束。';
 else if(row?.pv?.[0]===uciMove(m)&&row.pv[1]){try{reply='以 '+namedMove(c.move(moveFromUci(row.pv[1])))+' 回应。';}catch{}}
 let action=namedMove(m);
 if(m.san.includes('+'))action+='，同时将军';
 if(row?.mate>0)action+='；参考变化可争取 '+row.mate+' 步将死';
 return ['我方：'+plan,'对方可能：'+reply,'本步：'+action+'。'];
}
export function normalizeCommentary(value,fallback){
 const keys=['self','opponent','action'],labels=['我方：','对方可能：','本步：'];
 if(!value||!keys.every(key=>typeof value[key]==='string'&&value[key].trim()))return fallback;
 return keys.map((key,i)=>i===2?fallback[2]:labels[i]+value[key].replace(/^(?:我方|对方(?:可能|意图)?|本步|行动)[：:]\s*/,'').replace(/[\r\n]+/g,' ').trim().slice(0,70));
}
export function explainHint(fen,analysis){
 const row=analysis.rows.find(r=>r.uci===analysis.best)||analysis.rows[0],move=moveFromUci(analysis.best),c=new Chess(fen),m=c.move(move);
 return '建议 '+namedMove(m)+'。'+explainMove(fen,move,row)[0].replace(/^我方：/,'');
}
