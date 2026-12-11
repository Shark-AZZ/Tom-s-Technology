import {parentPort,workerData} from 'node:worker_threads';import {analyzeGame} from '../shared/games/search.js';
try{parentPort.postMessage({ok:true,...await analyzeGame(workerData.view,workerData.level)});}catch(e){parentPort.postMessage({ok:false,message:e.message});}
