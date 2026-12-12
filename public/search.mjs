import {optimize} from './study.mjs';
self.onmessage=({data:{route,config,level,keys}})=>{
  const study=optimize(route,config,level,keys,(count,time)=>self.postMessage({count,time}));
  self.postMessage({study});
};
