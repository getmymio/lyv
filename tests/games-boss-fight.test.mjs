import test from 'node:test';
import assert from 'node:assert/strict';
import {boss} from '../src/games/boss.mjs';
import {open,arrive,order,advance,direct,project} from '../src/games/boss-show.mjs';

function arena(n=1,cmd='!cannon mid spring'){
  const s=open();
  for(let i=1;i<=n;i++){
    arrive(s,{key:'p'+i,label:'Viewer '+i});
    order(s,i,cmd);
  }
  return s;
}
const to=(s,t)=>advance(s,s.origin+t);
const read=s=>project(s).fight;
function controlled(n,cmd){
  const s=arena(n,cmd);
  boss.keyboard(s,{held:[],press:null,activate:true});
  return s;
}
function key(s,t,press,held=press?[press]:[]){
  to(s,t);
  assert.deepEqual(boss.keyboard(s,{held,press}),{});
}
function tap(s,t,press,held=[]){
  key(s,t,press,[...held,press]);
  key(s,t,null,held);
}

test('keyboard takes over once, guards do not stick and movement follows the server clock',()=>{
  const s=arena();
  assert.equal(read(s)?.active,false);
  direct(s,'!catch mid');
  assert.deepEqual(boss.keyboard(s,null),{});
  assert.ok(project(s).guard.pending);
  key(s,10,'right');
  assert.equal(read(s).active,true);
  assert.ok(direct(s,'!bat high').error);
  assert.equal(project(s).guard.pending,null);
  assert.ok(to(s,43));
  assert.ok(read(s).x>0);
  assert.equal(read(s).facing,1);
  key(s,200,'f',['right','f']);
  assert.equal(read(s).guard,true);
  to(s,851);
  assert.equal(read(s).guard,false);
  assert.equal(read(s).vx,0);
  assert.ok(read(s).x<=1);
  assert.equal('held' in read(s),false);
});

test('two quick taps dash, holding up only jumps once, and down crouches on landing',()=>{
  const s=arena();
  tap(s,100,'right');
  key(s,246,'right');
  assert.equal(read(s).move.name,'dash');
  key(s,500,'up');
  key(s,880,null,['up']);
  assert.equal(read(s).y,1);
  key(s,975,'down',['up','down']);
  assert.equal(read(s).crouch,false);
  to(s,1270);
  assert.equal(read(s).crouch,true);
  assert.equal(read(s).y,0);
});

test('activation before a viewer joins runs a warmup without burning the show clock',()=>{
  const s=open({now:1000});
  boss.keyboard(s,{held:[],press:null,activate:true});
  assert.equal(read(s).active,true);
  assert.equal(read(s).facing,-1);
  boss.keyboard(s,{held:['right'],press:'right'});
  advance(s,1120);
  assert.ok(read(s).x>0);
  boss.keyboard(s,{held:['d'],press:'d'});
  advance(s,1240);
  assert.equal(read(s).move.started,-120);
  advance(s,61000);
  arrive(s,{key:'p1',label:'Player'});
  assert.equal(read(s).move,null);
  assert.equal(read(s).facing,1);
  assert.equal(s.t,0);
  assert.equal(read(s).vx,0);
  tap(s,1930,'left');
  tap(s,2390,'s');
  to(s,2500);
  assert.equal(read(s).last.at,2500);
  assert.equal(read(s).last.result,'hit');
});

test('A A S and A S D cancel into different finishers, early tap buffers only once',()=>{
  for(const [middle,end,name] of [['a','s','flurry'],['s','d','launcher']]){
    const s=arena();
    tap(s,2000,'a');
    tap(s,2070,middle);
    assert.equal(read(s).move.name,'jab');
    tap(s,2320,end);
    assert.equal(read(s).move.name,name);
    to(s,2500);
    assert.equal(read(s).last.result,'hit');
    assert.equal(read(s).last.move,name);
    assert.ok(read(s).meter>0);
    to(s,3000);
    assert.equal(s.bells.mid,0);
    assert.equal(read(s).move,null);
  }
});

test('small audiences get extra flights per charge, without losing a minute of coverage',()=>{
  for(const [size,perCharge] of [[1,5],[2,4],[3,3],[4,2],[5,2],[6,2],[7,2],[8,1],[20,1],[99,1]]){
    const s=controlled(size,'!cannon mid');
    to(s,15000);
    const p=s.seats.get(1);
    assert.equal(p.shots,perCharge);
    assert.equal(p.remaining,3);
    assert.ok(s.bells.mid>1&&s.bells.mid<=1.51);
    to(s,60000);
    assert.equal(p.shots,4*perCharge);
    assert.equal(p.active,false);
    assert.equal(p.remaining,0);
  }
});

