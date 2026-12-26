import {test} from 'node:test';
import assert from 'node:assert/strict';
import {league as game,roles,specs} from '../src/games/league.mjs';
import {createGameRoom} from '../src/games/room.mjs';

function setup(count=2){
  const s=game.create(),player=n=>({key:String(n)});
  const enter=(n,returning)=>game.join(s,player(n),{returning});
  for(let n=1;n<=count;n++)enter(n);
  const view=()=>game.view(s).scene;
  const hero=n=>s.people.get(String(n));
  const to=now=>game.tick(s,{now});
  const say=(cmd,n=1)=>game.act(s,cmd,{player:player(n)});
  return {s,view,to,hero,say,enter,player};
}

test('joining starts one five-minute real-time clock with three five-minion waves on each side',()=>{
  const {s,to,view,enter}=setup(0);
  to(40000);
  assert.equal(view().started,false);
  assert.equal(view().remaining,300000);
  enter(1);
  const first=view();
  assert.equal(first.heroes.filter(h=>h.bot).length,1);
  assert.equal(first.minions.length,30);
  for(const team of [0,1])for(const lane of [0,1,2]){
    assert.equal(first.minions.filter(m=>m.team===team&&m.lane===lane).length,5);
    assert.equal(first.towers.find(t=>t.team===team&&t.lane===lane).p,team?.76:.24);
  }
  to(41000);
  assert.notEqual(view().heroes[0].p,first.heroes[0].p);
  assert.equal(view().elapsed,1000);
  enter(2);
  assert.equal(view().heroes.some(h=>h.bot),false);
  assert.equal(game.view(s).seconds,0);
});

test('the same elapsed time yields the same combat despite different browser polling intervals',()=>{
  const run=step=>{
    const {to,view,say}=setup(8);
    say('!class shade');say('!guard',2);
    for(let t=step;t<45678;t+=step)to(t);
    to(45678);
    return view();
  };
  const fine=run(173);
  assert.deepEqual(run(50000),fine);
  assert.equal(fine.elapsed,45678);
  assert.ok(fine.minions.length<=60);
  assert.ok(fine.heroes.some(h=>h.level>1));
  assert.ok(fine.events.every(e=>e.from.id&&e.to.id&&Number.isFinite(e.from.p)&&e.at<=fine.now&&e.at>fine.now-1000));
});

test('every role is selectable with unique powers, no free level heals or skill bypass',()=>{
  assert.equal(roles.length,6);
  assert.equal(new Set(specs.map(c=>c.ult)).size,6);
  for(const role of roles){
    const {say,hero,to,s,player}=setup();
    assert.ok(!say('!class '+role.toLowerCase()).error);
    assert.equal(roles[hero(1).role],role);
    for(const cmd of ['!skill','!dash','!ult'])assert.match(say(cmd).error,/level/i);
    assert.equal(game.parse(s,'!class constructor',{player:player(1)}),null);
    to(7000);
    assert.ok(say('!class medic').error);
    assert.ok(!say('!class medic').points);
  }
});

test('a targeted kill grants a class power and an assist, then respawn preserves progression',()=>{
  const {hero,say,s,to,view,player}=setup(4);
  const a=hero(1),b=hero(2),friend=hero(3);
  a.p=.46;b.p=.49;friend.lane=b.lane=a.lane;friend.p=.45;
  assert.ok(!say('!cut #2',3).error);
  assert.ok(b.hp<b.maxHp);
  b.hp=1;
  const result=say('!cut #2');
  assert.equal(a.kills,1);
  assert.ok(a.level>=2);
  const ace=view().heroes.find(h=>h.n===1);
  assert.equal(ace.xpNext,40);
  assert.equal(ace.streak,1);
  assert.equal(friend.assists,1);
  assert.ok(result.awards.some(x=>x.key==='3'&&x.points>0));
  assert.equal(b.deaths,1);
  assert.ok(view().heroes.find(h=>h.n===2).respawn>0);
  assert.ok(say('!cut',2).error);
  assert.ok(!say('!class ranger',2).error);
  assert.ok(game.playerChoices(s,player(1)).some(c=>c.cmd==='!skill'));
  assert.ok(!say('!skill').error);
  assert.ok(say('!skill').error);
  to(7800);
  assert.equal(view().heroes.find(h=>h.n===2).respawn,0);
  assert.equal(b.deaths,1);
  assert.equal(a.kills,1);
});

