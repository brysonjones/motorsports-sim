import {models,simulate} from './physics.mjs';

// One runner per circuit and line mode. Only send the route once. Keep at most
// two fields of full telemetry, and never queue a backlog of slider positions.
export function lapRunner(route,create=()=>new Worker(new URL('./lap-worker.mjs',import.meta.url),{type:'module'})){
  const cache=new Map();
  let job,running,timer,worker,fallback=false;
  function finish(lap){
    const {key}=running;
    running=null;
    cache.set(key,lap);
    if(cache.size>models.length*2)cache.delete(cache.keys().next().value);
    // Read the latest request even if the completed lap came from an older one.
    if(job.ready)pump();
  }
  function local(){
    worker?.terminate();worker=null;fallback=true;
    const {config,level}=running;
    setTimeout(()=>finish(simulate(route,config,level)),0);
  }
  function start(task){
    running=task;
    if(fallback)return local();
    const {config,level}=task;
    try{
      const first=!worker;
      if(first){
        worker=create();
        worker.onmessage=e=>finish(e.data);
        worker.onerror=e=>{e.preventDefault();local()};
      }
      worker.postMessage({route:first?route:undefined,config,level});
    }catch{local()}
  }
  function pump(){
    const {config,levels,field,keyFor,show}=job;
    let next,changed=false;
    for(const level of levels){
      if(field[level])continue;
      const key=keyFor(level),lap=cache.get(key);
      if(lap){
        cache.delete(key);cache.set(key,lap);
        field[level]=lap;changed=true;
      }else if(!next)next={key,level,config};
    }
    if(!running&&next)start(next);
    if(changed&&field[levels[0]])show(field.slice());
  }
  return function request(config,level,compare,show,delay=0){
    clearTimeout(timer);
    const id=JSON.stringify(config,Object.keys(config).sort());
    const levels=[level];
    if(compare)models.forEach((_,i)=>{if(i!==level)levels.push(i)});
    job={config,levels,field:models.map(()=>null),keyFor:i=>i+':'+id,show,ready:!delay};
    if(delay&&!cache.has(job.keyFor(level))){
      timer=setTimeout(()=>{job.ready=true;pump()},delay);
    }else{job.ready=true;pump()}
  };
}
