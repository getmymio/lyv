import {test} from 'node:test';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {games,createGameRoom,publishedGames} from '../src/games/room.mjs';
import {scenes} from '../public/games/production.js';
import {design,flat,names,textureFile} from '../public/games/atlas.js';
import {catalogue,broadcastScene} from '../public/games/stage.js';

function setup(id,n,seed=32) {
  let now=1100;
  const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const room=createGameRoom({clock:()=>now,random});
  room.control({action:'start',pace:'manual',id});
  const tell=(i,text)=>room.receive({name:'Player'+i,text,at:now,provider:'local'});
  for(let i=0;i<n;i++)tell(i,'!join');
  const read=()=>room.snapshot();
  function next(){
    if(!games[id].realtime)room.control({action:'resolve'});
    now+=games[id].realtime?(id==='rift'?6000:800):9000;
    room.tick();
    return read();
  }
  return {read,tell,next,room,wait:ms=>{now+=ms;room.tick()}};
}
test('sixteen live, forty-four registered across launchers, scenes and game rules',()=>{
  assert.equal(publishedGames.length,16);
  assert.equal(Object.keys(games).length,44);
  for(const list of [scenes,catalogue])assert.deepEqual(Object.keys(games).sort(),Object.keys(list).sort());
});
const waves=['aram','doom'];
const liveOpener={'ferry-hungry':'!cook egg',rift:'!guard',climber:'!hop',farm:'!sow carrot',village:'!fell',tower:'!board',lastshop:'!ward',seal:'!escort',cork:'!brew hush',aisle:'!stock 4',wagons:'!gift 1 bell',boss:'!cannon high hook',millwater:'!build mill'};
for(const id of Object.keys(games)){
  test(id+' accepts simultaneous orders and provides both layouts and personal reports',()=>{
    for(const count of [1,20,50,80]){
      const {room,read,tell,next,wait}=setup(id,count);
      if(id==='boss'||id==='ferry-hungry'||id==='borrowed-walls')wait(800);
      const v=read();
      assert.equal(v.players,count);
      for(let i=0;i<count;i++){
        const job=v.actions[i%v.actions.length];
        if(job&&!v.realtime)assert.ok(tell(i,job.cmd),job.cmd);
        const cmd=id==='borrowed-walls'?(v.scene.walls.seats[i].site==='ford'?'!ride abbey':'!ride ford'):
          v.realtime?liveOpener[id]:v.choices[i%v.choices.length].cmd;
        assert.ok(tell(i,cmd),id+' opening action '+cmd);
      }
      assert.equal(read().votes,v.realtime?0:count,id+' votes');
      const snap=next();
      assert.equal(snap.turn,v.realtime?count:1);
      for(const i of [1,count]){
        const p=room.profile(v.round,String(i));
        assert.ok(p.personal.length&&p.shared.length);
        assert.ok(p.choices.length);
        assert.doesNotMatch(JSON.stringify(p),/undefined|NaN/);
      }
      for(const portrait of [false,true]){
        const plan=design(scenes[id],broadcastScene(room.snapshot(true),portrait));
        const visible=waves.includes(id)?Math.min(count,15):count;
        assert.equal(new Set(plan.units.map(unit=>unit.n)).size,visible);
        for(const u of plan.units)assert.ok(u.x>0&&u.y>0&&u.x<plan.w&&u.y<plan.h,JSON.stringify(u));
        assert.doesNotMatch(names(plan),/undefined|NaN/);
      }
    }
  });
}
test('league deploys every chatter at once and gives each army three squads of five',()=>{
  for(const size of [20,50,80]){
    const {read}=setup('rift',size);
    const {heroes,minions}=read().scene;
    assert.equal(new Set(heroes.map(m=>m.n)).size,size);
    for(const team of [0,1])for(const lane of [0,1,2]){
      assert.equal(minions.filter(m=>m.lane===lane&&m.team===team).length,5);
      assert.ok(heroes.some(m=>m.lane===lane&&m.team===team));
    }
  }
});
for(const id of waves)test(id+' gives every seat time on the field',()=>{
  for(const n of [20,50,80]){
    const {read,tell,next}=setup(id,n);
    let v=read();
    const seen=new Set();
    for(let i=0;i<Math.ceil(n/15);i++){
      assert.equal(v.scene.reserve,n-15);
      for(let lane=0;lane<3;lane++)assert.equal(v.scene.people.filter(x=>x.lane===lane).length,5);
      v.scene.active.forEach(key=>seen.add(key));
      for(let j=0;j<n;j++)tell(j,v.choices[j%v.choices.length].cmd);
      v=next();
    }
    assert.equal(seen.size,n);
  }
});
test('scrolling removes idle climbers and a rejoin cannot escape elimination',()=>{
 const {next,tell,read,wait}=setup('climber',2);
 let v=read();
 tell(0,'!spikes');wait(800);
 for(let t=0;t<9;t++){tell(0,'!hop');v=next();}
 assert.equal(v.scene.cut,0);
 wait(6800);v=read();
 assert.ok(v.scene.cut>0);
 assert.equal(v.scene.units.length,1);
 tell(1,'!game leave');tell(1,'!join');tell(1,'!hop');
 assert.equal(read().votes,0);
 assert.equal(read().scene.units.length,1);
});
test('a solo climber and dungeon party can complete their missions',()=>{
  for(let seed=1;seed<=20;seed++){
    let game=setup('climber',1,seed),v=game.read();
    game.tell(0,'!spikes');game.wait(800);
    for(let t=0;t<50&&!v.end;t++){
      game.tell(0,v.scene.storm.side?'!climb left':'!climb right');
      game.wait(3200);v=game.read();
    }
    assert.equal(v.end,'won');
    game=setup('dungeon',1,seed);v=game.read();
    game.tell(0,'!class ranger');
    game.tell(0,'!bold');
    for(let t=0;t<v.scene.turnLimit&&!v.end;t++){
      const {units:[hero],boss,floor,rooms}=v.scene;
      const room=rooms.findIndex(r=>boss||r.hp>0);
      if(floor>1&&hero.path==='base')game.tell(0,'!path force');
      const move=!hero.hp?'!revenge':hero.focus>=2?'!skill':
        rooms[room].intent.hit>=4?'!dodge':hero.loot?'!cast':'!strike';
      game.tell(0,move+' in '+(room+1));
      assert.equal(game.read().votes,1);
      v=game.next();
    }
    assert.equal(v.scene.floor,6);
    assert.ok(v.scene.boss);
    assert.equal(v.scene.dragon,0);
    assert.equal(v.end,'won',JSON.stringify(v.stats));
  }
});

