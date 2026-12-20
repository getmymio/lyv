import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';
import {design,flat,names} from '../public/games/atlas.js';
import {scenes} from '../public/games/production.js';
import {broadcastScene} from '../public/games/stage.js';
import {riftMap,pickRift,jungleRoute} from '../public/games/rift-map.js';

function match(size,seed=.37){
  let now=1000;
  const room=createGameRoom({clock:()=>now,random:()=>seed});
  room.control({action:'start',id:'rift',pace:'manual',anonymous:true});
  const say=(n,text)=>room.receive({provider:'local',name:'Viewer'+n,authorId:'account-'+n,at:now,text});
  const view=()=>room.snapshot(true);
  const read=()=>view().scene;
  const profile=n=>room.profile(room.current().round,String(n));
  function resolve(...orders){
    orders.forEach((cmd,i)=>say(i+1,cmd));
    room.control({action:'resolve'});
    const after=read();
    now+=6000;
    room.tick();
    return after;
  }
  for(let i=1;i<=size;i++)say(i,'!join');
  return {say,read,view,profile,resolve};
}

test('Rift accepts one private lane order per hero and replays only the final choice',()=>{
  const {say,read,view,profile,resolve}=match(2);
  const start=structuredClone(read());
  say(1,'!push top');
  say(1,'!cut bot');
  say(1,'!siege mid top');
  say(2,'!push bot');
  assert.deepEqual(read(),start);
  assert.equal(view().votes,2);
  assert.deepEqual(view().counts,[]);
  assert.equal(view().leading,null);
  assert.equal(profile(1).personal.find(x=>x.label==='Locked in').value,'!cut bot');
  assert.doesNotMatch(JSON.stringify(profile(2).personal),/!cut bot/);
  const {combat}=resolve();
  assert.equal(combat.round,1);
  assert.equal(combat.orders.length,2);
  assert.equal(combat.orders.find(o=>o.number===1).action,'cut');
  assert.equal(combat.lanes[2].winner,0);
  assert.ok(combat.orders.every(o=>o.lane===2));
  assert.doesNotMatch(JSON.stringify(combat),/Viewer|account-|!push|!cut/);
  const copy=structuredClone(combat);
  say(1,'!push mid');
  say(2,'!ward bot');
  assert.deepEqual(read().combat,copy);
  resolve('!push top','!guard mid');
  assert.deepEqual(combat,copy);
});

test('leaving cancels the order, rejoining preserves the build and spent field action',()=>{
  const {say,read,view,resolve}=match(2);
  say(1,'!class ranger');
  resolve('!hunt mid','!push top');
  say(1,'!temper');
  say(1,'!push bot');
  const before=read().people.find(m=>m.number===1);
  say(1,'!leave');
  assert.equal(view().votes,0);
  say(1,'!join');
  say(1,'!class lancer');
  say(1,'!ward bot');
  const after=read().people.find(m=>m.number===3);
  for(const key of ['team','kind','level','gold','mana'])assert.equal(after[key],before[key]);
  assert.deepEqual(read().wards[before.team],[0,0,0]);
});

test('a lane moves one step at a time, then breaks the gate before the heart',()=>{
  const {read,resolve}=match(2);
  const start=structuredClone(read());
  const turn=()=>resolve('!push top','!push bot');
  assert.deepEqual(turn().front,[1,0,-1]);
  assert.deepEqual(turn().front,[2,0,-2]);
  assert.deepEqual(read().towers,start.towers);
  const siege=resolve('!siege top','!siege bot');
  assert.ok(siege.towers[1][0]<start.towers[1][0]);
  assert.ok(siege.towers[0][2]<start.towers[0][2]);
  assert.deepEqual(siege.combat.towers,start.towers);
  assert.deepEqual(siege.core,start.core);
  for(let i=0;i<start.towers[1][0]&&read().towers[1][0]>0;i++)turn();
  assert.equal(read().towers[1][0],0);
  assert.deepEqual(read().core,start.core);
  const hit=turn();
  assert.equal(hit.combat.lanes[0].from,2);
  assert.equal(hit.combat.lanes[0].gate,0);
  assert.ok(hit.combat.lanes[0].core>0);
  assert.equal(hit.core[1],start.core[1]-hit.combat.lanes[0].core);
  assert.deepEqual(hit.combat.core,start.core);
});