test('a clean first strike kills a solo minion once and preserves the next launch',()=>{
  const s=controlled(1,'!cannon mid hook');
  tap(s,2375,'a');
  to(s,2500);
  assert.equal(project(s).flights[0].result,'hit');
  assert.equal(project(s).seats[0].deaths,0);
  to(s,3000);
  const view=boss.view(s),p={key:'p1'};
  const b=view.scene.boss,first=b.seats[0];
  assert.equal(b.events[0].fatal,true);
  assert.equal(b.events[0].out,false);
  assert.equal(first.deaths,1);
  assert.equal(first.respawnAt,3650);
  assert.equal(first.eliminated,false);
  assert.equal(first.nextAt,4000);
  assert.equal(boss.stats(s,p,view).personal.Deaths,1);
  assert.equal(boss.stats(s,p,view).shared.KOs,1);
  assert.match(boss.query(s,p,'!score'),/1 death/);
  assert.equal(order(s,1,'!sling high').error,undefined);
  to(s,3650);
  assert.equal(project(s).seats[0].respawnAt,null);
  to(s,4000);
  assert.equal(s.flights[0].launcher,'sling');
  assert.equal(s.flights[0].zone,'high');
  assert.equal(s.seats.get(1).deaths,1);
});

test('a reversal, a chip hit, a net and a paired flight all prevent death',()=>{
  const reversal=controlled(1,'!cannon mid rubber');
  tap(reversal,2375,'a');
  const guard=controlled(1,'!cannon mid');
  key(guard,2200,'f');
  const net=controlled(1,'!cannon mid spring');
  to(net,3000);
  assert.equal(net.seats.get(1).net,1);
  tap(net,5375,'g');
  const pair=controlled(2,'!cannon mid fuse');
  order(pair,1,'!offer');
  order(pair,2,'!fire 1');
  tap(pair,2375,'g');
  for(const [s,t,reason] of [[reversal,3000,'rubber'],[guard,3000,'guard'],[net,6000,'catch'],[pair,3000,'catch']]){
    to(s,t);
    const event=project(s).events.at(-1);
    assert.equal(event.reason,reason);
    assert.equal(event.fatal,false);
    assert.equal(event.out,false);
    assert.equal(s.seats.get(1).deaths,0);
    assert.equal(s.seats.get(1).respawnAt,null);
  }
  assert.equal(net.events.at(-1).save,1);
  assert.equal(pair.events.at(-1).loader,2);
});

test('next launch estimates include scheduled shots, late crowds join the next full volley',()=>{
  const regular=controlled(20);
  to(regular,3000);
  assert.equal(project(regular).seats[0].nextAt,16000);
  const s=controlled(1);
  to(s,3200);
  for(let i=2;i<=99;i++)arrive(s,{key:'p'+i,label:'Chat '+i});
  assert.equal(project(s).seats[1].nextAt,16000);
  assert.equal(order(s,2,'!offer').error,undefined);
  assert.equal(order(s,3,'!fire 2').error,undefined);
  to(s,8800);
  assert.equal(s.flights.length,1);
  assert.equal(s.flights[0].n,1);
  to(s,16000);
  assert.equal(s.flights[0].loader,3);
  assert.equal(s.flights[0].n,2);
  assert.equal(s.flights[0].N,99);
});

test('a repeat cannot spend the same meter twice. Q only lights after earned hits',()=>{
  const s=controlled(1,'!cannon mid fuse');
  assert.ok(boss.keyboard(s,{held:['q'],press:'q'}).error);
  key(s,150,'left');
  key(s,400,null);
  for(let t=2500;t<15000;t+=3000)tap(s,t-130,'g');
  to(s,14900);
  assert.equal(read(s).meter,100);
  assert.equal(read(s).combo,5);
  tap(s,17050,'q');
  assert.equal(read(s).meter,0);
  to(s,17500);
  assert.equal(read(s).last.move,'super');
  assert.equal(read(s).last.result,'hit');
  assert.equal(read(s).meter,0);
  assert.ok(boss.keyboard(s,{held:['q'],press:'q'}).error);
});

test('down then forward rush and jump attacks have real reach and finite recovery',()=>{
  const s=arena(1,'!cannon low');
  tap(s,2110,'down');
  tap(s,2250,'left');
  tap(s,2330,'d');
  to(s,2500);
  assert.equal(read(s).last.move,'rush');
  assert.equal(read(s).last.result,'hit');
  assert.ok(read(s).x<0);
  const a=arena(1,'!sling high');
  tap(a,2200,'up');
  key(a,2310,'a');
  to(a,2500);
  assert.ok(read(a).y>.9);
  assert.equal(read(a).last.move,'air');
  assert.equal(read(a).last.result,'hit');
  key(a,2730,'a');
  to(a,2900);
  assert.equal(read(a).move,null);
});

test('F only parries a fresh, correctly aimed guard. Sustained F breaks, release clears',()=>{
  function tryGuard(at,zone,held=['f']){
    const s=arena(1,'!cannon '+zone);
    key(s,at,'f',held);
    to(s,3000);
    return s;
  }
  assert.equal(tryGuard(2361,'high').bells.high,0);
  assert.equal(tryGuard(2360,'mid').bells.mid,.5);
  assert.equal(tryGuard(2390,'low').bells.low,1);
  assert.equal(tryGuard(2390,'low',['f','down']).bells.low,0);
  const s=controlled();
  key(s,0,'f');
  for(let t=200;t<=5000;t+=200)key(s,t,null,['f']);
  assert.equal(read(s).guard,false);
  boss.keyboard(s,null);
  key(s,5100,'f');
  assert.equal(read(s).guard,true);
});

