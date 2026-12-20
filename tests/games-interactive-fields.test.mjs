import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom,games as campaigns} from '../src/games/room.mjs';
import {games as classic} from './classic-games.mjs';
const seats=Array.from({length:50},(_,i)=>({label:'Pawn '+(i+1),key:String(i+1)}));
const options={random:()=>.23,legacy:{}};

for(const id of ['rift','aram','corners','doom','battler','party','estate','regiment','raid','arena','horde']){
  test(id+' supports fifty field actions without taking away fifty main orders',()=>{
    let now=100;
    const room=createGameRoom({clock:()=>now,random:options.random});
    room.control({action:'start',id,pace:'manual'});
    const say=(p,text)=>room.receive({name:p.label,platform:'local',text,at:now});
    const [first,other]=campaigns[id].interactions;
    const play=room.snapshot().choices[0].cmd;
    for(const [i,p] of seats.entries()){
      say(p,'!join');say(p,play);say(p,i%2?first:other);
      say(p,i%2?other:first);
    }
    const before=room.snapshot();
    assert.equal(before.crew.length,50);
    assert.equal(before.votes,50);
    const board=id==='party'||id==='estate';
    assert.ok(before.crew.every(p=>p.score===(board?0:1)&&(!before.individual||p.ready)));
    // A board action locks a choice. The game awards its score on resolve.
    if(board) for(const p of before.crew){
      const panel=room.profile(before.round,String(p.number));
      assert.ok(!panel.choices.some(c=>campaigns[id].interactions.includes(c.cmd)));
    }
    room.control({action:'resolve'});
    now+=10000;room.tick();
    assert.equal(room.snapshot().turn,1);
  });
}

test('shops are independent of deeds and pay once per round at most',()=>{
  const game=classic.estate,s=game.create(options);
  seats.forEach(p=>game.join(s,p));
  for(let i=0;i<3;i++){
    s.roll=1;
    for(const player of seats)assert.equal(game.personal(s,'!shop 1',{player}).points,1);
    game.act(s,'!roll',{...options,responses:seats.map(player=>({player,cmd:'!roll'}))});
    assert.ok(s.people.every(p=>p.shop.level===i+1&&p.shop.sales===1));
  }
  const p=seats[0];
  assert.ok(game.personal(s,'!shop 1',{player:p}).error);
  game.personal(s,'!shop 12',{player:p});
  assert.equal(s.people[0].shop.level,3);
  assert.equal(s.people[0].shop.tile,12);
  assert.equal(game.validPersonal(s,'!shop 16'),false);
});

test('workshops change combat and do not multiply with every additional viewer',()=>{
  const game=classic.battler;
  function turn(n){
    const s=game.create(options);
    for(const [i,player] of seats.slice(0,n).entries())
      game.personal(s,i%2?'!forge':'!aegis',{player});
    game.act(s,'!pick 1',options);
    return [s.battle.shield,s.battle.turns[0].strike];
  }
  assert.deepEqual(turn(0),[1,4]);
  assert.deepEqual(turn(2),[2,5]);
  assert.deepEqual(turn(50),[4,7]);
});

test('equally staffed bridge stations leave the normal minion contest intact',()=>{
  const game=classic.aram;
  function attack(withCrew){
    const s=game.create(options);
    seats.forEach(player=>game.join(s,player));
    if(withCrew)seats.forEach((player,i)=>game.personal(s,i>=24?'!wall':'!ballista',{player}));
    const responses=seats.map((player,i)=>({player,cmd:i<5&&!(i%2)?'!shield':'!bolt'}));
    game.act(s,null,{...options,responses});
    return s.gates;
  }
  assert.ok(attack(false)[1][0]<6);
  assert.deepEqual(attack(true),attack(false));
});

test('Doom stations amplify defensive timing instead of replacing it',()=>{
  const game=classic.doom;
  function strike(cmd,interaction){
    const s=game.create(options),player=seats[0];
    game.join(s,player);
    if(interaction)game.personal(s,interaction,{player});
    game.act(s,cmd,{...options,player});
    return [s.hp[0],s.foe];
  }
  assert.equal(strike('!dodge','!crystal')[0],12);
  assert.deepEqual(strike('!bolt','!crystal'),strike('!bolt'));
  assert.deepEqual(strike('!bolt','!lens'),strike('!bolt'));
  assert.equal(strike('!shield','!lens')[1],strike('!shield')[1]-1);
});
