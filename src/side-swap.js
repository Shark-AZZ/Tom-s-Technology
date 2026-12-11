export function swapLocalSides({human='w',reverse=false,configs},storage){
 const names={w:storage.getItem('night-name-w'),b:storage.getItem('night-name-b')};
 for(const side of ['w','b']){const value=names[side==='w'?'b':'w'];if(value===null)storage.removeItem('night-name-'+side);else storage.setItem('night-name-'+side,value);}
 return {human:human==='w'?'b':'w',reverse:!reverse,configs:{w:configs.b,b:configs.w}};
}
