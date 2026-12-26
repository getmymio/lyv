import {test} from 'node:test';
import assert from 'node:assert/strict';
import {league as game} from '../src/games/league.mjs';

function match(count=2){
  const s=game.create(),seat=n=>({key:String(n)});
  const join=(n,resume)=>game.join(s,seat(n),{returning:resume});
  for(let i=1;i<=count;i++)join(i);
  return {s,join,hero:n=>s.people.get(String(n)),view:()=>game.view(s).scene,
    say:(n,text)=>game.act(s,text,{player:seat(n)}),tick:now=>game.tick(s,{now}),
    leave:n=>game.leave(s,String(n)),activity:n=>game.activity(s,seat(n))};
}

test('marching and the opening wave take time to cover ground even with repeated push orders',()=>{
  const {s,hero,say,tick}=match();
  const h=hero(1),start=h.p,m=s.minions[0],waveStart=m.p;
  for(let i=0;i<4;i++){say(1,'!push');tick((i+1)*800);}
  assert.ok(h.p-start<.12 && h.p-start>.075);
  assert.ok(m.p-waveStart<.09 && m.p-waveStart>.05);
});

test('all combatants and objectives scale with active humans and keep damage across joins and departures',()=>{
  const {s,hero,join,leave,view}=match();
  const caps=()=>[hero(1).maxHp,s.minions[0].maxHp,s.minions[4].maxHp,s.towers[1].maxHp,view().coreMax,s.camps[0].maxHp];
  const small=caps();
  const tracked=[hero(1),s.minions[0],s.towers[1],s.camps[0]];
  for(const unit of tracked)unit.hp=Math.floor(unit.maxHp*.43);
  s.cores[0]=206;
  s.towers[2].hp=0;s.camps[2].hp=0;s.camps[2].readyAt=14000;
  const before=tracked.map(u=>u.hp);
  for(let n=3;n<=20;n++)join(n);
  const medium=caps();
  medium.forEach((hp,i)=>assert.ok(hp>small[i],String(i)));
  assert.ok(Math.abs(view().cores[0]/view().coreMax-206/500)<.01);
  for(let n=21;n<=80;n++)join(n);
  caps().forEach((hp,i)=>assert.ok(hp>medium[i],String(i)));
  assert.ok(s.towers[2].hp===0 && s.camps[2].hp===0 && s.camps[2].readyAt===14000);
  for(let n=80;n>=3;n--)leave(n);
  assert.deepEqual(caps(),small);
  assert.deepEqual(tracked.map(u=>u.hp),before);
  assert.equal(s.cores[0],206);
});

test('active teams balance with CPU substitutes while human allegiance stays fixed',()=>{
  const {view,hero,tick,activity,join,leave}=match(8);
  const original=Array.from({length:8},(_,i)=>hero(i+1).team);
  const verify=(a,b,bots)=>{
    const scene=view();
    assert.deepEqual(scene.active,[a,b]);
    const crew=scene.heroes.filter(h=>!h.inactive);
    assert.equal(crew.filter(h=>h.bot).length,bots);
    assert.deepEqual(crew.filter(h=>h.bot).map(h=>h.cpuSeat),Array.from({length:bots},(_,i)=>i+1));
    assert.equal(crew.filter(h=>h.team===0).length,crew.filter(h=>h.team===1).length);
    assert.equal(new Set(crew.map(h=>h.id)).size,crew.length);
    original.forEach((team,i)=>assert.equal(hero(i+1).team,team));
  };
  tick(45000);
  for(const n of [1,2,4,6,8])activity(n);
  tick(59999);verify(4,4,0);
  tick(60000);verify(1,4,3);
  assert.equal(view().heroes.filter(h=>h.inactive).length,3);
  const frozen=hero(3).damage;
  tick(68000);assert.equal(hero(3).damage,frozen);
  join(9);assert.equal(hero(9).team,0);verify(2,4,2);
  activity(3);verify(3,4,1);
  activity(5);verify(4,4,0);
  activity(7);verify(5,4,1);
  leave(9);verify(4,4,0);
});

test('an empty battlefield does not create bots or let inactive players farm XP',()=>{
  const {tick,view,hero}=match(10);
  tick(60000);
  assert.deepEqual(view().active,[0,0]);
  assert.ok(view().heroes.every(h=>!h.bot && h.inactive));
  const before=[hero(1).xp,hero(1).damage,hero(1).deaths];
  tick(98000);
  assert.deepEqual([hero(1).xp,hero(1).damage,hero(1).deaths],before);
});

