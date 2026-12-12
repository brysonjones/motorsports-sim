import {build} from 'esbuild';
// Self-contained review files. The deployed page reads the same resources over HTTP.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';

const out=resolve(process.argv[2] || 'previews');
await mkdir(out,{recursive:true});
const read=(path,encoding='utf8')=>readFile(new URL('../public/'+path,import.meta.url),encoding);
const inline=async(path,type)=>'data:'+type+';base64,'+await read(path,'base64');
const licenses=await Promise.all(['data/SOURCES.txt','data/TUM-LICENSE.txt','data/GPL-3.0.txt','THREE-LICENSE.txt','data/LICENSE.txt','fonts/archivo-LICENSE.txt',
  'fonts/plex-mono-LICENSE.txt'].map(path=>read(path)));
const html=(await read('index.html'))
  .replace('href="mark.svg"', 'href="'+await inline('mark.svg','image/svg+xml')+'"')
  .replace(/<link rel="preload"[^>]*>/,'')
  .replace(/<link rel="stylesheet"[^>]*>/g,'');
const css=((await read('brand.css'))+'\n'+await read('ui.css')+await read('studio.css'))
  .replace('./fonts/archivo.woff2',await inline('fonts/archivo.woff2','font/woff2'))
  .replace('./fonts/plex-mono.woff2',await inline('fonts/plex-mono.woff2','font/woff2'))
  .replace('grain.png',await inline('grain.png','image/png'));
const bundle=async path=>(await build({
  entryPoints:[new URL('../public/'+path,import.meta.url).pathname],
  write:false,bundle:true,format:'esm',minify:true,target:'es2022'
})).outputFiles[0].text;
let app=await bundle('app.mjs');
for(const worker of ['search.mjs','season-worker.mjs']){
  if(!app.includes('./'+worker))continue;
  const src='data:text/javascript;base64,'+Buffer.from(await bundle(worker)).toString('base64');
  app=app.replace('./'+worker,()=>src);
}
for(const file of ['data/calendar.json','data/Suzuka.csv']){
  const data=await inline(file,file.endsWith('csv')?'text/csv':'application/json');
  app=app.replace('./'+file,()=>data);
}
for (const theme of ['grand-prix','club-green','pacific']) {
  const standalone=html.replace('data-palette="pacific"','data-palette="'+theme+'"')
    .replace('</head>',()=>'<style>'+css+'</style></head>')
    .replace('<script type="module" src="app.mjs"></script>',()=>'<script type="module">'+app+'</script>');
  await writeFile(join(out,theme+'.html'),standalone+'\n<!--\n'+licenses.join('\n')+'\n-->\n');
}