test('claiming a watchpost trades this attack for two waves of support, without leaking orders',()=>{
  const {say,read,resolve,profile,view}=match(2);
  const initial=structuredClone(read());
  assert.deepEqual(initial.posts,Array(3).fill({team:-1,turns:0}));
  for(const cmd of ['!claim','!claim top','!claim mid','!claim bot']){
    assert.ok(profile(1).choices.some(item=>item.cmd===cmd));
  }
  say(1,'!claim top mid');
  assert.equal(view().votes,0);
  say(1,'!claim');
  assert.deepEqual(read(),initial);
  const won=resolve();
  assert.deepEqual(won.front,[0,0,0]);
  assert.deepEqual(won.combat.lanes[0].power,[0,0]);
  assert.deepEqual(won.combat.lanes[0].claim,[4,0]);
  assert.deepEqual(won.posts[0],{team:0,turns:2});
  assert.deepEqual(won.combat.posts,initial.posts);
  assert.equal(won.people[0].mana,2);
  assert.equal(won.people[0].gold,2);
  assert.match(profile(1).personal.find(r=>r.label==='Last wave').value,/Captured/);
  assert.match(profile(2).shared.find(r=>r.label==='Watchposts').value,/Top Ruby ×2/);
  for(const turns of [1,0]){
    const wave=resolve('!push top','!push top');
    assert.equal(wave.posts[0].turns,turns);
    assert.equal(wave.combat.posts[0].turns,turns+1);
    assert.equal(wave.combat.lanes[0].postBonus,4);
    assert.deepEqual(wave.combat.lanes[0].power,[10,6]);
  }
  assert.deepEqual(read().posts[0],{team:-1,turns:0});
  const stale=resolve('!push top','!push top');
  assert.equal(stale.combat.lanes[0].postBonus,0);
  assert.equal(stale.combat.lanes[0].gate,0);
  assert.deepEqual(won.posts[0],{team:0,turns:2});
});

test('watchpost bids use rank and reserve strength, with independent capture, takeover and neutralization',()=>{
  const {say,resolve,profile}=match(20);
  say(16,'!claim mid'); // reserve Azure
  say(1,'!claim mid'); // active Ruby
  say(2,'!claim bot');
  const first=resolve();
  assert.deepEqual(first.combat.lanes[1].claim,[4,3]);
  assert.ok(profile(16).score>0);
  assert.equal(first.posts[1].team,0);
  assert.equal(first.posts[2].team,1);
  const second=resolve('!claim mid','!claim mid','!claim bot');
  assert.deepEqual(second.posts[1],{team:-1,turns:0});
  assert.deepEqual(second.posts[2],{team:0,turns:2});
  assert.deepEqual(second.combat.posts,first.posts);
  say(1,'!temper');
  const third=resolve('!claim mid','!claim mid');
  assert.deepEqual(third.combat.lanes[1].claim,[5,4]);
  assert.equal(third.posts[1].team,0);
});

test('unattended posts can stop a raid but cannot advance or deal damage even during late waves',()=>{
  const {resolve,read}=match(2);
  for(let i=0;i<12;i++)resolve('!push mid','!push mid');
  const before=resolve('!claim top','!push top');
  assert.equal(before.front[0],-1);
  const stop=resolve('!claim bot','!cut top');
  assert.deepEqual(stop.combat.lanes[0].power,[4,2]);
  assert.equal(stop.front[0],-1);
  assert.equal(stop.combat.lanes[0].gate,0);
  const idle=resolve('!hunt top','!claim mid');
  assert.equal(idle.front[0],-1);
  assert.deepEqual(idle.towers,before.towers);
  assert.deepEqual(read().core,before.core);
});

test('a watchpost cannot amplify an unaccompanied guardian',()=>{
  const {resolve,say}=match(4);
  say(2,'!class artificer');
  resolve('!claim mid','!push top','!hunt mid','!push bot');
  const clash=resolve('!claim mid','!siege mid');
  assert.deepEqual(clash.combat.lanes[1].power,[8,9]);
  assert.equal(clash.front[1],-1);
});

