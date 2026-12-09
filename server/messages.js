export function makeMessage(input,color,existing=[],now=Date.now()) {
 if(!input||typeof input.id!=='string'||!/^[a-zA-Z0-9-]{8,80}$/.test(input.id))throw Error('消息编号无效');
 const duplicate=existing.find(m=>m.id===input.id&&m.from===color);if(duplicate)return duplicate;
 if(typeof input.text!=='string'||!input.text.trim()||input.text.length>200)throw Error('请输入 1～200 字的消息');
 if(existing.filter(m=>m.from===color&&now-m.at<10000).length>=6)throw Error('消息发送太快，稍等一下');
 return {id:input.id,from:color,text:input.text.trim(),at:now};
}
