import {createScene} from './production.js';
import {symbol} from './symbols.js';
import {html} from '../ui.js';
export const catalogue={
  dungeon:["Endless Dungeon","Adventure","Choose your hero, counter the next hit and break three seals on each of six floors. Slay the dragon by turn 60.","#ffbc83",null],
  tavern:["Shared Tavern","Cosy","Run a counter or salon. Serve your guests before their patience runs out.","#ffc981",null],
  trails:["Scent Trails","Strategy","Lead your ant past beetles, escort carriers and hatch reinforcements.","#bce78f",null],
  aquarium:["Community Aquarium","Cosy","Keep a nursery clean and release schools of gobies and angelfish.","#7ce2ed",null],
  checkpoint:["Border Checkpoint","Puzzle","Inspect one ferry each day. Check its seal, date and cargo before you clear it.","#89d7d5",null],
  climber:["Rage Climber","Skill","Race to ledge 28 on two exposed ridges. Anyone below the rising red line falls out.","#ffc180",null],
  train:["The Midnight Express","Puzzle","Staff your carriage and keep the train rolling through each station’s shortage.","#c4c3ff",null],
  farm:["Co-op Farm","Cosy","Work your own field. Time grain or fruit harvests around rain and ship enough crates together.","#dbdf80",null],
  battler:["Voting Auto-Battler","Strategy","Draft together, upgrade at your own forge and win eight battles in fourteen rounds.","#ffab98",null],
  habitat:["Who Lives Here?","Puzzle","Read the clues, restore a habitat and bring its missing residents home.","#b8ed99","neighbours"],
  post:["The Neighbourhood Post","Puzzle","Follow the invitations to deliver parcels and unlock cheaper travel for everyone.","#ffbc95","neighbours"],
  cart:["The Last Grain Cart","Strategy","Fill the granary, patrol the road and deliver provisions before the next raid.","#ffcf83","neighbours"],
  lift:["Lantern Lift","Rescue","Rig a lift above the fog. Light the beacon to carry the crews up the tree.","#ffd88d","neighbours"],
  orchard:["Orchard Apprentices","Cosy","Train a helper to pick, grade and pack fruit for a changing market.","#d0ec8d","neighbours"],
  merchant:["Dungeon Merchant Tycoon","Trade","Prepare stock for adventurers or risk your cash on a dungeon expedition.","#eca8fa","neighbours"],
  water:["Water for the City","Strategy","Expand a hillside district and divert water before the cistern runs dry.","#79eadf","cities"],
  trade:["Archipelago Trade","Strategy","Choose a cargo and sail between islands. Crowded markets drive down prices.","#ffd175","cities"],
  temple:["City of the Pantheon","Strategy","Build a sanctuary and time offerings to welcome the next procession.","#ffe4a0","cities"],
  village:["Forest Village","Survival","Stock your cabin with food and fuel. Keep the village warm for fifteen nights.","#aff1d6","cities"],
  metro:["Twitch Metropolis","Strategy","Build homes, power shops and move commuters in your own city block.","#72efff","cities"],
  food:["Rival Food Truck Street","Rivalry","Compete for tips on a street where every truck draws from the same crowd.","#ffcc94","cities"],
  party:["Chat Party","Board","Race three routes through changing hazards. Four festival contests break up the race.","#ffc978","rivals"],
  estate:["Streamopoly","Board","Choose a borough, bid for deeds and collect rent over sixteen auctions.","#88ebd1","rivals"],
  raid:["Tag-Team Raid Boss","Co-op","Read the hydra’s mark. Cover, heal or break its shield at the right moment.","#ffab84","rivals"],
  regiment:["Regiment Captains","Strategy","Lead a company through three contested fronts. Terrain and weather change the fight.","#abd9ff","rivals"],
  horde:["Endless Horde","Survival","Evolve your weapon to counter the swarms and defend a shared generator.","#6df5c2","rivals"],
  arena:["Ember Arena","PvP","Chase bounties, dodge the storm and grow your streak across six districts.","#ffc977","rivals"],
  aram:["Minion MOBA · ARAM Chaos","Tactics","Three squads pull a siege engine across the ice. Freeze cables or salvage relics.","#8ae0ff","armies"],
  corners:["Corner Wave Wars","Strategy","Build your own tower and fund a wave to break a rival fortress.","#ffc483","armies"],
  doom:["Minion MOBA · Doom Bots","Co-op","Seal the cursed gate and bank sparks to destroy the machine before the beacon falls.","#ff9d91","armies"],
  rift:["Minion MOBA · Classic Rift","Tactics","Win the bridges, shatter a gate and break the enemy heart. Redirect any order to top, mid or bot.","#87e6b7","armies"],
  air:["Borrowed Air","Puzzle","Run an underground shaft. Expand bunks while keeping heat and oxygen in balance.","#6df7f2","expeditions"],
  chaser:["The Rain Chaser","Survival","Tend a roof garden on a moving giant. Bring rainwater to the valley before the herd tires.","#ade88c","expeditions"],
  nonogram:["Community Nonogram","Puzzle","Read a stained-glass grid and restore your assigned cell on fourteen different panes.","#d8b2ff",null],
};
export const artNames=['','3D','Alpine 3D','Tactical 3D','Diorama','Tabletop 3D'];
export const artStyle=id=>['aram','doom','rift','horde','arena','raid','battler','corners','regiment'].includes(id)?3:
 ['checkpoint','nonogram','party','estate'].includes(id)?5:id==='climber'?2:['dungeon','merchant','aquarium'].includes(id)?1:4;
