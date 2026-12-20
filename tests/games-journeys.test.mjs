import test from 'node:test';
import assert from 'node:assert/strict';
import {games as journeys} from '../src/games/journeys.mjs';
import {games as boards} from '../src/games/boards.mjs';
import {scenes as sites} from '../public/games/journeys.js';
import {scenes as tracks} from '../public/games/boards.js';
import {design,flat,cos} from '../public/games/atlas.js';

const roster=n=>Array.from({length:n},(_,i)=>({key:'hidden-account-'+(i+1),label:'<Guest> '+i,number:i+1}));
const plan={
 habitat:(s,u)=>[1,3,2,1].map(k=>(s.seed+u.district+Math.floor((s.day-1)/4)+k)%4)[(s.day-1)%4],
 post:(s,u)=>u.battery<1?3:(u.bag-(s.seed+Math.floor((s.day-1)/2))%3+3)%3,
 cart:(s,u)=>u.load>2?2-(s.seed+Math.floor((s.day-1)/4))%2:0,
 lift:(s,u)=>u.floor===6?0:u.oil?1:3,
 orchard:(s,u)=>s.day===1?2:s.day===2?3:u.bins[1]?1:0,
 merchant:(s,u)=>s.day%2?((s.seed+Math.floor((s.day-1)/2))%3):3,
 train:(s,u)=>s.day%3===1?0:1+((s.seed+Math.floor((s.day-1)/3))%3),
 trails:(s,u)=>u.food>=4&&u.workers<3?3:0,
 food:(s,u)=>u.stock<4?3:[0,1,2].find(i=>(s.seed+s.day-1+i)%3===1)
};

for(const [id,game] of Object.entries(journeys)){
  test(id+' · complete a guided campaign alone and with 20 or 50 players',()=>{
    for(const n of [1,20,50])for(let seed=0;seed<12;seed++){
      const s=game.create({random:()=>seed/120}),players=roster(n);
      for(const p of players)game.join(s,p);
      const turns=game.view(s).scene.total;
      assert.ok(turns>=12&&turns<=20);
      let result;
      for(let i=0;i<turns;i++){
        const v=game.view(s);
        assert.equal(v.scene.day,i+1);
        assert.ok(v.seconds>=20&&v.seconds<=35);
        const responses=players.map(player=>{
          const u=s.units.get(player.key);
          const mode=Number(['merchant','food','train'].includes(id));
          const cmd=v.choices[plan[id](s,u)].cmd;
          assert.equal(game.parse(s,cmd),cmd);
          assert.equal(game.personal(s,v.actions[mode].cmd,{player}).error,undefined);
          return {player,cmd};
        });
        if(i%2)responses.reverse();
        result=game.act(s,responses[0].cmd,{player:responses[0].player,responses});
        assert.equal(result.awards.length,n);
        assert.ok(result.awards.every(a=>Number.isInteger(a.points)&&a.points>=0));
        if(i+1<turns)assert.equal(result.end,undefined);
      }
      // All trucks made the exact same bids so the split queue pays equally.
      if(id==='food'&&n>1)assert.equal(result.end,'draw');
      else assert.equal(result.end,'won');
      assert.equal(game.validPersonal(s,game.interactions[0]),false);
    }
  });
}

for(const [id,game] of Object.entries(boards)){
  test(id+' · three maps lock after the first order and settle after sixteen turns',()=>{
    for(const n of [1,20,50])for(let map=0;map<3;map++){
      const s=game.create({random:()=>.25});
      const players=roster(n);
      const mapCmd=game.view(s).hostChoices[map].cmd;
      assert.ok(game.host(s,mapCmd).note);
      for(const p of players)game.join(s,p);
      let result;
      for(let turn=0;turn<16;turn++){
        const v=game.view(s);
        assert.equal(v.scene.map,map);
        assert.equal(v.scene.round,turn+1);
        const responses=players.map((player,i)=>{
          const mode=v.actions[(i+turn)%3].cmd;
          assert.ok(game.personal(s,mode,{player}).note);
          assert.ok(game.personal(s,mode,{player}).error);
          const cmd=v.choices[(i+turn)%v.choices.length].cmd;
          assert.equal(game.parse(s,cmd),cmd);
          return {player,cmd};
        });
        result=game.act(s,responses[0].cmd,{responses});
        assert.equal(result.awards.length,n);
        assert.ok(game.host(s,mapCmd).error);
        if(turn<15)assert.equal(result.end,undefined);
        for(const u of s.players.values())assert.ok(id==='estate'?u.cash>=0:u.energy>=0&&u.gems>=0);
      }
      assert.ok(['won','lost','draw'].includes(result.end));
      assert.ok(result.winners.every(key=>s.players.has(key)));
      if(n>1)assert.notEqual(result.end,'lost');
    }
  });
}

test('Estate settles rent before a deed is sold to the other bidder',()=>{
  const g=boards.estate,s=g.create(),[seller,buyer]=roster(2);
  g.join(s,seller);g.join(s,buyer);
  const owner=s.players.get(seller.key);
  owner.deeds.push({zone:0,block:0,level:1});
  g.personal(s,'!quay',{player:buyer});
  g.act(s,'!sell',{responses:[{player:seller,cmd:'!sell'},{player:buyer,cmd:'!bid 3'}]});
  assert.ok(owner.rent>0);
  assert.equal(owner.deeds.length,0);
  assert.equal(s.players.get(buyer.key).deeds.length,1);
});

const scenes={...sites,...tracks};
for(const [id,g] of Object.entries({...journeys,...boards})){
  test(id+' · fifty distinct actors and safe public state in both formats',()=>{
    const crew=roster(50),s=g.create({random:()=>.25});
    for(const p of crew)g.join(s,p);
    const v=g.view(s);
    assert.equal(v.scene.seats.length,crew.length);
    assert.doesNotMatch(JSON.stringify(v.scene),/hidden-account-/);
    assert.equal(g.validPersonal(s,'!unknown'),false);
    assert.ok(g.act(s,'!invalid',{player:crew[0]}).error);
    const responses=crew.map((player,i)=>({player,cmd:v.choices[i%v.choices.length].cmd}));
    g.act(s,responses[0].cmd,{responses});
    for(const viewport of [{w:1200,h:675,portrait:false},{w:900,h:1600,portrait:true}]){
      const plan=design(scenes[id],{...g.view(s).scene,crew,focus:1,viewport});
      assert.equal(new Set(plan.units.map(p=>p.n)).size,50);
      for(const p of plan.units){
        const y=p.y-p.z*cos;
        assert.ok(p.x>12&&p.x<viewport.w-12&&y>70&&y<viewport.h-45);
      }
      assert.doesNotMatch(flat(plan),/NaN|undefined|hidden-account-|<Guest>/);
    }
  });
}
