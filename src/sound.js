const soundUrl=new URL('./assets/sounds/wood-F.wav',import.meta.url).href;
const bytes=typeof window==='undefined'?Promise.resolve(null):fetch(soundUrl).then(response=>response.ok?response.arrayBuffer():null).catch(()=>null);
let context,decoded;
export async function playWoodenSound(capture=false){
 try{const Audio=window.AudioContext||window.webkitAudioContext;context||=new Audio();const resumed=context.resume();decoded||=bytes.then(data=>data?context.decodeAudioData(data.slice(0)):null);const buffer=await decoded;await resumed;if(!buffer)return;const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;source.playbackRate.value=capture?1:1.12;const now=context.currentTime,duration=capture?buffer.duration:.105;gain.gain.setValueAtTime(capture?1:.24,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration);source.connect(gain);gain.connect(context.destination);source.onended=()=>{source.disconnect();gain.disconnect();};source.start(now,0,duration);}catch{}
}
