import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createGame} from '../shared/games/index.js';
import {searchPosition,levels} from '../shared/games/search.js';
import {maximumBudget} from '../shared/games/think-budget.js';
const args=Object.fromEntries(process.argv.slice(2).map(s=>s.replace(/^--/,'').split('=')));
const scale=Number(args.scale||1),pairs=Number(args.pairs||1),maxPlies=Number(args.plies||100),startPair=Number(args.start||0),file=args.out;
const custom=args.engine?(await import(pathToFileURL(args.engine))).searchGomoku:null;
let seed=Number(args.seed||71937)>>>0;const rng=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
const openings=[[],['h8','i8'],['h8','i9','g9','h9']];const rows=[];
for(let pair=startPair;pair<startPair+pairs;pair++)for(const maxSide of ['b','w']){
 const g=createGame({kind:'gomoku'}),opening=openings[pair%openings.length],moves=[];for(const to of opening)g.move({kind:'place',to});
 for(let ply=opening.length;ply<maxPlies&&!g.outcome();ply++){
  const level=g.turn()===maxSide?'maximum':'hard',budget=Math.round((level==='maximum'?maximumBudget(g):levels.hard.ms)*scale),at=performance.now();
  const r=level==='maximum'&&custom?custom(g,{budget,rng}):searchPosition(g,level,{budget,rng});
  const elapsed=Math.round(performance.now()-at),side=g.turn();g.move(r.move);moves.push({ply:ply+1,side,level,to:r.move.to,depth:r.depth,nodes:r.nodes,score:r.score,ms:elapsed});
  console.log(JSON.stringify({pair,maxSide,...moves.at(-1)}));
 }
 const outcome=g.outcome(),row={pair,maxSide,opening,scale,seed:args.seed||71937,outcome:outcome||{winner:null,reason:'ply limit'},maximumWon:outcome?.winner===maxSide,moves};rows.push(row);if(file)fs.writeFileSync(file,JSON.stringify(rows,null,2));console.log('RESULT '+JSON.stringify({...row,moves:moves.length}));
}
