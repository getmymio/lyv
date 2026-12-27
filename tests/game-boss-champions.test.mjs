import test from 'node:test';
import assert from 'node:assert/strict';
import {champions} from '../public/games/boss-champions.js';
import {boss,bossBulletin} from '../src/games/boss.mjs';
import {fighter,input,step,contact,fightView} from '../src/games/boss-fight.mjs';
import {createGameRoom} from '../src/games/room.mjs';

const roomForBoss=()=>createGameRoom({clock:()=>10000,lineup:['boss']});
const start={action:'start',id:'boss'};

test('Boss previews and rounds without an explicit selection use the first champion',()=>{
  const room=roomForBoss();
  assert.equal(room.snapshot().preview.boss.scene.boss.champion,champions[0].id);
  room.control(start);
  assert.equal(room.snapshot(true).scene.boss.champion,champions[0].id);
});

test('the selected champion reaches desk, broadcast and rematch in every room phase',()=>{
  const room=roomForBoss();
  for(const {id} of champions){
    for(let match=0;match<2;match++){
      room.control({...start,champion:id});
      const {round}=room.current();
      for(const action of ['bossInput','pause','resume','finish']){
        room.control({action,round,held:[],activate:true});
        assert.equal(room.snapshot().scene.boss.champion,id);
        assert.equal(room.snapshot(true).scene.boss.champion,id);
      }
      room.control({action:'clear',round});
    }
  }
});

test('invalid champion IDs fail before opening a room or changing the next launch',()=>{
  const room=roomForBoss();
  for(const champion of [null,false,0,'','unknown',{},[champions[0].id]]){
    assert.throws(()=>room.control({...start,champion}),{status:422});
    assert.equal(room.current(),null);
  }
  room.control(start);
  assert.equal(room.snapshot().scene.boss.champion,champions[0].id);
});

test('champions share ordinary hit timing, damage and score but get their own victory calls',()=>{
  let reference;
  for(const {id,name} of champions){
    const state=boss.create({champion:id});
    boss.join(state,{key:'player',label:'Viewer'});
    boss.keyboard(state,{held:[],press:null,activate:true});
    boss.tick(state,{now:4350});
    boss.keyboard(state,{held:['s'],press:'s'});
    boss.tick(state,{now:5000});
    const {champion,...fight}=boss.view(state).scene.boss;
    assert.equal(champion,id);
    assert.equal(fight.fight.champion,id);
    delete fight.fight.champion;
    assert.equal(fight.events[0].result,'hit');
    if(reference)assert.deepEqual(fight,reference);
    else reference=fight;
    const result=boss.tick(state,{now:182000});
    assert.equal(result.end,'lost');
    const {scene,prompt}=boss.view(state);
    const bulletin=bossBulletin(scene,result.end,new Set());
    for(const text of [result.note,prompt,bulletin.text])assert.ok(text.includes(name),text);
  }
});

test('two successful kicks earn a signature. It costs 40 once and cannot refill itself',()=>{
  let now=10000;
  const room=createGameRoom({clock:()=>now,lineup:['boss']});
  room.control({...start,champion:'jinra'});
  const {round}=room.current();
  const press=key=>room.control({action:'bossInput',round,held:key?[key]:[],press:key,activate:true});
  const fight=()=>room.snapshot(true).scene.boss.fight;
  press(null);
  assert.throws(()=>press('e'),/40/);
  press(null);
  room.receive({provider:'twitch',channelId:'stream',authorId:'user',name:'Chat',providerId:'join',text:'!cannon mid',at:now});
  now=14300;
  press('s');press(null);
  now=17300;
  press('s');press(null);
  now=20300;
  assert.equal(fight().meter,40);
  press('e');
  assert.equal(fight().move.label,'Bell Palm');
  assert.equal(fight().meter,0);
  now=20500;
  press('e');
  assert.equal(fight().last.move,'signature');
  assert.equal(fight().last.result,'hit');
  assert.equal(fight().meter,0);
  press(null);
  now=21300;
  assert.throws(()=>press('q'),/100/);
});

test('room validates E and R like the other keys and rejects forged presses',()=>{
  const room=roomForBoss();
  room.control(start);
  const {round}=room.current();
  const send=(held,press=null)=>room.control({action:'bossInput',round,held,press});
  const keys=['left','right','up','down','a','s','d','f','g','q','e','r'];
  assert.throws(()=>send(['r'],'r'),/60/);
  assert.throws(()=>send(['a'],'r'),/Invalid fighting input/);
  assert.throws(()=>send(['R'],'R'),/Invalid fighting input/);
  assert.throws(()=>send(['e','e'],'e'),/Invalid fighting input/);
  assert.throws(()=>send(['a'],'e'),/Invalid fighting input/);
  assert.throws(()=>send(['E'],'E'),/Invalid fighting input/);
  assert.throws(()=>send([...keys,'e']),/Invalid fighting input/);
  send(keys);
  send([]);
  assert.equal(room.snapshot().scene.boss.fight.move,null);
});

