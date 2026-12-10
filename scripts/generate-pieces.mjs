import {Resvg} from '@resvg/resvg-js';
import fs from 'node:fs';
import {pieceSvg} from '../src/piece-art.js';
const directory=new URL('../src/assets/pieces/',import.meta.url);fs.mkdirSync(directory,{recursive:true});
for(const color of ['w','b'])for(const type of ['p','n','b','r','q','k']){
 const svg=pieceSvg(type,color);
 const png=new Resvg(svg,{fitTo:{mode:'width',value:192}}).render().asPng();
 fs.writeFileSync(new URL(color+type+'.png',directory),png);
}
console.log('Generated 12 distinct PNG pieces from the original vector artwork.');
