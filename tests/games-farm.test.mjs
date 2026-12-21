import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom,games} from '../src/games/room.mjs';
import {farm} from '../src/games/farm.mjs';
import {crops,chores,goods,npcs,places,upgrades} from '../public/games/farm-data.js';

const ada={key:'1'},bea={key:'2'};
function open(count=1){
  const s=farm.create();
  const players=Array.from({length:count},(_,i)=>({key:String(i+1)}));
  players.forEach(player=>farm.join(s,player));
  const act=(command,player=ada)=>farm.act(s,command,{player});
  const view=()=>farm.view(s).scene;
  const pass=ms=>farm.tick(s,{now:s.now+ms});
  return {s,players,act,view,pass,m:s.people.get('1')};
}

function chat(post){
  let now=1000;
  const granted=[];
  const room=createGameRoom({clock:()=>now,live:true,post,onAccess:v=>granted.push(v)});
  room.control({action:'start',id:'farm',pace:'manual',bot:!!post});
  const say=(text,who=1,id)=>room.receive({text,at:now,provider:'twitch',authorId:'private-'+who,
    name:'Farmer'+who,channelId:'secret',providerId:id});
  const pass=ms=>{now+=ms;room.tick()};
  const view=()=>room.snapshot(true);
  const stats=n=>room.profile(room.current().round,String(n));
  return {room,say,pass,view,stats,granted};
}

test('farm uses the real-time room in manual mode, preserving cooldowns, plots and inventory through pauses and rejoins',()=>{
  assert.equal(games.farm,farm);
  const {room,say,pass,view,stats,granted}=chat();
  say('!reap');say('!deliver');say('!sow constructor');say('!go unknown');
  assert.equal(view().players,0);
  assert.equal(granted.length,0);
  say('!sow grain');say('!sow pumpkin',2);
  assert.equal(view().turn,2);
  assert.equal(view().seconds,0);
  assert.equal(view().cooldownMs,800);
  pass(799);say('!water');assert.equal(view().turn,2);
  room.control({action:'pause'});
  const old=view().scene;pass(150000);say('!water');
  assert.deepEqual(view().scene,old);
  room.control({action:'resume'});pass(1);say('!water');
  assert.equal(view().turn,3);
  pass(800);say('!water');say('!coop',1,'receipt-1');
  assert.equal(view().turn,4);
  assert.match(view().note,/Egg ×2 · \+1 coin$/);
  assert.doesNotMatch(view().crew[0].detail,/coin/);
  const oldScore=stats(1).score;
  say('!leave');say('!join');say('!pond');
  assert.equal(view().turn,4);
  assert.equal(stats(1),null);
  assert.equal(stats(3).score,oldScore);
  assert.equal(view().scene.assets.find(a=>a.n===3).crop,'grain');
  assert.equal(stats(3).personal.find(r=>r.label==='Basket').value,'Egg ×2');
  pass(800);say('!coop');say('!pond',1,'receipt-1');
  assert.equal(view().turn,4);
  say('!pond');assert.equal(view().turn,5);
  assert.equal(view().scene.target,56);
  assert.doesNotMatch(JSON.stringify(view()),/private-|secret|receipt-|bag|readyAt|completed/);
});