export const packs={};
for(const [id,card] of Object.entries(catalogue)){
  if(card[4])(packs[card[4]]??={})[id]=true;
}
export function illustration(id) {
  return `<img loading="lazy" class="gm-illustration" style="object-fit:cover" src="/games/cards/${id}.webp" alt="${html(catalogue[id][0])} game scene">`;
}

export function subscribe(live,output,change,disconnected) {
  const name=(live?'live-':'')+'games'+(output?'-output':'');
  const stream=new EventSource('/api/events?view='+name);
  stream.addEventListener('state',event=>change(JSON.parse(event.data)));
  stream.onerror=disconnected;
  return ()=>stream.close();
}

export const resultTitle=value=>({won:'Victory',lost:'Try again',draw:'Draw'}[value.end]||'Finished');

export function broadcastScene(v,portrait=false) {
  const crew=(v.crew||[]).map(p=>({...p,name:p.label})).sort((a,b)=>a.number-b.number);
  return {...v.scene,...(['dungeon','rift'].includes(v.id)?{present:!!v.animating,outcome:v.end}:{}),...(v.id==='trails'?{leading:v.leading}:{}),crew,focus:v.focus,
    viewport:portrait?{w:900,h:1600,portrait}:{w:1200,h:675,portrait}};
}

function commands(v) {
  if(v.phase==='ended'||v.phase==='paused') return '';
  if(v.id==='rift'){
    if(v.animating)return '';
    const orders=['!join','!push top','!cut mid','!guard bot','!siege','!hunt','!gank mid','!claim','!ward','!temper'];
    const tip=!v.turn?'!class ranger':'!score';
    return [...orders,tip].map((cmd,i)=>`<span class="gm-pick${i>=7?' gm-alt':''}">${cmd}</span>`).join('');
  }
  if(v.id==='dungeon'){
    if(v.animating)return '';
    const {units,floor,t,rooms}=v.scene;
    const down=units.find(m=>!m.hp);
    const dangerous=rooms.findIndex(r=>r.intent.hit>=4);
    const weak=units.filter(m=>m.hp>0&&m.hp<10).sort((a,b)=>a.hp-b.hp)[0];
    const attack=dangerous>=0?dangerous:rooms.findIndex(r=>r.intent.hit);
    const tip=down?['!rally','!revenge','!revive '+down.n+' in '+(down.slot+1)]:
      !t?['!class warden','seeker','mender','ranger']:
      floor>1&&units.some(m=>m.path==='base')?['!path force','!path grace']:
      floor>=3&&attack>=0?['!break in '+(attack+1),'!safe','!bold']:
      t%2?['!forge blade','ward','charm']:weak&&units.length>1?['!heal '+weak.n+' in '+(weak.slot+1),'!bold']:['!safe','!bold','!steady'];
    const base=['!join','!hero','!strike in '+(rooms[1].hp||v.scene.boss?2:rooms.findIndex(r=>r.hp)+1),'!skill','!guard','!cast','!search','!heal',
      dangerous<0?'!dodge':'!dodge in '+(dangerous+1)];
    return [...base,...tip].map((cmd,i)=>`<span class="gm-pick${i>=base.length?' gm-alt':''}">${html(cmd)}</span>`).join('');
  }
  const counts=new Map(v.counts?.map(({cmd,n})=>[cmd,n]));
  const picks=[...(v.choices||[]),...(v.actions||[])];
  if(v.id==='climber')picks.push({cmd:'!vault right',label:'Choose the right ridge'});
  if(!v.players)picks.unshift({cmd:'!join'});
  const explain=['arena','horde','lift','cart','climber'].includes(v.id);
  return picks.map(({cmd,label},i)=>{
    const n=v.individual?0:counts.get(cmd);
    const lead=!v.individual&&cmd===v.leading;
    const alt=i>=(v.choices?.length||0)+Number(!v.players);
    return `<span class="gm-pick${lead?' gm-picked':''}${alt?' gm-alt':''}" title="${html(label||cmd)}">${html(cmd)}${explain&&label&&!alt&&label.length<=14?' <small>'+html(label)+'</small>':''}${n?'<em>'+n+'</em>':''}</span>`;
  }).join('');
}

