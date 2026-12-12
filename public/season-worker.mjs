import {seasonStudy} from './season.mjs';
self.onmessage=({data})=>{
  const result=seasonStudy(data,progress=>self.postMessage({progress}));
  self.postMessage({result});
};