test('guardians fight in rounds, allow guarding and share a contested kill without overkill',()=>{
  const {s,hero,say,tick,view}=match();
  const c=s.camps[1];
  for(const n of [1,2])assert.ok(!say(n,'!hunt').error);
  tick(2200);assert.ok(c.hp>0);
  let first,dead;
  for(let t=2400;t<27000;t+=200){
    tick(t);
    if(!first&&c.hp<c.maxHp){
      first=t;assert.ok(c.hp>0 && view().camps[1].engaged);
      assert.equal(view().heroes[0].route.progress,.5);
      assert.ok(!say(1,'!guard').error);
    }
    if(!c.hp){dead=t;break;}
  }
  assert.ok(first && dead-first>=3000);
  assert.equal(hero(1).damage+hero(2).damage,c.maxHp);
  assert.ok(hero(2).hp<hero(2).maxHp);
  for(const n of [1,2])assert.ok(hero(n).damage>0 && hero(n).xp>0);
  assert.ok(c.readyAt>=dead+15000);
});

test('an abandoned camp recovers and a guardian kill cannot credit the opposing team',()=>{
  const {s,hero,say,tick}=match();
  const h=hero(1),c=s.camps[h.lane];h.hp=1;
  say(1,'!hunt');
  for(let t=200;t<18000&&h.hp;t+=200)tick(t);
  assert.equal(h.hp,0);
  assert.equal(h.route,null);
  assert.equal(h.deaths,1);
  assert.ok(c.hp>0&&c.hp<c.maxHp);
  assert.equal(s.kills[1],0);
  tick(s.now+14000);
  assert.equal(c.hp,c.maxHp);
});

test('a charged hunt strike is consumed once and the pass only offers useful camp actions',()=>{
  const {s,hero,say,tick}=match(20);
  const p={key:'1'},h=hero(1),choices=()=>game.playerChoices(s,p).map(c=>c.cmd);
  say(1,'!hunt');
  const first=h.route.approach;
  assert.deepEqual(choices(),[]);
  tick(first);
  const normal=h.damage;
  assert.deepEqual(choices(),['!guard','!cut']);
  assert.ok(!say(1,'!cut').error);
  assert.ok(say(1,'!cut').error);
  assert.deepEqual(choices(),['!guard']);
  tick(first+1000);
  assert.equal(h.damage,2*normal+10);
  tick(first+2000);
  assert.equal(h.damage,3*normal+10);
  assert.equal(h.mode,'hunt');
});

test('a rallied back line can push through a broken lane only after plating falls',()=>{
  function advances({time=156000,kind=1,rallied=true,tower=false,p=.62}={}){
    const {s,tick}=match();
    s.started=200-time;
    const attacker=s.minions.find(m=>m.team===0&&m.kind===kind&&m.lane===0);
    const blocker=s.minions.find(m=>m.team===1&&m.lane===0);
    s.minions=[attacker,blocker];
    if(!tower)s.towers[3].hp=0;
    Object.assign(attacker,{p,rallied});
    blocker.p=p+.01;
    tick(200);
    return attacker.p>p;
  }
  assert.equal(advances(),true);
  for(const setup of [{time:155800},{kind:0},{rallied:false},{tower:true},{p:.47}])
    assert.equal(advances(setup),false);
});

test('the pass warns before inactivity and offers a way back while an idle death timer still expires',()=>{
  const {s,hero,tick,say}=match();
  const profile=()=>game.stats(s,{key:'1'}).personal;
  tick(45000);
  assert.match(profile().Activity,/15s/);
  tick(59800);
  const h=hero(1);
  h.hp=0;h.reviveAt=64800;
  tick(60000);
  assert.equal(profile()['Next step'],'!join');
  assert.ok(game.playerChoices(s,{key:'1'}).some(o=>o.cmd==='!join'));
  tick(64800);
  assert.equal(h.hp,h.maxHp);
  assert.equal(h.inactive,true);
  assert.ok(!say(1,'!push').error);
  assert.equal(h.inactive,false);
  assert.equal(profile().Activity,undefined);
});

test('a replacement has competitive unlocks, no inherited stats, and does not count towards HP scaling',()=>{
  const {s,hero,leave}=match(4);
  hero(1).xp=190;hero(2).xp=82;hero(3).xp=38;
  leave(4);
  const bot=s.bots[0];
  assert.equal(bot.xp,82);
  assert.equal(bot.level,4);
  assert.equal(bot.kills+bot.deaths+bot.damage+bot.assists,0);
  assert.equal(s.scale.core,match(3).view().coreMax);
  assert.ok(s.scale.core<match(4).view().coreMax);
});
