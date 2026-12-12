// Work budgets, not mandatory waits: proven wins and forced replies finish early.
export function maximumBudget(view){
 const pieces=view.grid.filter(Boolean),plies=(view.history||view.log||[]).length;
 if(view.kind==='gomoku')return pieces.length<4?900:pieces.length<12?2800:4400;
 const history=view.history||view.log||[],tactical=history.slice(-3).some(m=>m.captured||m.clash),checked=view.check||view.isCheck?.();
 if(view.kind==='chess'&&!view.hidden)return checked?5200:tactical?4800:plies<8?1900:pieces.length>12?3400:3000;
 if(view.kind==='army')return view.hidden?3200:4200;
 if(view.kind==='jungle')return pieces.length<=6?3000:3600;
 if(view.kind==='xiangqi')return checked?5400:tactical?4800:pieces.length>20?3800:3200;
 return 3200;
}
