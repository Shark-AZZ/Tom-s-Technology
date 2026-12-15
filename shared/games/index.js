import * as kidsEngine from './kids.js';
import {Chess} from 'chess.js';
import * as xiangqi from './xiangqi.js';
import * as go from './go.js';
import * as gomoku from './gomoku.js';
import * as army from './army.js';
import * as jungle from './jungle.js';
import * as covered from './covered-chess.js';
import {kinds,settings,pieceName,boardSpec} from './catalog.js';
import {clone,other,idAt,locate,sameAction,victory} from './common.js';
const engines={xiangqi,go,gomoku,army,jungle,chess:covered};
export class PositionGame {
 constructor(options={},saved=null){Object.assign(this,settings(options));const spec=boardSpec(this);this.width=spec.width;this.height=spec.height;this.side='w';this.log=[];this.quiet=0;this.phase='play';this.engine=this.kids?{...kidsEngine,values:kidsEngine.valuesFor(this.kind)}:engines[this.kind];this.used=options.used||new Set();if(saved){Object.assign(this,clone(saved.current));this.initial=clone(saved.initial);this.frames=clone(saved.frames||[]);}else{this.engine.setup(this,{used:this.used});this.initial=this.raw();this.frames=[];}}
 raw(){const {engine,used,initial,frames,...data}=this;return clone(data);}
 serialize(){return {current:this.raw(),initial:clone(this.initial),frames:clone(this.frames)};}
 fen(){return JSON.stringify([this.kind,this.hidden,this.kids||false,this.side,this.phase,this.quiet,this.go?.passes,this.grid.map(p=>p?[p.color,p.type,p.revealed,p.cover,p.public]:null)]);}
 turn(){return this.side;}
 history({verbose=false}={}){return verbose?clone(this.log):this.log.map(m=>m.san);}
 moves({verbose=false,square}={}){const list=this.phase==='setup'?[]:this.engine.actions(this);return list.filter(m=>!square||m.from===square||m.kind==='flip'&&m.to===square).map(m=>verbose?{...m,piece:this.grid[locate(this,m.from)]?.type,color:this.side,captured:this.grid[locate(this,m.to)]?.type}:m.to);}
 move(input){const a=this.moves({verbose:true}).find(m=>sameAction(m,input));if(!a)throw Error(this.isCheck()?'必须先解将':'这一步不符合规则');this.frames.push(this.raw());const side=this.side,meta=this.engine.apply(this,a);this.side=other(meta.assigned||side);this.quiet=meta.taken||meta.clash||meta.moving?.type==='p'||a.kind==='place'||a.kind==='flip'?0:this.quiet+1;const label=a.kind==='pass'?'停一手':a.kind==='flip'?'翻开棋子':a.kind==='place'?'落子':pieceName(this.kind,meta.moving?.type,side);const entry={...input,color:meta.assigned||side,piece:meta.moving?.type,assigned:meta.assigned||null,previousSide:side,captured:meta.taken?.type,capturedColor:meta.taken?.color,hiddenCapture:!!(meta.taken&&!meta.taken.revealed),secretCapture:!!meta.hiddenDefender,clash:!!meta.clash,san:a.kind==='pass'?label:label+(a.from?'（'+a.from+' → '+a.to+'）':'（'+a.to+'）')};this.log.push(entry);return entry;}
 undo(){const frame=this.frames.pop();if(!frame)return null;const last=this.log.at(-1);Object.assign(this,frame);return last;}
 reset(){const fresh=new PositionGame({...this,used:this.used});for(const key of Object.keys(this))delete this[key];Object.assign(this,fresh);}
 isCheck(){return !!this.engine.checked?.(this);}
 isCheckmate(){return this.outcome()?.reason==='将死';}
 isStalemate(){return false;} isInsufficientMaterial(){return false;}
 isThreefoldRepetition(){return this.frames.filter(f=>positionKey(f)===positionKey(this)).length>=2;}
 outcome(){if(this.phase==='setup')return null;const r=this.engine.result(this);if(r)return r;if(this.kind==='go')return null;if(this.isThreefoldRepetition())return victory(null,'三次重复局面');if(this.quiet>=200)return victory(null,'一百回合无吃子');return null;}
 setSetupFormation(side,formation){army.setFormation(this,side,formation);this.initial=this.raw();}
 setupSwap(side,from,to){if(this.kind!=='army'||this.hidden||this.phase!=='setup'||this.setupReady[side])throw Error('当前不能布阵');const a=locate(this,from),b=locate(this,to);if(a<0||b<0||!this.grid[a]||!this.grid[b]||this.grid[a].color!==side||this.grid[b].color!==side)throw Error('只能交换己方棋子');[this.grid[a],this.grid[b]]=[this.grid[b],this.grid[a]];if(!army.validSetup(this,side)){[this.grid[a],this.grid[b]]=[this.grid[b],this.grid[a]];throw Error('军旗须在大本营，地雷在后两排，炸弹不在第一排');}this.initial=this.raw();}
 confirmSetup(side,random=false){if(this.phase!=='setup')return;if(random)army.randomSetup(this,side,{used:this.used,strategic:true});else this.setupReady[side]=true;if(this.setupReady.w&&this.setupReady.b)this.phase='play';this.initial=this.raw();}
 view(viewer,ply=this.log.length,{reveal=false}={}){const source=ply<this.log.length?(this.frames[ply]||this.initial):this;const ended=reveal||!!this.outcome();const grid=source.grid.map(p=>{if(!p)return null;const visible=ended||this.open||this.kind==='army'&&!this.hidden&&(p.color===viewer||p.public)||p.revealed!==false&&!(this.kind==='army'&&!this.hidden);if(this.kind==='gomoku'&&this.hidden&&!visible&&p.color!==viewer)return null;if(visible||this.kind==='gomoku'&&p.color===viewer)return {color:p.color,type:p.type,revealed:true};return {color:!this.kids&&(['chess','xiangqi'].includes(this.kind)||this.kind==='army'&&!this.hidden)?p.color:null,type:'?',cover:p.cover,revealed:false};});const history=this.log.slice(0,ply).map(m=>{const row={...m};if(!ended&&(m.secretCapture||m.hiddenCapture&&viewer!==m.color)){delete row.captured;}if(this.kind==='army'&&!this.hidden&&m.color!==viewer&&!ended&&!this.open){delete row.piece;row.san='暗棋（'+m.from+' → '+m.to+'）';}if(this.kind==='gomoku'&&this.hidden&&m.color!==viewer&&!ended){delete row.to;row.san='暗子落下';}return row;});return {kind:this.kind,hidden:this.hidden,...(this.open?{open:true}:{}),...(this.kids?{kids:true}:{}),width:this.width,height:this.height,side:source.side,phase:source.phase,setupReady:source.setupReady,assigned:source.assigned,...(this.kind==='go'?{go:clone(source.go)}:{}),grid,history,check:ply===this.log.length&&this.isCheck(),result:ended?this.outcome():null};}
}
function positionKey(g){return JSON.stringify([g.side,g.grid.map(p=>p?[p.color,p.type,p.revealed,p.cover]:null)]);}
export class ChessGame extends Chess {
 constructor(options={},saved){super();this.kind='chess';this.hidden=false;this.width=this.height=8;if(saved)for(const a of saved.moves)this.move(a);}
 serialize(){return {moves:this.history({verbose:true}).map(({from,to,promotion})=>({from,to,promotion}))};}
 view(viewer,ply=this.history().length){const h=this.history({verbose:true}),c=ply===h.length?this:new Chess();if(c!==this)for(const a of h.slice(0,ply))c.move(a);return {kind:'chess',hidden:false,width:8,height:8,side:c.turn(),phase:'play',grid:c.board().flat().map(p=>p?{color:p.color,type:p.type,revealed:true}:null),history:c.history({verbose:true}),check:c.isCheck()};}
}
export function createGame(options={},saved){const s=settings(options);return s.kind==='chess'&&!s.hidden?new ChessGame(s,saved):new PositionGame(options,saved);}
