import {createPort} from './streamopoly.js';
import {createTower} from './tower-stage.js';
import {createLastShop} from './last-shop-stage.js';
import {createCork} from './cork-stage.js';
import {createAisle} from './aisle-stage.js';
import {createMillwater} from './millwater-stage.js';
import {createFerry} from './ferry-hungry-stage.js';
import {createWalls} from './borrowed-walls-stage.js';
import {createBoss} from './boss-stage.js';
import {createWagons} from './wagons-stage.js';
import {createSeal} from './seal-stage.js';
import {createGameAudio} from './game-audio.js';
import {createScene} from './production.js';
import {symbol} from './symbols.js';
import {html} from '../ui.js';
export const catalogue={
  'ferry-hungry':["Ferry Hungry","Co-op cooking","Run a floating kitchen. Toss eggs to another chef, save a rush order and feed the last ferry.","#ffbd63",null],
  'borrowed-walls':["The Empty Saddle","Succession","The duke’s horse came home alone. Back a claimant, sway three estates and make a pact before dusk.","#e9c892",null],
  millwater:["Millwater","Co-op economy","Build a riverside city, supply its homes and finish the first night tram.","#f6ba54",null],
  boss:["Boss, Catch!","Streamer vs chat","Choose a fighter and defend the bells with keyboard combos, or join chat and break through.","#ecbf78",null],
  wagons:["Where the Wagons Were","Co-op road story","Give a tool, bring a guest home and uncover the missing supper. Fill two stops for a reunion.","#ffd08a",null],
  aisle:["Aisle 99","Co-op supermarket","Five baskets block the milk delivery. Clear the till or drive the long way. Keep the shop in profit together.","#ffe399",null],
  cork:["The Crooked Cork","Potion trade","Sell a quick cure or risk a lasting dose. Recall a bad bottle or earn silver saving a rival’s licence.","#f3c076",null],
  seal:["The Fourth Seal","Court intrigue","Lead a regiment. Ransom a rival to collect their next point. Win four seals to take the throne.","#f4c370",null],
  lastshop:["Last Shop Before the Boss","Co-op crafting","Equip four heroes before the Cinder King strikes. Rush supplies and keep fighting from the workshop.","#f9c777",null],
  dungeon:["Endless Dungeon","Adventure","Choose your hero, counter the next hit and break three seals on each of six floors. Slay the dragon by turn 60.","#ffbc83",null],
  tavern:["Shared Tavern","Cosy","Run a counter or salon. Serve your guests before their patience runs out.","#ffc981",null],
  trails:["Scent Trails","Strategy","Lead your ant past beetles, escort carriers and hatch reinforcements.","#bce78f",null],
  aquarium:["Community Aquarium","Cosy","Keep a nursery clean and release schools of gobies and angelfish.","#7ce2ed",null],
  checkpoint:["Border Checkpoint","Puzzle","Inspect one ferry each day. Check its seal, date and cargo before you clear it.","#89d7d5",null],
  climber:["Rage Climber","Survival","Outclimb the rising red line. Dodge avalanches or brace, then escape at ledge 28.","#ffc180",null],
  train:["The Midnight Express","Puzzle","Staff your carriage and keep the train rolling through each station’s shortage.","#c4c3ff",null],
  farm:["Chatterfield Farm","Cosy","Tend your plot, look after the animals and deliver goods to the townsfolk. Neglected chores pay extra.","#dbdf80",null],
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
  village:["Forest Village","Survival","Work together through three blizzards. Feed the village, keep the furnace burning and follow rescue flares.","#ffce81","cities"],
  tower:["Dead Air Tower","Survival horror","Get a distress call out before blackout. Protect your neighbours or come back infected and hunt them.","#81edce",null],
  metro:["Twitch Metropolis","Strategy","Build homes, power shops and move commuters in your own city block.","#72efff","cities"],
  food:["Rival Food Truck Street","Rivalry","Compete for tips on a street where every truck draws from the same crowd.","#ffcc94","cities"],
  party:["Chat Party","Board","Race three routes through changing hazards. Four festival contests break up the race.","#ffc978","rivals"],
  estate:["Streamopoly","Board","Roll for prizes or trade across six districts. Highest net worth after 16 markets wins.","#88ebd1","rivals"],
  raid:["Tag-Team Raid Boss","Co-op","Read the hydra’s mark. Cover, heal or break its shield at the right moment.","#ffab84","rivals"],
  regiment:["Regiment Captains","Strategy","Lead a company through three contested fronts. Terrain and weather change the fight.","#abd9ff","rivals"],
  horde:["Endless Horde","Survival","Evolve your weapon to counter the swarms and defend a shared generator.","#6df5c2","rivals"],
  arena:["Ember Arena","PvP","Chase bounties, dodge the storm and grow your streak across six districts.","#ffc977","rivals"],
  aram:["Minion MOBA · ARAM Chaos","Tactics","Three squads pull a siege engine across the ice. Freeze cables or salvage relics.","#8ae0ff","armies"],
  corners:["Corner Wave Wars","Strategy","Build your own tower and fund a wave to break a rival fortress.","#ffc483","armies"],
  doom:["Minion MOBA · Doom Bots","Co-op","Seal the cursed gate and bank sparks to destroy the machine before the beacon falls.","#ff9d91","armies"],
  rift:["The League of Chatters","Tactics","Earn abilities in battle. Escort minions past the enemy tower and shatter the core.","#87e6b7","armies"],
  air:["Borrowed Air","Puzzle","Run an underground shaft. Expand bunks while keeping heat and oxygen in balance.","#6df7f2","expeditions"],
  chaser:["The Rain Chaser","Survival","Tend a roof garden on a moving giant. Bring rainwater to the valley before the herd tires.","#ade88c","expeditions"],
  nonogram:["Community Nonogram","Puzzle","Read a stained-glass grid and restore your assigned cell on fourteen different panes.","#d8b2ff",null],
};
export const artNames=['','3D','Alpine 3D','Tactical 3D','Diorama','Tabletop 3D','Retro','Pixel noir','Painted fantasy','Painted tactics','Painted tavern','Isometric 3D','Woodland','Circus','Painted city','Medieval landscape','Harbour kitchen'];
export const artStyle=id=>id==='ferry-hungry'?16:id==='borrowed-walls'?15:id==='millwater'?14:id==='boss'?13:id==='wagons'?12:id==='aisle'?11:id==='cork'?10:id==='seal'?9:id==='lastshop'?8:id==='tower'?7:['aram','doom','rift','horde','arena','raid','battler','corners','regiment'].includes(id)?3:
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
  // Use only the public roster. A parked rider keeps a number even after
  // their name leaves the roster, and an anonymous room stays anonymous.
  let scene=v.scene;
  if(scene.walls){
    const names=new Map(crew.map(p=>[p.number,p.label]));
    const seats=scene.walls.seats.map(p=>({...p,label:names.get(p.n)||'#'+p.n}));
    scene={...scene,walls:{...scene.walls,seats}};
  }
  return {...scene,...(['dungeon','rift','climber'].includes(v.id)?{present:!!v.animating,outcome:v.end}:{}),...(v.id==='trails'?{leading:v.leading}:{}),crew,focus:v.focus,
    viewport:portrait?{w:900,h:1600,portrait}:{w:1200,h:675,portrait}};
}