test('focusing a distant or allied target costs no action and never teleports',()=>{
  const {s,hero,say,view}=setup(4);
  const before=view();
  for(const cmd of ['!cut #2','!cut #3','!cut #99','!cut #1','!siege','!gank mars','!guard 2','!push top mid']){
    assert.ok(say(cmd).error,cmd);
  }
  assert.deepEqual(view(),before);
  assert.equal(hero(1).level,1);
  assert.equal(s.turn,0);
});

test('the scoreboard counts only HP lost to each fighter and retains team totals across departures',()=>{
  const {s,hero,view,say,player,enter}=setup(4);
  const attacker=hero(1),target=hero(2),ally=hero(3);
  attacker.p=target.p=ally.p=.5;
  ally.lane=attacker.lane;
  target.hp=7;
  target.shield=10;
  assert.ok(!say('!cut #2').error);
  assert.equal(target.hp,7);
  assert.equal(view().heroes[0].damage,0);
  assert.ok(!say('!cut #2',3).error);
  assert.equal(target.hp,1);
  assert.ok(!say('!cut #2').error);
  assert.equal(game.stats(s,player(1)).personal.Damage,1);
  assert.equal(view().heroes.find(h=>h.n===3).damage,6);
  const saved=game.checkout(s,player(3));
  game.leave(s,'2');
  game.leave(s,'3');
  assert.deepEqual(view().teamDamage,[7,0]);
  assert.deepEqual(view().teamAssists,[1,0]);
  assert.deepEqual(view().teamDeaths,[0,1]);
  assert.deepEqual(view().kills,[1,0]);
  enter(5,saved);
  assert.equal(view().heroes.find(h=>h.n===5).damage,6);
  assert.deepEqual(view().teamDamage,[7,0]);
  assert.deepEqual(view().teamAssists,[1,0]);
});

test('a CPU kill counts for its team even after a second viewer replaces the CPU',()=>{
  const {s,to,hero,view,enter}=setup(1);
  const h=hero(1);
  h.p=s.bot.p=.5;
  h.hp=3;
  to(200);
  assert.equal(view().heroes.find(h=>h.bot).damage,3);
  enter(2);
  assert.deepEqual(view().teamDamage,[0,3]);
  assert.deepEqual(view().teamDeaths,[1,0]);
  assert.deepEqual(view().kills,[0,1]);
  assert.equal(view().heroes.find(h=>h.n===2).damage,0);
});

test('damaging a minion and winning a contested camp score only the HP taken',()=>{
  const {s,say,hero,view,to}=setup();
  const h=hero(1),minion=s.minions.find(m=>m.team===1&&m.lane===h.lane);
  minion.hp=2;minion.p=h.p;
  assert.ok(!say('!push').error);
  assert.deepEqual(view().teamDamage,[2,0]);
  assert.ok(!say('!hunt').error);
  assert.ok(!say('!hunt',2).error);
  to(2200);
  const camp=s.camps[h.lane];
  assert.ok(camp.hp>0);
  for(let t=2400;t<=20000&&camp.hp;t+=200)to(t);
  assert.equal(camp.hp,0);
  assert.ok(h.damage>2&&hero(2).damage>0);
  assert.equal(h.damage+hero(2).damage,2+camp.maxHp);
  assert.deepEqual(view().teamDamage,[h.damage,hero(2).damage]);
});

