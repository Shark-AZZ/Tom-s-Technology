import fs from 'node:fs';
import path from 'node:path';
import {chooseAi as chooseModel} from './ai-engine.js';
import {analyzeNode} from './stockfish-node.js';
import {moveFromUci,builtinCandidate} from './ai-profiles.js';
import {maximumBudget} from '../shared/games/think-budget.js';
import {Chess} from 'chess.js';
import {maximumOpening} from './engine-position.js';
export {basicAi} from './ai-engine.js';
export async function chooseAi(fen,settings,forceApi=false){if((!settings.enabled||!settings.apiKey)&&!forceApi){const result=await analyzeNode(fen,settings.difficulty,{signal:settings.signal,builtin:true,adaptive:settings.adaptive,history:settings.history,variety:true,time:settings.difficulty==='maximum'?maximumBudget({kind:'chess',grid:new Chess(fen).board().flat(),history:settings.history||[],check:new Chess(fen).isCheck()}):undefined,onProgress:settings.onProgress});const selected=settings.difficulty==='maximum'?maximumOpening(result):builtinCandidate(result,settings.difficulty,{adaptive:settings.adaptive});return {move:moveFromUci(selected),reference:Math.max(...result.rows.filter(r=>Number.isFinite(r.cp)).map(r=>r.cp)),selectedScore:result.rows.find(r=>r.uci===selected)?.cp,source:'本地 AI · Stockfish'};}return chooseModel(fen,{...settings,analyze:analyzeNode},forceApi);}
export function aiSettings(dataDir){try{return {enabled:false,baseUrl:'https://ark.cn-beijing.volces.com/api/v3',model:'doubao-seed-2-1-lite-260915',apiKey:'',...JSON.parse(fs.readFileSync(path.join(dataDir,'ai-settings.json'),'utf8'))};}catch{return {enabled:false,baseUrl:'https://ark.cn-beijing.volces.com/api/v3',model:'doubao-seed-2-1-lite-260915',apiKey:''};}}
export function publicAiSettings(dataDir){const {apiKey,...settings}=aiSettings(dataDir);return {...settings,hasKey:!!apiKey};}
export function saveAiSettings(dataDir,input){const previous=aiSettings(dataDir),url=new URL(String(input.baseUrl||previous.baseUrl));if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw Error('API 地址应为 HTTP / HTTPS 地址');const settings={enabled:!!input.enabled||!!String(input.apiKey||'').trim(),baseUrl:url.href.replace(/\/$/,''),model:String(input.model||'').trim().slice(0,120),apiKey:input.clearKey?'':String(input.apiKey||previous.apiKey).trim()};if(settings.enabled&&!settings.model)throw Error('请填写模型名称');fs.mkdirSync(dataDir,{recursive:true});fs.writeFileSync(path.join(dataDir,'ai-settings.json'),JSON.stringify(settings));return publicAiSettings(dataDir);}