test('only a gank switches home through rotation and rejoining, even from reserve',()=>{
  const {say,read,resolve,profile,view}=match(20);
  const seat=n=>read().people.find(m=>m.number===n);
  const lane=n=>profile(n).personal.find(row=>row.label==='Lane').value;
  assert.ok(profile(16).choices.some(c=>c.cmd==='!gank bot'));
  say(16,'!gank');
  assert.equal(view().votes,0);
  say(16,'!gank bot');
  say(1,'!gank mid');
  say(2,'!push mid');
  assert.equal(seat(1).lane,0);
  const first=resolve();
  assert.equal(seat(1).lane,1);
  assert.equal(seat(2).lane,0);
  assert.equal(lane(16),'Bot');
  const attack=first.combat.orders.find(o=>o.number===16);
  assert.deepEqual([attack.fromLane,attack.lane,attack.power,attack.reserve],[1,2,5,true]);
  assert.equal(first.combat.people[0].lane,0);
  assert.equal(seat(1).gold,2);
  assert.equal(seat(1).mana,2);
  const same=resolve('!gank mid','!push bot');
  assert.equal(same.combat.orders.find(o=>o.number===1).power,3);
  for(let i=0;i<5;i++)resolve('!guard top','!guard top');
  assert.equal(lane(1),'Mid');
  assert.equal(lane(16),'Bot');
  say(1,'!game leave');say(1,'!join');
  assert.equal(lane(21),'Mid');
});

test('crossing jungle orders can be spotted, and wards stop the jam without undoing the switch',()=>{
  const {say,resolve,profile}=match(2);
  for(let i=0;i<2;i++)resolve('!push bot','!guard top');
  say(2,'!ward bot');
  const wave=resolve('!gank bot','!guard mid');
  const fight=wave.combat.lanes[2],o=wave.combat.orders.find(o=>o.number===1);
  assert.deepEqual([o.spotted,o.power,o.manaLost],[true,5,1]);
  assert.deepEqual(fight.turret,{team:1,status:'fired',target:1});
  assert.deepEqual(fight.power,[2,0]);
  assert.equal(wave.people[0].mana,3);
  assert.match(profile(1).personal.find(r=>r.label==='Last wave').value,/Spotted.*Turret/);
  say(2,'!ward bot');
  const home=resolve('!push','!guard mid').combat.orders.find(o=>o.number===1);
  assert.deepEqual([home.fromLane,home.lane,home.spotted,home.power],[2,2,false,6]);
});

test('an intact gate fires once, guards absorb the shot and unspotted gankers jam it',()=>{
  const {resolve}=match(4);
  for(let i=0;i<2;i++)resolve('!push top','!guard mid');
  const first=resolve('!push top','!guard mid','!push top');
  assert.deepEqual(first.combat.lanes[0].turret,{team:1,status:'fired',target:1});
  assert.deepEqual(first.combat.lanes[0].power,[7,0]);
  assert.equal(first.people[0].mana,3);
  assert.equal(first.people[2].mana,2);
  const escort=resolve('!push top','!guard mid','!guard top');
  assert.deepEqual(escort.combat.lanes[0].turret,{team:1,status:'guarded',target:3});
  assert.deepEqual(escort.combat.lanes[0].power,[9,0]);
  const jam=resolve('!push top','!guard mid','!gank top');
  assert.deepEqual(jam.combat.lanes[0].turret,{team:1,status:'jammed',target:3});
  assert.deepEqual(jam.combat.lanes[0].power,[13,0]);
  assert.equal(jam.towers[1][0],0);
  const exposed=resolve('!push top','!guard mid');
  assert.equal(exposed.combat.lanes[0].turret,null);
  assert.equal(exposed.combat.lanes[0].core,1);
});

test('spotting is per lane, floors at one power, and excludes hunts and post bids',()=>{
  const {say,resolve}=match(6);
  say(2,'!ward mid');
  const orders=resolve('!cut mid','!push top','!push mid','!push bot','!hunt mid','!claim mid').combat.orders;
  assert.deepEqual(orders.map(o=>o.spotted),[true,false,false,false,false,false]);
  assert.equal(orders[0].power,1);
});

