// Only edit the staging copy. Version the entire module graph, including
// worker URLs and dynamic imports, while keeping SVG fragment IDs intact.
import {readFile, readdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const version=process.env.GITHUB_SHA?.slice(0,12);
if(!/^[0-9a-f]{12}$/.test(version))throw new Error('Missing GitHub commit SHA');
const files=['index.html',...(await readdir('site/src')).filter(f=>f.endsWith('.js')).map(f=>'src/'+f)];
for(const file of files){
  const path=join('site',file);
  const source=await readFile(path,'utf8');
  const stamped=source.replace(/(['"])(\.\.?\/[\w./-]+\.(?:m?js|css|svg|ttf|jpg))(?=['"#])/g,
    (_,quote,url)=>quote+url+'?v='+version);
  if(stamped!==source)await writeFile(path,stamped);
}
