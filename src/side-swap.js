export function swapLocalSides({human='w',configs,names={w:null,b:null}}){
 const next=human==='w'?'b':'w';
 return {human:next,reverse:next==='b',configs:{w:configs.b,b:configs.w},names:{w:names.b,b:names.w}};
}
export function defaultLocalSides(seats){return seats.human==='b'?swapLocalSides(seats):{human:'w',reverse:false,configs:seats.configs,names:seats.names};}