test('the guardian follows the winning hunters to their chosen lane for one horn',()=>{
  const {say,read,resolve}=match(2);
  say(1,'!class ranger');
  say(2,'!class ranger');
  const before=structuredClone(read());
  const claim=resolve('!hunt bot','!push mid');
  assert.equal(claim.guardian,0);
  assert.equal(claim.dragon,2);
  assert.equal(claim.front[2],before.front[2]);
  const strike=resolve('!push top','!push top');
  assert.equal(strike.combat.guardian,0);
  assert.equal(strike.combat.dragon,2);
  assert.ok(strike.front[2]>claim.front[2]);
  assert.equal(strike.guardian,-1);
  const tie=resolve('!hunt mid','!hunt mid');
  assert.equal(tie.guardian,-1);
  assert.equal(tie.roost[0],tie.roost[1]);
  assert.ok(tie.roost[0]>0);
});

test('reversing the arrival order of a volley gives identical results',()=>{
  function volley(reverse){
    const {say,resolve}=match(6);
    const queue=['!cut top','!push top','!hunt bot','!hunt mid','!push mid','!guard mid'].map((cmd,i)=>[i+1,cmd]);
    if(reverse)queue.reverse();
    for(const [seat,cmd] of queue)say(seat,cmd);
    const {front,towers,core,guardian,dragon,roost,combat}=resolve();
    return {front,towers,core,guardian,dragon,roost,lanes:combat.lanes};
  }
  assert.deepEqual(volley(true),volley(false));
});

for(const count of [20,50])test('all '+count+' Rift seats can swing a lane, including the rotating reserves',()=>{
  const {read,say,profile,resolve}=match(count);
  const seen=new Set();
  for(let wave=0;wave<Math.ceil(count/15);wave++){
    const {people,active,reserve}=read();
    active.forEach(n=>seen.add(n));
    assert.equal(reserve,count-15);
    assert.deepEqual([0,1,2].map(l=>people.filter(x=>x.lane===l).length),[5,5,5]);
    const bench=Array.from({length:count},(_,i)=>i+1).find(n=>!active.includes(n));
    const before=profile(bench).score;
    for(let n=1;n<=count;n++)say(n,n===bench?'!push bot':'!push top');
    const {combat}=resolve();
    assert.deepEqual(combat.people.map(m=>m.number),active);
    assert.equal(combat.orders.length,count);
    const order=combat.orders.find(o=>o.number===bench);
    assert.ok(order.reserve&&order.power>0);
    assert.equal(order.lane,2);
    assert.equal(combat.lanes[2].winner,order.team);
    assert.ok(profile(bench).score>before);
  }
  assert.equal(seen.size,count);
});

test('class, mana, field actions and lane orders have independent budgets',()=>{
  const {say,view,read,resolve,profile}=match(2);
  const hero=()=>read().people.find(p=>p.number===1);
  say(1,'!class artificer');
  say(1,'!ward bot');
  say(1,'!ward mid');
  assert.equal(view().crew.find(p=>p.number===1).role,'Artificer');
  assert.deepEqual(read().wards[0],[0,0,1]);
  const first=resolve('!siege top','!push bot');
  assert.equal(first.combat.orders.find(o=>o.number===1).action,'push');
  assert.equal(first.front[0],1);
  assert.ok(hero().mana>=2);
  say(1,'!class ranger');
  assert.equal(view().crew.find(p=>p.number===1).role,'Artificer');
  assert.ok(!profile(1).choices.some(c=>c.cmd.startsWith('!class ')));
  resolve('!push top','!push bot');
  const {gold,mana,level}=hero();
  assert.ok(gold>=3);
  say(1,'!siege top');
  say(1,'!temper');
  say(1,'!temper');
  say(1,'!ward top');
  assert.equal(hero().gold,gold-3);
  assert.equal(hero().level,level+1);
  assert.deepEqual(read().wards[0],[0,0,0]);
  assert.equal(view().votes,1);
  say(2,'!ward top');
  say(2,'!siege bot');
  const strike=resolve();
  assert.equal(hero().mana,mana-2);
  assert.equal(strike.combat.lanes[0].gate,1);
  assert.equal(strike.combat.wards[1][0],1);
  assert.equal(strike.wards[1][0],0);
  assert.equal(strike.combat.lanes[2].gate,2);
  assert.equal(strike.towers[1][0],2);
  assert.equal(strike.towers[0][2],1);
});

