export function playerName(value){
 if(typeof value!=='string')throw Error('请输入昵称');
 const name=value.trim();if(!name||name.length>16||/[\u0000-\u001f\u007f]/.test(name))throw Error('请输入 1～16 字的昵称');return name;
}
