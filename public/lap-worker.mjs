import {simulate} from './physics.mjs';

let route;
self.onmessage=({data})=>{
  if(data.route)route=data.route;
  const {config,level}=data;
  self.postMessage(simulate(route,config,level));
};