test('guard recovers a losing front without taking unopposed enemy territory',()=>{
  const {resolve}=match(2);
  assert.equal(resolve('!push mid','!push top').front[1],1);
  assert.equal(resolve('!push mid','!guard mid').front[1],0);
  assert.equal(resolve('!push top','!guard mid').front[1],0);
});

test('a simultaneous heart knockout is a draw even when the Ruby order came first',()=>{
  const {say,view,resolve}=match(2);
  for(const n of [1,2])say(n,'!class lancer');
  for(let i=0;i<view().scene.limit&&view().phase==='open';i++)resolve('!push top','!push bot');
  assert.deepEqual(view().scene.core,[0,0]);
  assert.equal(view().end,'draw');
});

test('both cameras cover the same lanes, gates, shrine and active seats before and after a horn',()=>{
  function pair(snapshot){
    const plans=[false,true].map(tall=>design(scenes.rift,broadcastScene(snapshot,tall)));
    const positions=plans.map(plan=>{
      const {encounter:{id,lanes,cores,shrine},units,w,h}=plan;
      assert.equal(id,'rift');
      assert.equal(lanes.length,3);
      assert.equal(cores.length,2);
      assert.ok(lanes.every(l=>l.gates.length===2));
      const seats=snapshot.animating?snapshot.scene.combat.people.map(p=>p.number):snapshot.scene.active;
      assert.equal(units.length,seats.length);
      assert.deepEqual(new Set(units.map(u=>u.n)),new Set(seats));
      for(const {x,y} of units)assert.ok(x>0&&x<w&&y>0&&y<h);
      assert.doesNotMatch(names(plan)+flat(plan),/NaN|undefined|Infinity/);
      return [...cores,shrine,...lanes.flatMap(l=>[l.point,...l.gates])].map(([x,y])=>{
        assert.ok(x>0&&x<w&&y>0&&y<h);
        return [x/w,y/h];
      });
    });
    for(const [i,[x,y]] of positions[0].entries()){
      const [u,v]=positions[1][i];
      assert.ok(Math.abs(u-y)<.001&&Math.abs(v-(1-x))<.001,'landmark '+i+' moved between layouts');
    }
    return plans[0].encounter.lanes.map(l=>l.point[0]);
  }
  const {view,resolve}=match(20);
  let last=pair(view());
  for(let i=0;i<6;i++){
    const left=i<2?'!push top':'!push bot',right=i<2?'!push bot':'!push top';
    resolve(...Array.from({length:20},(_,j)=>j%2?right:left));
    const current=view();
    assert.deepEqual(pair({...current,animating:true}),last);
    const next=pair(current);
    assert.equal(Math.sign(next[0]-last[0]),i<2?1:-1);
    assert.equal(Math.sign(next[2]-last[2]),i<2?-1:1);
    assert.equal(next[1],last[1]);
    last=next;
  }
});

test('a solo Artificer can beat the announced opponent without hidden state',()=>{
  const lanes=['top','mid','bot'];
  for(const seed of [.01,.23,.37,.48,.65,.81,.99]){
    const {read,view,say,resolve}=match(1,seed);
    say(1,'!class artificer');
    for(let i=0;i<read().limit&&view().phase==='open';i++){
      const {cpu,people:[me],front}=read();
      const {action,lane}=cpu;
      if(me.gold>=3&&me.level<4)say(1,'!temper');
      else if(action==='siege')say(1,'!ward '+lanes[lane]);
      const counter=action==='push'?'cut':me.mana>=2?'siege':
        action==='siege'&&front[lane]<0?'guard':'hunt';
      say(1,'!'+counter+' '+lanes[lane]);
      assert.deepEqual(read().cpu,cpu);
      const after=resolve();
      const bot=after.combat.orders.find(o=>o.number===0);
      assert.equal(bot.action,action);
      assert.equal(bot.lane,lane);
    }
    assert.equal(view().end,'won','seed '+seed);
  }
});