test('the contact frame locks one decision, before the landing and after the launch',()=>{
  const s=arena(1,'!cannon mid hook');
  tap(s,800,'left');
  to(s,1300);
  assert.equal(project(s).flights[0].resolved,false);
  assert.equal(project(s).flights[0].value,undefined);
  order(s,1,'!spawn rubber');
  const faceAway=structuredClone(s),far=structuredClone(s);
  tap(faceAway,2000,'right');
  key(far,1600,'right');
  tap(far,2210,'left');
  for(const room of [s,faceAway,far]){
    tap(room,2400,'a');
    to(room,2500);
    assert.equal(read(room).last.result,room===s?'hit':'miss');
    const shot=project(room).flights[0];
    assert.equal(shot.resolved,true);
    assert.equal(shot.body,'hook');
    assert.equal(shot.side,-1);
    shot.contact.x=10;
    assert.ok(project(room).flights[0].contact.x<=1);
    tap(room,2520,'g');
    to(room,3000);
    assert.equal(room.events.length,1);
    assert.equal(room.events[0].applied,room===s?0:1);
  }
});

test('routes and bodies counter specific attacks. A grab chooses a counterthrow by stance',()=>{
  for(const [cmd,button,mods,result,reason] of [
    ['!cannon mid rubber','a',[],'miss','rubber'],
    ['!cannon high fuse','d',[],'miss','fuse'],
    ['!sling low','s',['down'],'miss','ramp'],
    ['!cannon low','s',['down'],'hit','sweep'],
    ['!cannon mid hook','g',[],'miss','hook'],
    ['!cannon mid hook','g',['down'],'counter','catch'],
    ['!cannon mid rubber','g',['down'],'miss','rubber'],
    ['!cannon mid fuse','g',['left'],'miss','fuse']
  ]){
    const s=arena(1,cmd);
    tap(s,2345,button,mods);
    to(s,3000);
    assert.equal(read(s).last.result,result);
    assert.equal(s.events[0].reason,reason);
    assert.equal(s.bells[s.events[0].zone]>0,result==='miss');
  }
});

test('motion input beats an incidental double tap and a held direction can set facing',()=>{
  const s=controlled();
  tap(s,10,'left');
  tap(s,60,'down');
  tap(s,130,'left');
  tap(s,190,'d');
  assert.equal(read(s).move.name,'rush');
  key(s,880,null,['right']);
  assert.equal(read(s).facing,1);
  key(s,900,'a',['right','a']);
  key(s,1070,'a',['right','a']);
  assert.equal(read(s).move.name,'jab');
  key(s,1220,'a',['right','a']);
  assert.equal(read(s).move,null);
});

test('masked roster data and untrusted input cannot mutate the fight or claim meter',()=>{
  const s=arena();
  for(const invalid of [{held:['bad']},{held:['a'],press:'up'},{held:['f','f']},{held:'a'}]){
    assert.ok(boss.keyboard(s,invalid).error);
  }
  assert.equal(read(s).active,false);
  tap(s,220,'a');
  const projected=read(s);
  projected.move.name='super';
  assert.equal(read(s).move.name,'jab');
  assert.equal(read(s).meter,0);
});

test('a fresh guard or blind attack spam cannot hold a mixed crowd for the show',()=>{
  for(const size of [1,20,99]){
    for(const strategy of ['hold','mash']){
      const s=controlled(size,'!cannon mid');
      for(let t=0;t<180000&&!s.ending;t+=200){
        to(s,t);
        if(s.ending)break;
        if(t%30000===5000)for(let n=1;n<=size;n++){
          order(s,n,['!cannon high hook','!cannon mid rubber','!sling low fuse'][n%3]);
        }
        if(strategy==='hold')key(s,t,t===0?'f':null,['f']);
        else tap(s,t,'a');
      }
      to(s,180000);
      assert.equal(s.ending,'won',size+' vs '+strategy);
      assert.ok(Math.abs([...s.seats.values()].reduce((sum,p)=>sum+p.credit,0)-9)<1e-9);
    }
  }
});

test('a timed defense can save the final bell. Coarse and fine ticks agree exactly',()=>{
  function run(step){
    const s=controlled(1,'!cannon mid');
    for(let t=0;t<180000&&!s.ending;t+=3000){
      if(t%30000===0)order(s,1,'!again');
      tap(s,t+2375,'g');
      for(let i=t+2375+step;i<t+3000&&!s.ending;i+=step)to(s,i);
      to(s,t+3000);
    }
    assert.equal(s.ending,'lost');
    assert.equal(s.seats.get(1).eliminated,true);
    assert.equal(s.seats.get(1).deaths,51);
    assert.equal(s.seats.get(1).respawnAt,null);
    assert.equal(s.events.at(-1).fatal,true);
    assert.equal(s.events.at(-1).out,true);
    assert.equal(s.bells.mid,0);
    assert.ok(read(s).best>=30);
    return project(s);
  }
  assert.deepEqual(run(5000),run(33));
});
