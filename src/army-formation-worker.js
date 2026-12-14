import {searchArmyFormation} from '../shared/games/army-formation.js';
self.onmessage=({data})=>{
 try{
  const result=searchArmyFormation(data.side,{used:data.used,onProgress:progress=>self.postMessage({progress})});
  self.postMessage({ok:true,...result});
 }catch(error){self.postMessage({ok:false,message:error.message});}
};