const cast=(id,x=0,combo=0)=>{
  const f=fighter(id);
  f.meter=90;
  f.stamina=30000;
  f.x=x;
  f.combo=combo;
  assert.deepEqual(input(f,{held:['e'],press:'e'}),{});
  assert.equal(f.meter,50);
  assert.equal(f.move?.name,'signature');
  assert.equal(f.move.label,champions.find(c=>c.id===id).signature);
  return f;
};
const collide=(f,zone,side=-1,launcher='cannon')=>{
  step(f,180);
  return contact(f,{id:1,n:side===1?2:1,zone,side,launcher,body:'rubber'});
};

test('both-sided signatures cover distinct lanes and trade speed for movement',()=>{
  for(const id of ['jinra','raze']){
    assert.equal(collide(cast(id),'high',1).value,0);
    assert.equal(collide(cast(id),'mid').value,0);
    assert.ok(collide(cast(id),'low').value>0);
  }
  const palm=cast('jinra'),wheel=cast('raze');
  step(palm,70);
  step(wheel,70);
  const shot={zone:'mid',side:1,body:'hook',launcher:'cannon'};
  assert.equal(contact(palm,shot).value,0);
  assert.equal(contact(wheel,shot).value,1);
  step(palm,370);
  step(wheel,370);
  assert.equal(fightView(palm).x,0);
  assert.ok(fightView(wheel).x<0);
  assert.equal(collide(cast('brann'),'low',1,'sling').value,0);
  assert.equal(collide(cast('brann'),'mid').value,0);
  assert.ok(collide(cast('brann'),'high').value>0);
});

test('a blink changes position, the rend pierces slings from range, both leave the rear open',()=>{
  const ghost=cast('vey',1000);
  assert.equal(collide(ghost,'high').result,'hit');
  assert.ok(fightView(ghost).x<0);
  assert.equal(collide(cast('vey'),'low',1).result,'miss');
  assert.equal(collide(cast('silt',1000),'low',-1,'sling').result,'hit');
  assert.equal(collide(cast('silt'),'mid').result,'hit');
  assert.equal(collide(cast('silt'),'high').result,'miss');
  assert.equal(collide(cast('silt'),'mid',1).result,'miss');
});

test('Frost Veil restores stamina once, Blood Pact rewards every frontal counter',()=>{
  for(const [id,result,gain] of [['sova','parry',30],['varro','counter',12]]){
    const f=cast(id);
    step(f,180);
    const before=fightView(f).stamina;
    assert.equal(collide(f,'low').result,result);
    assert.equal(fightView(f).stamina,before+gain);
    assert.equal(contact(f,{id:2,n:3,side:-1,zone:'high',launcher:'sling',body:'hook'}).result,result);
    assert.equal(fightView(f).stamina,before+(id==='sova'?30:24));
    assert.equal(collide(cast(id),'low',1).result,'miss');
    assert.equal(collide(cast(id,1000),'mid').result,'miss');
  }
});

test('Moon Hunt chooses the next incoming side and lunges without a direction key',()=>{
  const s=boss.create({champion:'morrow'});
  const p={key:'viewer',label:'Viewer'};
  boss.join(s,p);
  boss.keyboard(s,{activate:true,held:[]});
  boss.tick(s,{now:4280});
  s.fight.meter=40;
  s.fight.facing=1;
  s.fight.x=1000;
  boss.keyboard(s,{held:['e'],press:'e'});
  boss.tick(s,{now:4500});
  const f=boss.view(s).scene.boss.fight;
  assert.equal(f.last.move,'signature');
  assert.equal(f.last.result,'hit');
  assert.equal(f.facing,-1);
  assert.ok(f.x<1);
  assert.equal(f.meter,0);
});

test('a signature spends meter only on a grounded launch and can buffer through recovery',()=>{
  const f=fighter('jinra');
  f.meter=100;
  const press=key=>input(f,{held:[key],press:key});
  assert.deepEqual(press('up'),{});
  step(f,250);
  assert.ok(press('e').error);
  assert.equal(f.meter,100);
  step(f,1000);
  assert.deepEqual(press('a'),{});
  step(f,1190);
  assert.deepEqual(press('e'),{});
  assert.equal(f.meter,100);
  step(f,1300);
  assert.equal(f.move.name,'signature');
  assert.equal(f.meter,60);
  const snapshot=fightView(f);
  step(f,snapshot.move.activeUntil);
  assert.equal(contact(f,{id:1,n:2,zone:'mid',side:1,launcher:'cannon',body:'spring'}).result,'miss');
  assert.equal(f.meter,60);
});

const threat=(f,time,side=-1,zone='low',body='spring')=>{
  step(f,time);
  return contact(f,{id:time,n:side===1?2:1,zone,side,launcher:'cannon',body});
};
function tap(f,key,time=0){
  step(f,time);
  assert.deepEqual(input(f,{held:[key],press:key}),{});
  input(f,{held:[]});
}

