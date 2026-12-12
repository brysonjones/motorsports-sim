import {optimize} from './study.mjs';
self.onmessage=({data:{route,config,level,keys,base}})=>{
  const study=optimize(route,config,level,keys,(count,time)=>self.postMessage({count,time}),base);
  self.postMessage({study});
};
