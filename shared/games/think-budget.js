// Work budgets, not mandatory waits: proven wins and forced replies finish early.
export function maximumBudget(view){
 const grid=view.grid||view.board?.().flat()||[],pieces=grid.filter(Boolean),history=Array.isArray(view.history)?view.history:Array.isArray(view.log)?view.log:typeof view.history==='function'?view.history({verbose:true}):[],plies=history.length;
 if(view.kind==='go')return pieces.length<6?280:pieces.length<60?1400:2300;
 if(view.kind==='gomoku')return pieces.length<=1?180:pieces.length<=4?420:pieces.length<12?3400:5200;
 const tactical=history.slice(-3).some(m=>m.captured||m.clash),checked=view.check||view.isCheck?.();
 if(view.kind==='chess'&&!view.hidden)return checked?5200:tactical?4800:plies<5&&pieces.length>=30?420:plies<8?1100:pieces.length>12?3400:3000;
 const concealed=pieces.filter(p=>p.type==='?'||p.revealed===false).length;
 const earlyLayout=!view.hidden||concealed>=pieces.length-plies;
 if(!checked&&!tactical&&plies<4&&pieces.length>=12&&earlyLayout)return 550+plies*100;
 if(view.kind==='army'){const unknown=pieces.filter(p=>p.type==='?'||p.revealed===false).length;return unknown>12?3600:unknown?4600:tactical?5200:pieces.length<12?3600:plies<10?2800:3800;}
 if(view.kind==='jungle'){const width=view.width||7,nearGoal=grid.some((p,i)=>p&&p.revealed!==false&&p.type!=='?'&&Math.abs(i%width-3)+Math.abs(Math.floor(i/width)-(p.color==='w'?0:8))<=3);return nearGoal||tactical?4800:pieces.length<=6?3000:plies<10?2400:3200;}
 if(view.kind==='xiangqi')return checked?5400:tactical?4800:pieces.length>20?3800:3200;
 return 3200;
}
