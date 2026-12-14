const soundUrls={move:new URL('./assets/sounds/wood-F.wav',import.meta.url).href,capture:new URL('./assets/sounds/wood-capture-B.wav',import.meta.url).href};
const bytes=Object.fromEntries(Object.entries(soundUrls).map(([kind,url])=>[kind,typeof window==='undefined'?Promise.resolve(null):fetch(url).then(response=>response.ok?response.arrayBuffer():null).catch(()=>null)]));
let context,compressor;const decoded=new Map();
export async function primeWoodenSound(capture=false){
 try{const Audio=window.AudioContext||window.webkitAudioContext;context||=new Audio();const resumed=context.state==='running'?Promise.resolve():context.resume(),kind=capture?'capture':'move';if(!decoded.has(kind))decoded.set(kind,bytes[kind].then(data=>data?context.decodeAudioData(data.slice(0)):null).catch(()=>null));const [buffer]=await Promise.all([decoded.get(kind),resumed]);return buffer;}catch{return null;}
}
export async function playWoodenSound(capture=false,{valid=()=>true}={}){
 try{const buffer=await primeWoodenSound(capture);if(!buffer||!valid())return;if(!compressor){compressor=context.createDynamicsCompressor();compressor.threshold.value=-4.5;compressor.knee.value=6;compressor.ratio.value=8;compressor.attack.value=.002;compressor.release.value=.08;compressor.connect(context.destination);}const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;source.playbackRate.value=capture?1:1.12;const now=context.currentTime,duration=capture?buffer.duration:.105;gain.gain.setValueAtTime(capture?2.2:.78,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration);source.connect(gain);gain.connect(compressor);source.onended=()=>{source.disconnect();gain.disconnect();};source.start(now,0,duration);}catch{}
}