test('unpaired minions get an announced rival until reinforcements arrive',()=>{
  for(const count of [3,15]){
    const {say,read,resolve}=match(count);
    const {cpu}=read();
    assert.equal(cpu.team,1);
    const {combat}=resolve(...Array(count).fill('!push'));
    assert.equal(combat.orders.length,count+1);
    const rival=combat.orders.find(o=>o.number===0);
    assert.equal(rival.action,cpu.action);
    assert.equal(rival.lane,cpu.lane);
    say(count+1,'!join');
    assert.equal(read().cpu,null);
  }
});

test('late advances hit the gate on wave 13 and hit harder on wave 17',()=>{
  const {resolve,read}=match(2);
  const hold=()=>resolve('!push mid','!push mid');
  const advance=()=>resolve('!push top','!push bot');
  for(let i=1;i<=12;i++)hold();
  assert.equal(read().towers[1][0],3);
  const start=advance();
  assert.equal(start.front[0],1);
  assert.equal(start.combat.lanes[0].gate,1);
  for(let i=14;i<=16;i++)hold();
  const surge=advance();
  assert.equal(surge.front[0],2);
  assert.equal(surge.combat.lanes[0].gate,2);
  assert.equal(surge.towers[1][0],0);
  assert.equal(surge.combat.lanes[0].core,0);
  assert.equal(advance().combat.lanes[0].core,2);
});

test('the four jungle trails and every objective are selectable from both cameras',()=>{
  for(const portrait of [false,true]){
    const viewport=portrait?{w:900,h:1600,portrait}:{w:1200,h:675,portrait};
    const front=[2,0,-2],field=riftMap(viewport,front);
    const pick=([x,y],from=0)=>pickRift(x/viewport.w,y/viewport.h,portrait,front,from);
    assert.equal(field.trails.length,4);
    for(const {team,gap,path} of field.trails){
      const node=path[Math.floor(path.length/2)];
      assert.deepEqual(pick(node,gap),{kind:'jungle',team,lane:gap+1});
      assert.deepEqual(pick(node,gap+1),{kind:'jungle',team,lane:gap});
    }
    for(const team of [0,1]){
      const route=jungleRoute(field.trails,team,0,2);
      assert.equal(route.length,11);
      assert.deepEqual(route,jungleRoute(field.trails,team,2,0).reverse());
      assert.deepEqual(jungleRoute(field.trails,team,0,0),[]);
      assert.equal(pick(field.cores[team]).kind,'core');
      assert.equal(pick(field.wards[team]).kind,'ward');
      assert.equal(pick(field.forges[team]).kind,'forge');
      for(const [l,lane] of field.lanes.entries()){
        assert.deepEqual(pick(lane.gates[team]),{kind:'gate',team,lane:l});
        assert.deepEqual(pick(lane.post),{kind:'post',team:-1,lane:l});
        assert.deepEqual(pick(lane.point),{kind:'lane',team:-1,lane:l});
      }
    }
    assert.equal(pick(field.shrine).kind,'shrine');
    assert.equal(pick(field.camp).kind,'camp');
  }
});

test('the broadcast animates the actual jungle crossings and never previews private orders',()=>{
  const {view,say,resolve}=match(20);
  say(1,'!gank bot');
  say(2,'!guard mid');
  const before=view();
  resolve();
  for(const portrait of [false,true]){
    const render=snapshot=>design(scenes.rift,broadcastScene(snapshot,portrait));
    const hidden=render(before);
    assert.deepEqual(hidden.encounter.selected,[]);
    assert.ok(hidden.units.every(m=>!m.motion.order));
    const live=render({...view(),animating:true});
    for(const [number,team,to] of [[1,0,2],[2,1,1]]){
      const item=live.units.find(m=>m.n===number);
      assert.deepEqual(item.motion.route,jungleRoute(live.encounter.trails,team,0,to));
      assert.deepEqual(item.motion.target,live.encounter.lanes[to].point);
    }
    assert.doesNotMatch(flat(live),/NaN|Infinity|undefined/);
  }
});
