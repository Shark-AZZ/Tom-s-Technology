export const kinds={
 chess:{name:'国际象棋',width:8,height:8,first:'白方',second:'黑方',hiddenName:'揭棋（自定义）',board:'chess'},
 xiangqi:{name:'象棋',width:9,height:10,first:'红方',second:'黑方',hiddenName:'揭棋',board:'xiangqi'},
 go:{name:'围棋',width:19,height:19,first:'黑方',second:'白方',board:'go'},
 gomoku:{name:'五子棋',width:15,height:15,first:'黑方',second:'白方',hiddenName:'暗子（自定义）',board:'gomoku'},
 army:{name:'军棋',width:5,height:12,first:'红方',second:'蓝方',hiddenName:'翻棋',board:'army'},
 jungle:{name:'斗兽棋',width:7,height:9,first:'红方',second:'蓝方',hiddenName:'翻棋',board:'jungle'}
};
export const kindList=Object.keys(kinds);
export function settings(input={}){const kind=input.kind||'chess';if(!kinds[kind])throw Error('棋种无效');if(input.kids===true&&kind==='gomoku')throw Error('五子棋请使用暗子玩法');const kids=kind!=='go'&&input.kids===true,hidden=kind!=='go'&&(kids||input.hidden===true);return {kind,hidden,...(kids?{kids:true}:{}),...(kind==='army'&&!hidden&&input.open===true?{open:true}:{})};}
export function settingsForMode(input={},mode='online',{defaults=false}={}){const practice=mode==='practice',s=settings(defaults?{kind:input.kind,hidden:input.kind==='army'&&practice}:input);if(s.kind==='army'&&!s.hidden){if(practice)s.open=true;else delete s.open;}return s;}
export function boardSpec(input){const s=settings(input);return s.kids?{...kinds[s.kind],width:s.kind==='army'?5:4,height:s.kind==='army'?10:s.kind==='jungle'?4:8}:kinds[s.kind];}
export function playLabel(input){const s=settings(input);return kinds[s.kind].name+(s.kids?' · 儿童翻翻棋'+(s.kind==='chess'?'（自定义）':''):s.hidden?' · '+kinds[s.kind].hiddenName:s.kind==='army'?s.open?' · 明棋':' · 暗棋':'');}
export function sideName(kind,side){return kinds[kind]?.[side==='w'?'first':'second']||(side==='w'?'白方':'黑方');}
export const names={chess:{p:'兵',n:'马',b:'象',r:'车',q:'后',k:'王'},xiangqi:{p:'兵',n:'马',b:'象',a:'士',r:'车',c:'炮',k:'将帅'},go:{s:'棋子'},gomoku:{s:'棋子'},army:{f:'军旗',m:'地雷',z:'炸弹',e:'工兵',l:'排长',c:'连长',b:'营长',r:'团长',v:'旅长',d:'师长',g:'军长',k:'司令'},jungle:{e:'象',l:'狮',t:'虎',p:'豹',w:'狼',d:'狗',c:'猫',r:'鼠'}};
export function pieceName(kind,type,side='w'){if(kind==='xiangqi'){const chinese={w:{p:'兵',k:'帅',a:'仕',b:'相'},b:{p:'卒',k:'将',a:'士',b:'象'}};return chinese[side]?.[type]||names[kind]?.[type]||'暗子';}return names[kind]?.[type]||'暗子';}