test('only Vey can evade one forward shot during the first 110 ms of a dash',()=>{
  const dash=id=>{
    const f=fighter(id);
    tap(f,'left');
    tap(f,'left',100);
    return f;
  };
  const f=dash('vey');
  assert.equal(threat(f,189).value,0);
  assert.equal(f.meter,0);
  assert.ok(threat(f,193).value>0);
  assert.ok(threat(dash('vey'),210).value>0);
  assert.ok(threat(dash('vey'),159,1).value>0);
  assert.ok(threat(dash('jinra'),159).value>0);
});

test('clean throws, sword hits and wolf lunges recover stamina only on contact',()=>{
  for(const [id,keys,gain,body] of [
    ['brann',['g'],12,'hook'],['varro',['d'],10,'fuse'],['morrow',['down','left','d'],12],
    ['morrow',['e'],12],['jinra',['d'],0]
  ]){
    const f=fighter(id);
    f.stamina=55000;
    f.meter=50;
    keys.forEach(k=>tap(f,k));
    step(f,175);
    const before=f.stamina;
    const bad=structuredClone(f);
    assert.equal(threat(f,175,-1,'high').value,0);
    assert.equal(f.stamina,before+gain*1000);
    assert.ok(threat(bad,175,body?-1:1,'high',body).value>0);
    assert.equal(bad.stamina,before);
  }
});

test('Frost Veil needs a front parry first and protects the opposite side once for 720 ms',()=>{
  const f=cast('sova');
  assert.ok(threat(f,50,1).value>0);
  assert.equal(threat(f,120).result,'parry');
  const late=structuredClone(f);
  assert.equal(fightView(f).followUp.side,1);
  assert.ok(threat(f,470,-1).value>0);
  assert.equal(threat(f,839,1).reason,'frost');
  assert.ok(threat(f,840,1).value>0);
  assert.equal(f.meter,50);
  assert.ok(threat(late,840,1).value>0);
});

test('Razek drops one delayed meteor. Silt needs two prior stops to land an extra low or mid bite',()=>{
  const fire=cast('raze');
  assert.ok(threat(fire,719).value>0);
  assert.equal(threat(fire,900,1,'high').reason,'meteor');
  assert.equal(fire.meter,50);
  assert.ok(threat(fire,940).value>0);
  assert.ok(threat(cast('raze'),960).value>0);
  const croc=cast('silt',0,2);
  assert.equal(croc.move.label,'Riptide Rend');
  assert.ok(threat(cast('silt',0,1),700).value>0);
  assert.ok(threat(croc,680,1,'high').value>0);
  assert.ok(croc.x<0);
  assert.equal(threat(croc,850,1,'mid').reason,'bite');
  assert.ok(threat(croc,950).value>0);
  assert.equal(croc.meter,50);
});

test('Execution Arc refunds 15 once on a chain or confirmed knockout, never on a rescue alone',()=>{
  assert.equal(champions.length,9);
  assert.equal(cast('orrin').move.label,'Execution Arc');
  assert.ok(threat(cast('orrin'),180,1).value>0);
  for(const zone of ['high','mid','low'])assert.equal(threat(cast('orrin'),180,-1,zone).value,0);
  for(const [chain,final,net,expected] of [
    [0,false,false,15],[1,false,false,15],[0,true,true,0],[0,true,false,15],[1,true,false,15]
  ]){
    const s=boss.create({champion:'orrin'});
    boss.join(s,{key:'p1',label:'Player'});
    boss.keyboard(s,{activate:true,held:[]});
    if(final){
      boss.tick(s,{now:s.origin+146000});
      s.seats.get(1).remaining=4;
      s.seats.get(1).active=true;
      s.seats.get(1).net=net?1:null;
    }
    const start=s.origin+(final?150000:0);
    boss.tick(s,{now:start+2320});
    s.fight.meter=40;
    s.fight.combo=chain;
    boss.keyboard(s,{held:['e'],press:'e'});
    boss.tick(s,{now:start+2500});
    assert.equal(s.fight.meter,0);
    boss.tick(s,{now:start+3000});
    assert.equal(s.fight.meter,expected);
  }
});

test('the next fighter in a 20-person volley can trigger a follow-up across a long frame',()=>{
  for(const [champion,effect] of [['raze','meteor'],['sova','frost'],['silt','bite']]){
    const s=boss.create({champion});
    for(let i=1;i<=20;i++)boss.join(s,{key:'p'+i,label:'Fighter '+i});
    boss.keyboard(s,{activate:true,held:[]});
    boss.tick(s,{now:s.origin+2340});
    s.fight.meter=40;
    s.fight.combo=2;
    boss.keyboard(s,{held:['e'],press:'e'});
    const fine=structuredClone(s);
    for(let t=2350;t<3600;t+=33)boss.tick(fine,{now:fine.origin+t});
    for(const run of [s,fine]){
      boss.tick(run,{now:run.origin+3600});
      assert.equal(run.events[0].reason,'signature');
      assert.equal(run.events[1].reason,effect);
      assert.equal(run.bells.mid,0);
      assert.equal(run.fight.meter,0);
      assert.equal(fightView(run.fight).followUp,null);
    }
    assert.deepEqual(boss.view(s).scene.boss,boss.view(fine).scene.boss);
  }
});