test('sieges require a local escort, hit the lane tower first and cannot leap to the core',()=>{
  const {s,hero,say,view}=setup();
  const a=hero(1),b=hero(2),tower=s.towers.find(x=>x.team===1&&x.lane===a.lane);
  a.p=.7;
  b.p=.9;
  assert.ok(say('!siege').error);
  const escort=s.minions.find(m=>m.team===0&&m.lane===a.lane);
  escort.p=.72;
  tower.hp=2;
  assert.ok(!say('!siege').error);
  assert.equal(tower.hp,0);
  assert.equal(view().heroes[0].damage,2);
  assert.equal(view().cores[1],view().coreMax);
  assert.ok(say('!siege').error);
  escort.p=.95;a.p=.93;
  s.cores[1]=1;
  assert.equal(say('!siege').end,'won');
  assert.equal(view().cores[1],0);
  assert.equal(view().heroes[0].damage,3);
  assert.deepEqual(view().teamDamage,[3,0]);
});

test('wave fourteen breaks the plating and the final thirty seconds boost sieges',()=>{
  const damageAt=t=>{
    const {s,hero,to,say}=setup();
    to(t);
    const h=hero(1),enemy=s.towers.find(b=>b.team===1&&b.lane===h.lane);
    h.p=.69;h.hp=100;enemy.hp=enemy.maxHp;
    s.minions.push({team:h.team,hp:1,baseHp:34,maxHp:34,lane:h.lane,p:.7});
    assert.ok(!say('!siege').error);
    return enemy.maxHp-enemy.hp;
  };
  const plated=damageAt(155800),normal=damageAt(156000),final=damageAt(270000);
  assert.equal(damageAt(269800),normal);
  assert.ok(normal>plated&&final>normal);
});

test('a gank commits the fighter to a real crossing and a hunt consumes the jungle camp',()=>{
  const {s,hero,say,to,view}=setup();
  const a=hero(1),from=a.lane,toLane=(from+1)%3,label=['top','mid','bot'][toLane];
  assert.ok(!say('!gank '+label).error);
  to(800);
  const trail=view().heroes.find(h=>h.n===1).route;
  assert.equal(trail.to,toLane);
  assert.equal(trail.lane,from);
  assert.ok(trail.progress>0&&trail.progress<1);
  assert.ok(trail.landingP>=.25&&trail.landingP<=.625);
  assert.ok(say('!siege').error);
  to(2600);
  assert.ok(a.route,'the old fixed crossing time is too short');
  const arrival=a.route.approach;
  s.minions=s.minions.filter(m=>m.team!==a.team||m.lane!==toLane);
  to(arrival-1);
  assert.equal(view().heroes.find(h=>h.n===1).route.landingP,trail.landingP);
  to(arrival);
  assert.ok(Math.abs(a.p-trail.landingP)<.012,'lands at the projected arrival even if the wave dies');
  assert.equal(a.lane,toLane);
  assert.ok(say('!hunt').error);
  to(arrival+2400);
  assert.ok(!say('!hunt').error);
  for(let t=arrival+2600;t<=arrival+27000&&a.route;t+=200)to(t);
  assert.equal(a.route,null);
  assert.ok(view().camps[toLane].respawn>0);
  assert.ok(a.xp>0);
  assert.ok(say('!hunt').error);
  assert.equal(s.cores[1],view().coreMax);
});

test('elite fighters rally one lane at a time and need more takedowns to recharge',()=>{
  const {s,hero,player,say,to,view}=setup(2);
  const h=hero(1);
  assert.ok(say('!rally').error);
  h.xp=125;h.level=5;
  const before=view();
  assert.ok(!say('!rally').error);
  const wave=view().minions.filter(m=>m.rallied);
  assert.equal(wave.length,5);
  assert.ok(wave.every(m=>m.hp>before.minions.find(old=>old.id===m.id).hp&&m.team===h.team&&m.lane===h.lane));
  assert.ok(view().events.some(e=>e.kind==='rally'));
  assert.equal(h.level,5);
  assert.equal(view().heroes.find(h=>h.n===1).xpNext,165);
  assert.ok(say('!rally').error);
  to(12000);
  assert.ok(say('!rally').error);
  assert.match(game.stats(s,player(1)).personal.Rally,/XP/);
  h.xp=165;
  assert.ok(!say('!rally').error);
  assert.ok(s.minions.filter(m=>m.rallied).length<=10);
});

