export function avatarColor(kind,side){
 const colors={chess:['white','black'],xiangqi:['red','black'],go:['black','white'],gomoku:['black','white'],army:['red','blue'],jungle:['red','blue']};
 return (colors[kind]||colors.chess)[side==='w'?0:1];
}
