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
const moduleURL=src=>'data:text/javascript;base64,'+Buffer.from(src).toString('base64');
const lines=await inline('lines.mjs','text/javascript');
const physics=moduleURL((await read('physics.mjs')).replace('./lines.mjs',lines)
  .replace('./dynamics.mjs',await inline('dynamics.mjs','text/javascript')));
const follow=moduleURL((await read('follow.mjs')).replace('./lines.mjs',lines));
const study=moduleURL((await read('study.mjs')).replace('./physics.mjs',physics));
const search=moduleURL((await read('search.mjs')).replace('./study.mjs',study));
const garage=moduleURL((await read('garage.mjs')).replace('./study.mjs',study)
  .replace('./physics.mjs',physics).replace('./search.mjs',search)
  .replace('./help.mjs',await inline('help.mjs','text/javascript'))
  .replace('./car.mjs',await inline('car.mjs','text/javascript')));
const app=(await read('app.mjs'))
  .replace('./garage.mjs',garage)
  .replace('./physics.mjs',physics)
  .replace('./lines.mjs',lines).replace('./follow.mjs',follow)
  .replace('./data/Suzuka.csv',await inline('data/Suzuka.csv','text/csv'))
  .replace('./wheel.mjs',await inline('wheel.mjs','text/javascript'))
  .replace('./track.mjs',await inline('track.mjs','text/javascript'))
  .replace('./data/suzuka.geojson',await inline('data/suzuka.geojson','application/json'));
for (const theme of ['grand-prix','club-green','pacific']) {
  const standalone=html.replace('data-palette="pacific"','data-palette="'+theme+'"')
    .replace('</head>',()=>'<style>'+css+'</style></head>')
    .replace('<script type="module" src="app.mjs"></script>',()=>'<script type="module">'+app+'</script>');
  await writeFile(join(out,theme+'.html'),standalone+'\n<!--\n'+licenses.join('\n')+'\n-->\n');
}
