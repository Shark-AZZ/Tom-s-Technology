// Work budgets, not mandatory waits: proven wins and forced replies finish early.
export function maximumBudget(view){
 const pieces=view.grid.filter(Boolean),plies=(view.history||view.log||[]).length;
 if(view.kind==='gomoku')return pieces.length<4?900:pieces.length<12?2800:4400;
 if(view.kind==='chess'&&!view.hidden)return view.check?4800:plies<8?2200:pieces.length>12?3800:3000;
 if(view.kind==='army')return view.hidden?3200:4200;
 if(view.kind==='jungle')return pieces.length<=6?3000:3600;
 if(view.kind==='xiangqi')return view.check?4800:pieces.length>20?4000:3400;
 return 3200;
}