export function broadcastCommands(v) {
  if(v.phase==='ended'||v.phase==='paused'||v.scene.league||v.scene.port||
    ['tower','lastshop','seal','cork','aisle','wagons','boss','millwater','borrowed-walls','ferry-hungry','village'].includes(v.id))return '';
  if(v.id==='farm'&&v.scene.realtime){
    if(!v.players)return v.npcPreview?'':'<span class="gm-pick gm-alt">!join</span><span class="gm-pick">!talk Pip</span><span class="gm-pick">!sow grain</span>';
    const picks=['!join','!sow grain','!water','!reap','!work','!coop','!talk Pip','!quest','!deliver','!sell'];
    return picks.map((cmd,i)=>`<span class="gm-pick${i===4||i===6?' gm-alt':''}">${cmd}</span>`).join('');
  }
  if(v.id==='climber'){
    if(v.animating)return '';
    if(v.scene.storm){
      const {side,escapeIn,avalancheIn,riseIn}=v.scene.storm;
      const route=avalancheIn==null||escapeIn!=null&&avalancheIn>escapeIn?'!climb':'!climb '+(side?'left':'right');
      const cold=v.scene.units.some(m=>m.frost&&!m.safe);
      // Until the first climb, the rise marker already shows the start command.
      const moves=[...(escapeIn==null&&v.players<99?['!join']:[]),...(riseIn!=null?[route]:[]),'!hop','!vault','!dash','!turn','!brace','!rest',
        ...(v.scene.units.filter(m=>!m.safe).length>1?['!push']:[]),'!rope','!spikes','!route'];
      return moves.map(cmd=>cmd==='!rest'&&cold?'<span class="gm-pick gm-thaw">!rest <small>−1 frost · 3 = out</small></span>':
        `<span class="gm-pick${cmd===route?' gm-route':cmd==='!brace'?' gm-anchor':''}">${cmd}</span>`).join('');
    }
    const moves=['!join','!hop','!vault','!dash','!turn',...(v.scene.units.length>1?['!push']:[]),'!brace','!rest','!rope','!spikes'];
    return moves.map((cmd,i)=>`<span class="gm-pick${i>=moves.length-2?' gm-alt':''}"${cmd==='!push'?' style="color:#ffba80"':''}>${cmd}</span>`).join('');
  }
  if(v.id==='rift'){
    if(v.animating)return '';
    const orders=['!join'];
    if(!v.scene.people?.length||v.scene.people.some(m=>v.scene.front[m.lane]!==(m.team?-2:2)))orders.push('!push');
    orders.push('!cut mid','!guard bot','!skill','!gank mid');
    if(v.scene.people?.some(m=>m.mana>=2&&v.scene.front[m.lane]===(m.team?-2:2)&&(!v.realtime||v.scene.readyAt[m.lane]<=v.scene.now)))orders.push('!siege');
    orders.push('!hunt','!claim','!ward','!temper');
    const tip=!v.turn||v.scene.people?.some(m=>m.recovering)?'!class medic':'!score';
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
      !t?['!class warden / seeker / mender / ranger']:
      floor>1&&units.some(m=>m.path==='base')?['!path force','!path grace']:
      floor>=3&&attack>=0?['!break in '+(attack+1),'!safe','!bold']:
      t%2?['!forge blade / ward / charm']:weak&&units.length>1?['!heal '+weak.n+' in '+(weak.slot+1),'!bold']:['!safe','!bold','!steady'];
    const chests=rooms.flatMap((r,i)=>r.rune?[i+1]:[]);
    const charged=units.some(m=>m.hp&&m.rune);
    const target=v.scene.boss?rooms.findIndex(r=>!r.intent.hit):rooms.findIndex(r=>r.hp&&r.intent.hit<4);
    const base=['!join','!scout',target<0?'!strike':'!strike in '+(target+1),'!skill','!guard',
      chests.length?'!search in '+chests[t%chests.length]:'!cast',charged?'!flare':'!heal',
      dangerous<0?'!dodge':'!dodge in '+(dangerous+1)];
    return [...base,...tip].map((cmd,i)=>`<span class="gm-pick${i>=base.length?' gm-alt':''}">${html(cmd)}</span>`).join('');
  }
  const counts=new Map(v.counts?.map(({cmd,n})=>[cmd,n]));
  const picks=[...(v.choices||[]),...(v.actions||[])];
  if(!v.players)picks.unshift({cmd:'!join'});
  const explain=['arena','horde','lift','cart'].includes(v.id);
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
  const clock=find('.gm-head strong');
  let picture,renderer,gameId;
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
    const next=v.id==='ferry-hungry'?createFerry:v.id==='borrowed-walls'?createWalls:v.id==='millwater'?createMillwater:v.id==='boss'?createBoss:v.scene.wagons?createWagons:v.scene.aisle?createAisle:v.scene.cork?createCork:v.scene.seal?createSeal:v.scene.shop?createLastShop:v.scene.tower?createTower:v.scene.port?createPort:createScene;
    // Shared factories still own game-specific GPU worlds and walking labels.
    if(renderer!==next||gameId!==v.id){
      picture?.destroy();
      gameId=v.id;
      renderer=next;
      picture=renderer(find('.gm-picture'));
      screen.classList.toggle('gm-port',!!v.scene.port);
      imageKey='';
    }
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
    screen.classList.toggle('gm-league',!!v.scene.league);
    screen.classList.toggle('gm-ascent',v.id==='climber'&&!!v.scene.storm);
    screen.dataset.phase=v.phase;
    screen.dataset.style=artStyle(v.id);
    const head=find('.gm-head div');
    head.title=name;
    const beat=v.id==='dungeon'&&v.animating&&v.scene.combat;
    const clash=v.id==='rift'&&v.animating&&v.scene.combat;
    const casts=clash?clash.orders.filter(o=>o.action==='skill').length:0;
    const stats=clash?['Wave '+clash.round+'/'+v.scene.limit,'Ruby '+clash.core[0]+' · Azure '+clash.core[1],casts+' '+(casts===1?'cast':'casts')+' · '+clash.orders.filter(o=>o.ko).length+' KO']:beat?['Depth '+beat.floor+'/'+v.scene.floorCount,'Turn '+beat.turn+'/'+v.scene.turnLimit,
      beat.boss?'Dragon '+beat.dragon+' HP':'Seals '+beat.rooms.filter(r=>!r.hp).length+'/3']:v.stats;
    const depth=v.id==='dungeon'&&(beat||v.scene);
    const quietFarm=v.id==='farm'&&v.scene.realtime&&!v.players&&v.phase!=='ended';
    const detail=quietFarm?['NPCs only']:v.id==='rift'&&!clash&&v.scene.round>=12&&v.phase!=='ended'?
      [stats[0],v.scene.round>=16?'Siege +1':'Advance ×2',...stats.slice(2)]:depth?.floorName?[depth.floor+'/'+v.scene.floorCount+' · '+depth.floorName,...stats.slice(1)]:stats;
    head.innerHTML=(v.id==='farm'||depth?'':symbol(v.id))+(detail||[]).filter(stat=>!stat.startsWith('Best ')||v.id==='climber')
      .map(stat=>'<span>'+html(stat)+'</span>').join('');
    if(depth?.floorHint&&v.phase!=='ended'){
      const rule=document.createElement('b');
      rule.className='gm-floor-rule';
      rule.textContent=depth.floorHint;
      head.append(rule);
    }
    const win=v.id==='climber'&&v.scene.finish;
    const n=v.realtime&&v.id==='climber'?v.scene.units.length:v.players||0;
    find('.gm-head aside span').textContent=win?n+' survived':n?(v.queued?v.queued+' queued':v.seconds&&v.votes?v.votes+'/'+n+(v.individual?' ready':' votes'):n+' playing'):'';
    const notice=find('.gm-notice');
    const resolving=['dungeon','rift','climber'].includes(v.id)&&v.animating&&v.phase!=='paused';
    notice.textContent=v.scene.results?'':win?`#${win.n} reached the summit · ${(win.elapsedMs/1000).toFixed(2)}s`:(clash||v.id==='climber')&&resolving?'':resolving?(v.note||''):v.phase==='paused'?'Paused':v.phase==='ended'?resultTitle(v)+'  ·  '+(v.note||v.score+' pts'):
      v.help||(v.animating?v.note:'');
    if(v.id==='climber'&&v.scene.storm){
      const frozen=v.scene.replay?.events.some(e=>e.result==='frozen');
      notice.textContent=v.phase==='paused'?'Paused':v.phase!=='ended'?v.help||'':
        win?`First to the summit · #${win.n} · ${(win.elapsedMs/1000).toFixed(1)}s`:
          frozen?'Frozen out · Use !rest to clear frost':'No survivors · '+(v.note||'The storm closed in.');
    }
    const dock=find('.gm-options');
    dock.innerHTML=broadcastCommands(v);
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
    picture?.destroy();
  }};
}

export function mountGameDisplay(display,{liveMode,monitor,status}) {
  display.classList.add('gm-output');
  const params=new URLSearchParams(location.search);
  const orientation=matchMedia('(orientation: portrait)');
  const audio=monitor?null:createGameAudio();
  let stop,board,active,pending,frame;
  const mix=()=>audio?.update(pending,display.classList.contains('gm-vertical')?'portrait':'landscape');
  const fit=()=>{
    display.classList.toggle('gm-vertical',params.get('layout')==='portrait'||
      (params.get('layout')!=='landscape' && orientation.matches));
    if(pending)mix();
  };
  fit();
  orientation.addEventListener('change',fit);
  function hide(text) {
    audio?.stop();
    pending=null;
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
      mix();
      if(!frame) frame=requestAnimationFrame(()=>{frame=0;board.update(pending);});
    },()=>hide('Reconnecting to chat games…'));
  }
  window.addEventListener('pagehide',()=>{stop?.();hide('');});
  window.addEventListener('pageshow',event=>{if(event.persisted) open();});
  open();
}
