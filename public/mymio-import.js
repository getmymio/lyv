// Parse metadata in the operator's browser. Only these normalized fields may leave the file picker.
import {html} from './ui.js';

const obs=(operation,params={})=>({type:'integration.run',target:'obs',operation,...params});
const list=x=>Array.isArray(x)?x:[];
const string=x=>typeof x==='string'?x.trim():'';
const validId=x=>typeof x==='string' && /^[\w-]{1,80}$/.test(x);
const key=x=>string(x).normalize('NFKC').toLowerCase();

function step(s,counters){
  const source=string(s?.source),scene=string(s?.scene);
  switch(s?.action){
    case 'queue_mute':
    case 'queue_pause':
      if(typeof s.value==='boolean')return {type:'integration.run',target:'yap',operation:
        s.action==='queue_pause'?(s.value?'pause':'resume'):(s.value?'mute':'unmute')};
      break;
    case 'obs_scene': if(scene)return obs('scene',{scene});break;
    case 'obs_replay_capture': return obs('replay.save');
    case 'obs_mute':
      if(source && (s.value==null || typeof s.value==='boolean'))
        return obs('audio.'+(s.value==null?'toggle':s.value?'mute':'unmute'),{source});
      break;
    case 'obs_visibility':
      if(source && scene && (s.value==null || typeof s.value==='boolean'))
        return obs('source.'+(s.value==null?'toggle':s.value?'show':'hide'),{source,scene});
      break;
    case 'obs_media': if(source&&!s.show&&!s.scene)return obs('media.restart',{source});break;
    case 'counter_adjust':
      if(counters.has(s.counter_id)&&['set','add','reset'].includes(s.operation))
        return {type:'counter.adjust',id:s.counter_id,operation:s.operation,amount:Number(s.amount??0)};
      break;
    case 'countdown_control':
      if(['start','pause','resume','reset'].includes(s.operation))
        return {type:'timer.control',operation:s.operation==='resume'?'start':s.operation};
      break;
    case 'cue_step':
      if(['next','previous'].includes(s.direction))return {type:'cue.'+s.direction};
      break;
    case 'on_air_widget': {
      const widgets={'lower-third':'lowerThird',clock:'clock',sponsor:'sponsor',countdown:'timer'};
      if(Object.hasOwn(widgets,s.widget)&&typeof s.visible==='boolean')return {type:'widget.toggle',id:widgets[s.widget],visible:s.visible};
      break;
    }
    case 'chatbot_poll_start': {
      const p=s.settings;
      if(p&&['twitch','youtube'].includes(p.target)&&p.target===p.platform)
        return {type:'integration.run',target:p.target,operation:'poll',question:string(p.title),options:list(p.choices).map(string),duration:Number(p.duration??60)};
      break;
    }
  }
  throw new Error('unsupported or incomplete '+string(s?.action));
}
function button(row,counters){
  const behavior=row?.behavior??'press';
  if(!['press','hold','toggle','momentary'].includes(behavior))throw new Error('unsupported '+string(behavior)+' gesture');
  function lane(steps){
    if(!Array.isArray(steps)||!steps.length||steps.length>6)throw new Error('needs 1–6 actions');
    const commands=steps.map(s=>step(s,counters));
    if(commands.some(c=>c.type==='integration.run')&&(commands.length>1||behavior==='momentary'))
      throw new Error('external actions require a single, non-momentary press');
    return commands;
  }
  const item={label:string(row.label),behavior,commands:lane(row.steps)};
  if(validId(row.id))item.id=row.id;
  if(behavior==='toggle'){
    const [other,...rest]=list(row.toggle_options);
    item.primaryLabel=string(row.primary_option_label);
    item.alternateLabel=string(other?.label);
    item.alternateCommands=lane(other?.steps);
    item.variants=rest.map(o=>({label:string(o.label),commands:lane(o.steps)}));
  }else if(behavior!=='press')item.alternateCommands=lane(row.alternate_steps);
  return item;
}