export function stage(root) {
  root.innerHTML=`<section class="gm-screen">
    <div class="gm-picture"></div>
    <div class="gm-head"><div></div><aside><span></span><strong></strong></aside></div>
    <div class="gm-notice"></div>
    <div class="gm-options"></div>
  </section>`;
  const screen=root.firstElementChild;
  const find=q=>screen.querySelector(q);
  const picture=createScene(find('.gm-picture')), clock=find('.gm-head strong');
  let value,imageKey,received=0;
  function updateTimer() {
    const v=value;
    if (!v) return;
    const remaining=Math.max(0,(v.remaining??0)-(performance.now()-received));
    const t=v.phase==='open'&&v.remaining!=null?Math.ceil(remaining/1000)+'s':'';
    if(clock.textContent!==t) clock.textContent=t;
    clock.classList.toggle('gm-urgent',!!t&&remaining<6000);
  }
  function draw(){
    const v=value;
    if(!v) return;
    const scene=broadcastScene(v,!!root.closest('.gm-vertical'));
    const stamp=v.id+JSON.stringify(scene);
    picture.update({...v,scene},imageKey!==stamp);
    imageKey=stamp;
  }
  function update(v) {
    value=v;
    received=performance.now();
    const [name,,,accent]=catalogue[v.id];
    screen.style.setProperty('--tone',accent);
    screen.dataset.game=v.id;
    screen.dataset.phase=v.phase;
    screen.dataset.style=artStyle(v.id);
    const head=find('.gm-head div');
    head.title=name;
    const beat=v.id==='dungeon'&&v.animating&&v.scene.combat;
    const clash=v.id==='rift'&&v.animating&&v.scene.combat;
    const stats=clash?['Wave '+clash.round+'/'+v.scene.limit,'Ruby '+clash.core[0]+' · Azure '+clash.core[1],'Resolving']:beat?['Depth '+beat.floor+'/'+v.scene.floorCount,'Turn '+beat.turn+'/'+v.scene.turnLimit,
      beat.boss?'Dragon '+beat.dragon+' HP':'Seals '+beat.rooms.filter(r=>!r.hp).length+'/3']:v.stats;
    const depth=v.id==='dungeon'&&(beat||v.scene);
    const detail=v.id==='rift'&&!clash&&v.scene.round>=12&&v.phase!=='ended'?
      [stats[0],v.scene.round>=16?'Advance · +1 damage':'Advance · ranged hit',...stats.slice(2)]:depth?.floorName?[depth.floor+'/'+v.scene.floorCount+' · '+depth.floorName,...stats.slice(1)]:stats;
    head.innerHTML=symbol(v.id)+(detail||[]).filter(stat=>!stat.startsWith('Best ')||v.id==='climber')
      .map(stat=>'<span>'+html(stat)+'</span>').join('');
    if(depth?.floorHint&&v.phase!=='ended'){
      const rule=document.createElement('b');
      rule.className='gm-floor-rule';
      rule.textContent=depth.floorHint;
      head.append(rule);
    }
    const n=v.players||0;
    find('.gm-head aside span').textContent=n?(v.queued?v.queued+' queued':v.seconds&&v.votes?v.votes+'/'+n+(v.individual?' ready':' votes'):n+' playing'):'';
    const notice=find('.gm-notice');
    const resolving=['dungeon','rift'].includes(v.id)&&v.animating&&v.phase!=='paused';
    notice.textContent=clash&&resolving?'':resolving?(v.note||''):v.phase==='paused'?'Paused':v.phase==='ended'?resultTitle(v)+'  ·  '+(v.note||v.score+' pts'):
      v.help||(v.animating?v.note:'');
    const dock=find('.gm-options');
    dock.innerHTML=commands(v);
    dock.classList.toggle('gm-dense',dock.textContent.length>68);
    updateTimer();
    draw();
  }
  const timer=setInterval(updateTimer,200);
  const orientation=new MutationObserver(draw);
  orientation.observe(root,{attributes:true,attributeFilter:['class']});
  return {update,destroy(){
    clearInterval(timer);
    orientation.disconnect();
    picture.destroy();
  }};
}

export function mountGameDisplay(display,{liveMode,monitor,status}) {
  display.classList.add('gm-output');
  const params=new URLSearchParams(location.search);
  const orientation=matchMedia('(orientation: portrait)');
  const fit=()=>display.classList.toggle('gm-vertical',params.get('layout')==='portrait'||
    (params.get('layout')!=='landscape' && orientation.matches));
  fit();
  orientation.addEventListener('change',fit);
  let stop,board,active,pending,frame;
  function hide(text) {
    cancelAnimationFrame(frame);
    frame=0;
    board?.destroy();
    board=null;
    status(text);
  }
  function open(){
    hide('Connecting to chat games…');
    stop=subscribe(liveMode,true,v=>{
      if(v.phase==='idle') return hide('Start a game and enable its OBS output.');
      if(active!==v.id){board?.destroy();board=null;active=v.id;}
      board??=stage(display);
      // A chat burst can deliver several states before OBS paints one frame.
      pending=v;
      if(!frame) frame=requestAnimationFrame(()=>{frame=0;board.update(pending);});
    },()=>hide('Reconnecting to chat games…'));
  }
  window.addEventListener('pagehide',()=>{stop?.();hide('');});
  window.addEventListener('pageshow',event=>{if(event.persisted) open();});
  open();
}