test('!quest repeats the public ticket without enrolling, spending a move or exposing personal inventory',async()=>{
  const replies=[];
  const {say,pass,view,granted}=chat(tip=>replies.push(tip));
  assert.ok(say('!quest'));
  assert.equal(view().players,0);
  assert.equal(granted.length,0);
  assert.match(view().help,/!talk baker/);
  say('!talk Pip');say('!quest');
  assert.equal(view().turn,1);
  assert.match(view().help,/#1 · Pip .*Grain ×2.*!sow grain.*!go mill.*!deliver/);
  say('!quest',2);
  assert.match(view().help,/!talk baker/);
  pass(800);say('!mill');say('!quest');
  assert.equal(view().turn,2);
  say('!sow carrot',2);
  assert.match(view().help,/Trip complete/);
  assert.doesNotMatch(view().help,/Flour|coins|Basket|private-/);
  pass(19200);say('!quest');say('!game');say('!score');
  await Promise.resolve();
  assert.equal(replies.length,2);
  assert.match(replies[1],/Trip complete/);
});

test('all crops mature on clock time and watering never jumps the visible growth fraction',()=>{
  for(const [id,c] of Object.entries(crops)){
    const {s,act,pass,m,view}=open();
    assert.equal(act('!sow '+id).points,1);
    assert.equal(m.readyAt,c.seconds*1000);
    assert.ok(act('!sow pumpkin').error);
    pass(c.seconds*500);
    const asset=()=>view().assets[0];
    assert.equal(asset().growth,.5);
    act('!water');
    assert.equal(asset().growth,.5);
    assert.equal(asset().readyIn,c.seconds*375);
    assert.ok(act('!water').error);
    act('!mulch');assert.ok(act('!mulch').error);
    pass(c.seconds*375-1);
    assert.ok(act('!reap').error);
    pass(1);assert.ok(asset().ripe);assert.equal(asset().growth,1);
    pass(11999);assert.equal(asset().bonus,0);
    pass(1);assert.equal(asset().bonus,1);
    pass(180000);assert.equal(asset().bonus,4);
    act('!harvest');
    assert.equal(m.bag[id],c.yield+1);
    assert.equal(m.coins,4);
    assert.ok(act('!reap').error);
    assert.equal(asset().crop,null);
    assert.equal(asset().watered,false);
    assert.equal(asset().quality,0);
    act('!sell');
    assert.equal(m.coins,4+(c.yield+1)*c.price);
    assert.equal(s.output,c.yield+1);
    assert.deepEqual(m.bag,{});
  }
});

test('each overdue shared job pays its bonus once while every farmer can still earn the base reward',()=>{
  const {s,act,m,view,pass}=open(50);
  act('!sow grain');assert.equal(view().target,36,'idle arrivals must not inflate the target');
  pass(12000);
  for(const job of view().chores)assert.equal(job.bonus,1);
  pass(40000);
  for(const [id,task] of Object.entries(chores)){
    const current=()=>view().chores.find(c=>c.id===id);
    assert.equal(current().bonus,4,id);
    assert.equal(act('!chore '+id).points,task.coins+4,id);
    assert.equal(m.bag[task.item],task.yield);
    assert.equal(current().bonus,0);
    assert.equal(act('!'+id,bea).points,task.coins);
    assert.ok(act('!'+id).error);
    assert.equal(farm.choresFor(s,ada).find(c=>c.id===id).readyIn,task.seconds*1000);
  }
  pass(12000);
  assert.ok(act('!chore goat').error);
  assert.equal(view().chores.find(c=>c.id==='goat').bonus,1,'a rejected job must not reset its bonus');
  pass(12000);
  assert.equal(act('!goat').points,chores.goat.coins+2);
  assert.equal(view().chores.find(c=>c.id==='dairy').bonus,2);
  assert.ok(act('!work').points>0);
});

test('all town requests have attainable goods and visits, no cross-player credit, double delivery or sale of reserved items',()=>{
  for(const [id,npc] of Object.entries(npcs)){
    for(const [index,q] of npc.quests.entries()){
      const {m,s,act,pass,view}=open(2);
      m.completed[id]=index;
      assert.ok(places[q.visit]&&goods[q.item]);
      assert.equal(act('!talk '+npc.name.toLowerCase()).points,0);
      assert.equal(m.quest.title,q.title);
      assert.equal(m.place,npc.place);
      assert.match(view().notice.text,new RegExp(npc.name));
      assert.equal(farm.stats(s,ada).personal.Dialogue,q.dialogue);
      assert.ok(act('!deliver').error);
      act('!go '+q.visit,bea);
      assert.equal(m.quest.visited,false);
      const producer=Object.keys(chores).find(k=>chores[k].item===q.item);
      if(producer)act('!chore '+producer);
      else {act('!sow '+q.item);pass(crops[q.item].seconds*1000);act('!reap');}
      assert.ok(m.bag[q.item]>=q.qty);
      if(!m.quest.visited){
        assert.ok(act('!deliver').error);
        act('!go '+q.visit);
      }
      assert.equal(m.quest.visited,true);
      act('!sell');assert.equal(m.bag[q.item],q.qty);
      const prev=s.output;
      assert.equal(act('!deliver').points,q.reward);
      assert.equal(s.quests,1);
      assert.equal(s.output,prev+q.qty);
      assert.equal(m.place,npc.place);
      assert.equal(m.quest,null);
      assert.ok(!m.bag[q.item]);
      assert.ok(act('!deliver').error);
      pass(3500);assert.equal(view().notice,null);
      act('!talk '+id);
      assert.equal(m.quest.title,npc.quests[(index+1)%npc.quests.length].title);
      act('!skip');assert.equal(m.quest,null);
      assert.equal(view().notice,null);
    }
  }
});

test('visiting a working NPC by talking fulfils a trip without replacing the existing request',()=>{
  const {act,m}=open();
  act('!talk inn');
  assert.ok(act('!talk smith').error);
  assert.equal(act('!talk baker').points,0);
  assert.equal(m.quest.npc,'innkeeper');
  assert.equal(m.quest.visited,true);
  act('!pond');
  assert.ok(act('!deliver').points);
});

test('market earnings buy permanent personal bonuses without leaking them to other farmers',()=>{
  const {act,pass,m,s}=open(2);
  assert.ok(act('!upgrade').error);
  for(let i=0;i<4;i++){
    pass(60000);act('!horse');act('!goat');act('!sty');act('!sell');
  }
  for(const u of upgrades){
    const before=m.coins;
    assert.equal(act('!upgrade').points,0);
    assert.equal(m.coins,before-u.price);
  }
  assert.ok(act('!upgrade').error);
  act('!sow carrot');pass(20000);act('!reap');
  assert.equal(m.bag.carrot,crops.carrot.yield+1);
  act('!coop',bea);act('!coop');
  assert.equal(m.bag.egg,chores.coop.yield+1);
  assert.equal(m.earned,chores.coop.coins+1);
  assert.equal(s.people.get('2').bag.egg,chores.coop.yield);
});

test('the host rehearsal crowd pursues real errands as well as farming the land',()=>{
  let now=1000;
  const room=createGameRoom({clock:()=>now,random:()=>.42});
  room.control({action:'start',id:'farm'});
  const send=action=>room.control({action,turn:room.snapshot().turn,size:20});
  send('crowd');send('interact');
  for(let i=0;i<60&&!room.snapshot().end;i++){
    now+=3000;
    send('crowd');
  }
  const {end,scene,players}=room.snapshot();
  assert.equal(players,20);
  assert.equal(end,'won');
  assert.ok(scene.quests>=scene.questTarget);
  assert.ok(scene.output>=scene.target);
});

test('suggested actions and private choices finish solo and 20/50-player charters on a single clock',()=>{
  for(const size of [1,20,50]){
    const {s,players,pass,view,act}=open(size);
    let result;
    for(let i=0;i<100&&!s.ended;i++){
      for(const p of players){
        const choice=farm.next(s,p);
        if(!choice)continue;
        const available=farm.playerChoices(s,p);
        assert.equal(available[0].cmd,choice.cmd);
        if(i<3)for(const option of available)assert.ok(farm.parse(s,option.cmd,{player:p}),option.cmd);
        result=act(choice.cmd,p);
        assert.ok(!result.error,result.error);
        if(result.end)break;
      }
      pass(3000);
    }
    assert.equal(result.end,'won');
    assert.ok(s.quests>=view().questTarget);
    assert.ok(s.output>=view().target);
    assert.ok(players.every(p=>s.people.get(p.key).points>0));
    assert.deepEqual(farm.playerChoices(s,ada),[]);
    assert.ok(act('!sell').error);
  }
});
