// No npm packages, network access or saved workspace required.
import {access,readFile,readdir,stat} from 'node:fs/promises';
import {constants} from 'node:fs';
import {dirname,join,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {findPython} from '../src/python-finder.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const file=process.env.LYV_DATA ? resolve(process.env.LYV_DATA) : join(root,'.local','workspace.json');
const required=new Set([
  'server.mjs','tools/start-desktop.mjs','public/index.html','public/app.js','public/display.html',
  'public/pad.html','public/player.html','public/trivioza/studio.html',
  'public/teleprompter.html','public/start.html','mymio-core/agent.py',
  'mymio-core/lan_name.py','mymio-core/paths.ps1','vendor/trivioza/trivioza_runtime.py',
  'vendor/trivioza/seed.json.gz','vendor/trivioza/tv-references.json'
]);

// A checkout missing a client import can start successfully but show a blank
// dashboard. Check the browser's local imports as well as server-side ones.
async function checkFiles(){
  const {publishedGames}=await import('../src/games/room.mjs');
  await import('../server.mjs');
  const {gameTracks}=await import('../public/games/game-tracks.js');
  const {songFile}=await import('../public/games/game-sounds.js');
  for(const id of publishedGames){
    required.add('public/games/cards/'+id+'.webp');
    // A streamer can remove optional music locally. Check the full catalogue
    // for a release, without preventing an existing silent setup from starting.
    if(process.argv.includes('--require-media')){
      for(const index of gameTracks[id].keys())required.add('public/games/music/'+songFile(id,index+1));
    }
  }
  for(const view of ['hall','spire'])required.add('public/games/last-shop-'+view+'.webp');
  if(process.argv.includes('--require-media')){
    for(const lesson of ['fourth-seal','crooked-cork','aisle-99','where-the-wagons-were','boss-catch','millwater','borrowed-walls','ferry-hungry']){
      for(const ext of ['mp4','vtt'])required.add('public/games/'+lesson+'.'+ext);
      if(lesson!=='fourth-seal')required.add('public/games/'+lesson+'-vertical.mp4');
    }
  }
  for(const sheet of ['sun','pier','night','food','cooks','kit'])required.add('public/games/ferry-hungry-'+sheet+'.webp');
  for(const sheet of ['land','homes','industry','terraces'])required.add('public/games/millwater-'+sheet+'.webp');
  for(const asset of ['europe','undermine','zaun','masters','apprentices','guests','tools','oak']){
    required.add('public/games/cork-'+asset+'.webp');
  }
  for(const view of ['valley','pass','forge-wide','forge-tall','keep-wide','keep-tall']){
    required.add('public/games/seal-'+view+'.webp');
  }
  for(const name of await readdir(join(root,'public'),{recursive:true})){
    if(!/\.(?:html|js|mjs)$/.test(name)||name.startsWith('vendor'))continue;
    const source=await readFile(join(root,'public',name),'utf8');
    const pattern=name.endsWith('.html') ? /(?:src|href)="(\/[^"?]+?\.(?:js|mjs|css|svg|webp))"/g :
      /(?:\bfrom\s*|\bimport\s*\(?\s*)['"]((?:\.{1,2}\/|\/)[^'"?]+\.(?:m?js))['"]/g;
    for(const [,asset] of source.matchAll(pattern)){
      required.add(asset.startsWith('/')?'public'+asset:join('public',dirname(name),asset));
    }
  }
  for(const asset of required){
    const path=join(root,asset);
    const entry=await stat(path).catch(()=>null);
    if(!entry?.isFile()||!entry.size)throw Error('Missing '+relative(root,path)+'. Extract the complete Lyv ZIP into a new folder.');
  }
}

async function check(){
  if(Number(process.versions.node.split('.')[0])<22)throw Error('Install Node.js 22 or newer.');
  const python=await findPython();
  if(process.argv.includes('--python')){
    // Windows PowerShell 5.1 may decode child output in the OEM code page.
    console.log(JSON.stringify(python).replace(/[^\x00-\x7f]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')));
    return;
  }
  await checkFiles();
  const port=Number(process.env.LYV_PORT??8780);
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Choose LYV_PORT from 1 to 65535.');
  let parent=dirname(file);
  while(!await stat(parent).catch(()=>null)&&dirname(parent)!==parent)parent=dirname(parent);
  try{await access(parent,constants.W_OK);}
  catch{throw Error('Choose a writable Lyv folder or set LYV_DATA to a writable workspace file.');}
  console.log('Lyv files ready. Node '+process.versions.node+'. Dashboard http://127.0.0.1:'+port);
  console.log(python?'Trivioza ready. Python with SQLite found.':
    'Optional Trivioza needs Python 3.11+ with SQLite. Use Open Lyv!.cmd on Windows or set LYV_PYTHON.');
  if(!python&&process.argv.includes('--require-quiz'))process.exitCode=1;
}

check().catch(error=>{
  console.error('Lyv setup check failed. '+error.message);
  process.exitCode=1;
});