test('small dungeon parties stay centred after heroes switch rooms',()=>{
  const {room}=setup('dungeon',20);
  const live=room.snapshot(true);
  for(const portrait of [false,true]){
    const scene=broadcastScene(live,portrait);
    for(let n=1;n<=6;n++){
      const units=scene.units.slice(0,n).map(u=>({...u,slot:0}));
      const plan=design(scenes.dungeon,{...scene,units});
      const centre=plan.encounter.rooms[0].x;
      for(const hero of plan.units){
        assert.ok(plan.units.some(peer=>peer.y===hero.y&&Math.abs(hero.x+peer.x-2*centre)<.001));
      }
    }
  }
});

for(const count of [20,50])test('dungeon keeps '+count+' heroes on screen through every floor in both layouts',()=>{
  const {room,read,next,tell}=setup('dungeon',count);
  for(let i=0;i<count;i++){
    tell(i,'!class ranger');
    tell(i,'!bold');
  }
  const maps=new Set(),previous=new Map();
  let v=read(),portals=0;
  while(!v.end&&v.turn<60){
    const {floor,boss,rooms,units}=v.scene;
    if(!v.turn||floor!==v.scene.combat.floor||boss!==v.scene.combat.boss){
      const live=room.snapshot(true);
      for(const portrait of [false,true]){
        const plan=design(scenes.dungeon,broadcastScene(live,portrait));
        assert.equal(plan.encounter.floor,floor);
        assert.equal(plan.marks.some(m=>m.type==='dungeon:Dragon'),boss);
        assert.equal(new Set(plan.units.map(u=>u.n)).size,count);
        for(const {x,y} of plan.units)assert.ok(x>0&&x<plan.w&&y>0&&y<plan.h);
        const svg=flat(plan);
        assert.equal(svg.match(/data-player=/g)?.length,count);
        assert.ok(svg.includes('/games/'+plan.backdrop.name));
        assert.doesNotMatch(svg,/NaN|undefined|\.webp\.png/);
        assert.ok(existsSync(new URL('../public/games/'+textureFile(plan.backdrop.name),import.meta.url)));
        if(portrait){
          const {w,h,encounter}=plan;
          const [a,b,c,d]=encounter.rooms;
          assert.equal(a.x,w/4);
          assert.equal(a.x+b.x,w);
          assert.equal(a.chestX+b.chestX,w);
          assert.equal(a.y,b.y);
          assert.equal(a.y+h/2,c.y);
          assert.equal(c.x,a.x);
          assert.equal(d.x,b.x);
          assert.equal(c.y,d.y);
          const gate=plan.marks.find(m=>m.type===(boss?'dungeon:Dragon':'dungeon:portal'));
          assert.equal(gate.x,w/2);
          assert.equal(gate.y-(boss?gate.k*.28:31),h/2);
          for(const {x,y,motion:{slot}} of plan.units){
            assert.equal(Math.floor(x/(w/2))+2*Math.floor(y/(h/2)),slot);
          }
        }
        if(!boss)maps.add(plan.backdrop.name);
        if(v.turn){
          // Play out the old room while the next map is already in the room snapshot.
          const replay=design(scenes.dungeon,broadcastScene({...live,animating:true},portrait));
          assert.ok(replay.encounter.portal);
          assert.equal(replay.backdrop.name,previous.get(portrait));
        }
        previous.set(portrait,plan.backdrop.name);
      }
    }
    const targets=rooms.map((_,i)=>i).filter(i=>boss||rooms[i].hp);
    for(const [i,hero] of units.entries()){
      const target=targets[i%targets.length];
      if(floor>1&&hero.path==='base')tell(i,'!path force');
      const cmd=!hero.hp?'!revenge':hero.focus>=2?'!skill':
        rooms[target].intent.hit>=4?'!dodge':hero.loot?'!cast':'!strike';
      tell(i,cmd+' in '+(target+1));
    }
    assert.equal(read().votes,count);
    v=next();
    if(v.scene.floor!==floor||v.scene.boss!==boss){
      assert.ok(v.scene.combat.rooms.filter(r=>!r.hp||r.cleared).length>=3);
      portals++;
    }
  }
  assert.equal(portals,6);
  assert.equal(maps.size,12);
  assert.equal(v.end,'won');
});

