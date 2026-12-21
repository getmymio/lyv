import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dungeon as g} from '../src/games/dungeon.mjs';
import {createGameRoom} from '../src/games/room.mjs';

function party(n=1,seed=.37){
  const state=g.create({random:()=>seed});
  const players=Array.from({length:n},(_,i)=>({key:String(i+1)}));
  for(const p of players)g.join(state,p);
  const orders=(...commands)=>g.act(state,commands[0],{responses:commands.map((cmd,i)=>{
    assert.ok(g.parse(state,cmd,{player:players[i]}),'Rejected '+cmd);
    return {cmd,player:players[i]};
  })});
  return {s:state,p:players[0],orders,hero:state.members[1],view:()=>g.view(state).scene};
}
test('An attack leaves an empty room, explicit rest stays, and light dodge never deals damage',()=>{
  const {s,p,hero,orders}=party();
  s.rooms[0].hp=0;s.rooms[2].hp=1;
  hero.hp=6;
  assert.equal(g.destination(s,p,'!strike'),2);
  orders('!strike in 1');
  assert.equal(hero.slot,0);assert.equal(hero.hp,8);
  orders('!strike');assert.equal(hero.slot,2);assert.equal(s.rooms[2].hp,0);
  g.personal(s,'!bold',{player:p});
  const target=s.rooms.findIndex((r,i)=>r.hp&&g.view(s).scene.rooms[i].intent.hit<4);
  const before=s.rooms[target].hp;
  orders('!dodge in '+(target+1));
  assert.equal(s.rooms[target].hp,before);
  assert.equal(hero.hp,8);
});
test('Each hero can earn one rune per floor. Sun carries across a portal and spends only against danger',()=>{
  const {s,p,hero,orders,view}=party();
  const sun=view().rooms.findIndex(r=>r.rune==='sun');
  assert.ok(sun>=0);
  const search='!search in '+(sun+1);
  assert.equal(g.parse(s,'!flare',{player:p}),null);
  orders(search);
  assert.equal(hero.rune,'sun');
  assert.equal(view().combat.units[0].foundRune,'sun');
  assert.ok(g.playerChoices(s,p).some(c=>c.cmd==='!flare'));
  const spare=(sun+1)%4;
  s.rooms[spare].hp=0;
  assert.equal(g.parse(s,'!flare in '+(spare+1),{player:p}),null);
  s.rooms[(sun+2)%4].hp=0;
  s.rooms[sun].hp=1;
  orders('!strike in '+(sun+1));
  assert.equal(s.floor,2);
  assert.equal(hero.rune,'sun');
  orders('!flare in 1');
  assert.equal(hero.rune,'');
  assert.equal(view().combat.units[0].flare,'sun');
  assert.ok(view().combat.rooms[0].hit>=9);
  assert.equal(g.parse(s,'!flare',{player:p}),null);
});
test('Moon covers its whole room, repeat searching cannot refill a spent charge on the same floor',()=>{
  const {s,hero,orders,view}=party(2);
  const moon=view().rooms.findIndex(r=>r.rune==='moon');
  assert.ok(moon>=0);
  const search='!search in '+(moon+1);
  orders(search,search);
  assert.equal(hero.rune,'moon');
  assert.equal(s.members[2].rune,'moon');
  const i=view().rooms.findIndex(r=>r.intent.hit>=4);
  s.rooms[i].hp=s.rooms[i].max=60;
  orders('!flare in '+(i+1),'!search in '+(i+1));
  assert.equal(view().combat.units[0].blocked,8);
  assert.equal(s.members[2].rune,'moon');
  assert.equal(hero.rune,'');
  orders(search);
  assert.equal(hero.rune,'');
});
test('Dragon reveals a second Inferno after half HP with a safe opening. Forecast matches damage',()=>{
  const {s,orders,view}=party();
  s.floor=6;s.boss=true;s.dragon=s.dragonMax=20;s.engaged=true;
  assert.equal(view().rooms.filter(r=>r.intent.name==='Inferno').length,1);
  s.dragon=9;
  assert.equal(view().enraged,true);
  const rooms=view().rooms;
  assert.equal(rooms.filter(r=>r.intent.name==='Inferno').length,2);
  assert.equal(rooms.filter(r=>!r.intent.hit).length,1);
  const i=rooms.findLastIndex(r=>r.intent.name==='Inferno');
  orders('!search in '+(i+1));
  assert.equal(view().combat.units[0].hurt,rooms[i].intent.hit);
  assert.equal(view().combat.enraged,true);
});
test('A returning hero keeps earned points. First order checks their actual focus. Scout never votes',()=>{
  let now=8000;
  const room=createGameRoom({clock:()=>now,random:()=>0});
  room.control({action:'start',id:'dungeon',pace:'manual'});
  const say=text=>room.receive({text,name:'Moon',provider:'local',at:now});
  say('!class ranger');say('!skill');
  room.control({action:'resolve'});now+=2000;
  const before=room.snapshot();
  assert.ok(before.score>0);
  say('!leave');say('!skill');
  assert.equal(room.snapshot().votes,0);
  say('!join');
  assert.equal(room.snapshot().crew[0].score,before.score);
  assert.equal(say('!scout'),true);
  assert.match(room.snapshot().help,/!.* in [1-4]/);
  assert.equal(room.snapshot().votes,0);
});
test('Every floor offers both chest routes. Playing earlier rooms differently keeps later plans stable',()=>{
  const sequences=new Set();
  for(let i=0;i<512;i++){
    const a=party(1,(i+.21)/512),b=party(1,(i+.21)/512);
    const trace=[];
    for(let depth=1;depth<=6;depth++){
      const layout=r=>r.s.rooms.map(o=>[o.name,o.kind,o.rune]);
      assert.deepEqual(layout(a),layout(b));
      trace.push(layout(a));
      const rooms=a.s.rooms;
      assert.equal(new Set(rooms.map(r=>r.kind)).size,4);
      assert.deepEqual(rooms.map(r=>r.rune).filter(Boolean).sort(),['moon','sun']);
      for(let from=0;from<4;from++){
        a.hero.slot=from;
        for(let to=0;to<4;to++)assert.equal(g.destination(a.s,a.p,'!search in '+(to+1)),to);
      }
      b.orders('!guard');
      for(const run of [a,b]){
        run.hero.hp=10;
        for(const room of run.s.rooms)room.hp=1;
        run.s.rooms[0].hp=run.s.rooms[1].hp=0;
        run.orders('!strike in 3');
      }
    }
    assert.ok(a.s.boss&&b.s.boss);
    sequences.add(JSON.stringify(trace));
  }
  assert.ok(sequences.size>450);
});
test('A full pack can claim a rune but cannot empty another shared chest for nothing',()=>{
  const {hero,orders,view}=party();
  hero.loot=5;
  const slot=view().rooms.findIndex(r=>r.rune==='moon');
  const other=view().rooms.findIndex(r=>r.rune==='sun');
  orders('!search in '+(slot+1));
  assert.equal(hero.rune,'moon');
  orders('!search in '+(other+1));
  assert.equal(hero.rune,'moon');
  assert.equal(view().rooms[other].cache,2);
});
test('Normal pace keeps the opening window, then leaves four seconds to revise when everyone is ready',()=>{
  let now=1000;
  const room=createGameRoom({clock:()=>now});
  room.control({action:'start',id:'dungeon'});
  const send=(name,text)=>room.receive({name,text,provider:'local',at:now});
  for(const n of ['Aurora','Shade'])send(n,'!guard');
  assert.equal(room.snapshot().remaining,26000);
  now+=26000;room.tick();now+=2000;
  send('Aurora','!guard');
  assert.equal(room.snapshot().remaining,26000);
  send('Shade','!guard');
  assert.equal(room.snapshot().remaining,4000);
  now+=2000;send('Shade','!strike');
  assert.equal(room.snapshot().remaining,2000);
  now+=2000;
  assert.equal(room.snapshot().scene.combat.units[1].action,'strike');
});
test('Dodging twice in a row protects against double Inferno, a third dodge only evades until another action',()=>{
  const {s,hero,orders,view}=party();
  s.floor=6;s.boss=true;s.dragonMax=1000;s.dragon=400;s.engaged=true;
  const evade=()=>{
    const slot=view().rooms.findIndex(r=>r.intent.name==='Inferno');
    orders('!dodge in '+(slot+1));
    assert.equal(hero.hp,10);
    return view().combat.units[0].dealt;
  };
  assert.ok(evade()>0);assert.ok(evade()>0);
  assert.equal(evade(),0);
  orders('!strike in '+(view().rooms.findIndex(r=>r.intent.hit===0)+1));
  assert.ok(evade()>0);
});
test('Scout can reply through the Twitch adapter without changing orders or exposing identifiers',async()=>{
  let now=5000;
  const messages=[];
  const room=createGameRoom({clock:()=>now,random:()=>.35,live:true,post:text=>messages.push(text)});
  room.control({id:'dungeon',action:'start',anonymous:true,bot:true,pace:'manual'});
  const say=text=>room.receive({provider:'twitch',channelId:'chan',authorId:'hidden-id',name:'HiddenName',text,at:now});
  say('!join');say('!guard in 2');say('!scout');say('!scout');
  await Promise.resolve();
  assert.equal(messages.length,1);
  assert.match(messages[0],/#[1] · ![a-z]+( [a-z]+)? in [1-4]/);
  assert.doesNotMatch(messages[0],/hidden-id|HiddenName|!guard in 2/);
  assert.equal(room.snapshot().votes,1);
  assert.equal(room.snapshot(true).scene.combat,null);
  now+=20000;say('!scout');await Promise.resolve();
  assert.equal(messages.length,2);
  room.control({action:'resolve'});
  const unit=room.snapshot().scene.combat.units[0];
  assert.equal(unit.action,'guard');assert.equal(unit.slot,1);
});
