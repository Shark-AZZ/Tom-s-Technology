export function woodenSamples(rate=44100){
 const samples=new Float32Array(Math.ceil(rate*.16));let seed=94131,peak=0;
 for(let i=0;i<samples.length;i++){const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;
  const attack=Math.min(1,t/.0007);samples[i]=attack*(noise*Math.exp(-t*520)*.55+Math.sin(2*Math.PI*580*t)*Math.exp(-t*85)*.6+Math.sin(2*Math.PI*1430*t)*Math.exp(-t*125)*.32+Math.sin(2*Math.PI*2470*t)*Math.exp(-t*190)*.18);peak=Math.max(peak,Math.abs(samples[i]));
 }
 if(peak)for(let i=0;i<samples.length;i++)samples[i]=samples[i]/peak*.9;return samples;
}
let context,buffer;
export function playWoodenSound(capture=false){
 try{const Audio=window.AudioContext||window.webkitAudioContext;context||=new Audio();context.resume();if(!buffer){const data=woodenSamples(context.sampleRate);buffer=context.createBuffer(1,data.length,context.sampleRate);buffer.copyToChannel(data,0);}const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;source.playbackRate.value=capture?.85:1.1;gain.gain.value=capture?.9:.42;source.connect(gain);gain.connect(context.destination);source.start();source.onended=()=>{source.disconnect();gain.disconnect();};}catch{}
}