export function prepareImport(data,{show,room}){
  const command={type:'mymio.import',boards:[],plans:[],counters:[]},skipped=[];
  const ids=new Set((room.counters??[]).map(c=>c.id));
  const names=new Set((room.counters??[]).map(c=>key(c.name)));
  const usable=new Set(ids);
  for(const c of list(data?.stream_counters)){
    const name=string(c?.name);
    if(!validId(c?.id)||!name||!Number.isSafeInteger(c.value)||ids.has(c.id)||names.has(key(name))){
      if(!room.counters?.some(old=>c?.id===old.id&&key(old.name)===key(name)))usable.delete(c?.id);
      skipped.push('Counter '+name+' · duplicate or invalid');continue;
    }
    command.counters.push({id:c.id,name,value:c.value});
    ids.add(c.id);usable.add(c.id);names.add(key(name));
  }
  const boards=[...list(data?.launchpad_boards)];
  const legacy=list(data?.launchpad_board?.tiles);
  if(!boards.length)for(let i=0;i<legacy.length;i+=8)boards.push({name:'Mymio '+(1+i/8),tiles:legacy.slice(i,i+8)});
  const boardNames=new Set(show.boards.map(b=>key(b.name)));
  for(const board of boards){
    const name=string(board?.name);
    if(!name||boardNames.has(key(name))){skipped.push('Board '+name+' · duplicate or missing name');continue;}
    const tiles=[];
    for(const row of list(board.tiles)){
      try{tiles.push(button(row,usable));}
      catch(err){skipped.push(name+' / '+string(row?.label)+' · '+err.message);}
    }
    if(tiles.length){command.boards.push({name,tiles});boardNames.add(key(name));}
    else skipped.push(name+' · no compatible buttons');
  }
  const planNames=new Set(show.plans.map(p=>key(p.name)));
  for(const plan of list(data?.cue_cards?.plans)){
    const name=string(plan?.title);
    if(!name||planNames.has(key(name))||!list(plan.cues).length){skipped.push('Plan '+name+' · duplicate or empty');continue;}
    const cues=plan.cues.map(row=>({title:string(row.title),notes:string(row.notes),script:string(row.script),
      scene:string(row.scene),seconds:row.seconds==null?null:Number(row.seconds)}));
    planNames.add(key(name));command.plans.push({name,cues});
    if(plan.setup)skipped.push(name+' · link the show setup manually');
  }
  return {command,skipped};
}

export function importPanel(mode){
  return `<details class="panel" data-details="mymio-import"><summary>Import production settings from Mymio</summary>
    <p>Choose the old metadata.json to review Launchpad boards, stream counters and cue plans for ${mode==='live'?'Live':'Rehearsal'}. Lyv reads the file locally and copies only supported settings. Imported counters stay hidden. Check each OBS action before use.</p>
    <p class="muted">Shortcuts, pinned status, active selections, credentials and incomplete macros stay out. Import into each mode separately.</p>
    <label>Settings file <input type="file" accept=".json,application/json" data-mymio-file></label>
    <div data-mymio-preview role="status"></div></details>`;
}
export function bindImport(root,state,send,feedback){
  const picker=root.querySelector('[data-mymio-file]');
  const target=root.querySelector('[data-mymio-preview]');
  picker.addEventListener('change',async()=>{
    const file=picker.files[0];
    target.replaceChildren();
    if(!file)return;
    picker.disabled=true;
    try{
      if(file.size>128*1024*1024)throw new Error('Choose a metadata file under 128 MB.');
      const {command,skipped}=prepareImport(JSON.parse((await file.text()).replace(/^\uFEFF/,'')),state);
      if(!target.isConnected)return;
      const labels=[...command.boards.map(b=>'Board · '+b.name+' ('+b.tiles.map(t=>t.label).join(', ')+')'),
        ...command.counters.map(c=>'Counter · '+c.name+' ('+c.value+')'),...command.plans.map(p=>'Cue plan · '+p.name)];
      const bullets=items=>`<ul>${items.map(s=>`<li>${html(s)}</li>`).join('')}</ul>`;
      target.innerHTML=(labels.length?bullets(labels):'<p>No new compatible items found.</p>')+
        (skipped.length?'<h3>Left out</h3>'+bullets(skipped):'');
      if(!labels.length)return;
      const submit=document.createElement('button');
      submit.type='button';submit.textContent='Import '+labels.length+' items into '+state.mode;
      submit.addEventListener('click',async()=>{
        submit.disabled=true;
        try{await send(command);feedback('Imported '+labels.length+' items. Your current board and plan are unchanged.');}
        catch(err){feedback(err.message,true);submit.disabled=false;}
      });
      target.append(submit);
    }catch(err){target.textContent=err instanceof SyntaxError?'Choose a valid Mymio JSON file.':err.message;}
    finally{picker.value='';picker.disabled=false;}
  });
}