test('leaving and rejoining cannot heal, reroll a team or skip death and cooldowns',()=>{
  const {s,hero,say,enter,player,view}=setup();
  const m=hero(1);
  say('!guard');
  m.hp=1;
  const returned=game.checkout(s,player(1));
  game.leave(s,'1');
  assert.ok(view().heroes.some(h=>h.bot));
  enter(3,returned);
  assert.equal(hero(3).hp,1);
  assert.equal(hero(3).team,m.team);
  assert.ok(say('!guard',3).error);
  assert.ok(!view().heroes.some(h=>h.bot));
});

test('mutual shields do not create a circular state or leak actor objects into a checkout',()=>{
  const {s,hero,say}=setup(4);
  hero(3).lane=hero(1).lane;
  assert.ok(!say('!guard',1).error);
  assert.ok(!say('!guard',3).error);
  assert.doesNotThrow(()=>JSON.stringify([...s.people.values()]));
  assert.notEqual(typeof hero(1).protector,'object');
});

test('the final push ends by time without extra turns and late joiners receive a catch-up level',()=>{
  const {s,hero,to,view,enter,say}=setup(2);
  to(87000);
  enter(3);
  assert.ok(hero(3).level>=2);
  to(299800);
  assert.equal(view().remaining,200);
  assert.equal(s.ended,false);
  const result=to(320000);
  assert.ok(result.end);
  assert.equal(view().remaining,0);
  assert.equal(view().elapsed,300000);
  assert.equal(view().final,true);
  const after=view();
  assert.ok(say('!guard').error);
  assert.equal(to(330000),null);
  assert.deepEqual(view(),after);
  assert.ok(s.ended);
});

test('80 independent Twitch chatters act immediately, pause together and return with the same personal cooldown',()=>{
  let now=9100;
  const room=createGameRoom({clock:()=>now,live:true,registry:{rift:game}});
  room.control({action:'start',pace:'manual',id:'rift'});
  const say=(n,text)=>room.receive({name:'Player'+n,authorId:'seat-'+n,provider:'twitch',text,at:now});
  for(let n=1;n<=80;n++)assert.ok(say(n,'!push'));
  const first=room.snapshot();
  assert.equal(first.players,80);
  assert.equal(first.scene.heroes.length,80);
  assert.equal(first.scene.heroes.filter(m=>m.team).length,40);
  assert.equal(first.turn,80);
  assert.equal(first.cooldownMs,800);
  assert.equal(first.queued+first.votes,0);
  assert.doesNotMatch(JSON.stringify(first.scene),/seat-|NaN|Infinity/);
  say(81,'!push');
  now+=799;
  say(1,'!cut');
  assert.equal(room.snapshot().turn,80);
  room.control({action:'pause'});
  now+=200000;
  room.control({action:'resume'});
  now++;
  say(1,'!cut');
  say(2,'!guard');
  assert.equal(room.snapshot().turn,82);
  const p=room.profile(first.round,'80');
  assert.ok(p.personal.some(row=>row.label==='Next unlock'));
  assert.ok(p.choices.every(row=>!['!skill','!dash','!ult'].includes(row.cmd)));
  assert.ok(say(80,'!league'));
  assert.ok(room.snapshot().help);
  assert.equal(room.snapshot().turn,82);
});

test('two consecutive rehearsal bursts cover every seat with legal orders',()=>{
  let now=2222;
  const room=createGameRoom({clock:()=>now,registry:{rift:game}});
  room.control({action:'start',id:'rift'});
  const command=action=>room.control({action,turn:room.snapshot().turn});
  command('crowd');
  command('interact');
  assert.equal(room.snapshot().turn,20);
  now+=800;
  command('crowd');
  assert.equal(room.snapshot().turn,40);
});