test('dragon strength follows active adventurers, and a lethal hit prevents retaliation for every room',()=>{
 const game=games.dungeon;
 const s=game.create({random:()=>.3});
 const responses=Array.from({length:20},(_,i)=>({player:{key:String(i+1)},cmd:'!cast'}));
 for(const {player} of responses)game.join(s,player);
 s.floor=6;s.boss=true;
 s.dragon=13;
 const first=game.act(s,'!cast',{responses});
 assert.equal(first.end,undefined);
 // A full party now has multiple opportunities to react to the dragon.
 assert.ok(s.dragon>56);
 s.dragon=9;
 const hp=Object.values(s.members).map(m=>m.hp);
 const next=game.act(s,'!strike',{responses:responses.map(o=>({...o,cmd:'!strike'}))});
 assert.equal(next.end,'won');
 assert.deepEqual(Object.values(s.members).map(m=>m.hp),hp);
});

test('a departed climber does not win the race at the storm limit',()=>{
 const game=games.climber;
 const s=game.create({random:()=>0});
 const players=[{key:'1'},{key:'2'},{key:'3'}];
 for(const p of players)game.join(s,p);
 s.t=31;s.high=9;s.members['1'].level=9;
 s.members['2'].level=7;s.members['3'].level=4;
 game.leave(s,'1');
 const end=game.act(s,'!rest',{responses:players.slice(1).map(player=>({player,cmd:'!rest'}))});
 assert.deepEqual(end.winners,['2']);
});
