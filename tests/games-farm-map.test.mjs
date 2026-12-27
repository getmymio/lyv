import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';
import {farm} from '../src/games/farm.mjs';
import {places,crops,npcs} from '../public/games/farm-data.js';
import {design,names,flat} from '../public/games/atlas.js';
import {farmModels} from '../public/games/farm-models.js';
import {createFarmWalks,farmRoads,farmRoute} from '../public/games/farm-walk.js';
import {scenes} from '../public/games/settlements.js';

function grow(size,where){
  const s=farm.create();
  const crew=Array.from({length:size},(_,i)=>({key:String(i+1),number:i+1,label:'PlayerName'+(i+1)}));
  for(const player of crew){
    farm.join(s,player);
    farm.act(s,'!sow '+Object.keys(crops)[player.number%7],{player});
  }
  farm.tick(s,{now:56000});
  if(where)for(const player of crew)farm.act(s,'!go '+where,{player});
  const {scene}=farm.view(s);
  return portrait=>design(scenes.farm,{...scene,crew,viewport:portrait?{w:900,h:1600,portrait}:{w:1200,h:675,portrait}});
}

test('farm map preserves plots, worker names, animal actions and quest destinations in both layouts',()=>{
  for(const size of [1,20,50,80]){
    const plan=grow(size);
    for(const portrait of [false,true]){
      const board=plan(portrait),hud=names(board);
      assert.match(board.backdrop.name,portrait?/tall\.webp$/:/greenway\.webp$/);
      assert.equal(board.units.length,size);
      assert.equal(board.encounter.cells.filter(p=>p.n!=null).length,size);
      assert.equal((hud.match(/data-plot=/g)||[]).length,size);
      assert.equal((hud.match(/data-nameplate=/g)||[]).length,size);
      assert.equal((hud.match(/data-farm-seed=/g)||[]).length,size===1?7:size===20?0:size===50?6:0);
      for(const key of Object.keys(places))assert.ok(hud.includes('data-farm-place="'+key+'"'));
      for(const npc of Object.values(npcs))assert.ok(hud.includes('!talk '+npc.name));
      for(const id of ['dairy','goat','pasture','horse','coop','ducks','sty','rabbit','apiary','pond'])
        assert.ok(hud.includes('data-farm-task="'+id+'"'));
      assert.ok(!/undefined|NaN|Infinity/.test(hud+flat(board,true)));
      assert.ok(flat(board,true).includes(board.backdrop.name));
    }
  }
});

test('players can use the names printed on farm signs for !go destinations',()=>{
  const s=farm.create(),player={key:'1'};
  farm.join(s,player);
  for(const [id,label] of Object.entries(places)){
    if(id!=='field')assert.equal(farm.parse(s,'!go '+label,{player}),'!go '+id);
  }
});

test('farm keeps every worker on the map when a whole group visits one destination',()=>{
  for(const place of Object.keys(places)){
    const plan=grow(50,place);
    for(const tall of [false,true]){
      const {units,w,h}=plan(tall);
      assert.ok(units.every(p=>p.x>0&&p.x<w&&p.y>0&&p.y<h&&p.motion.place===place));
      assert.equal(new Set(units.map(p=>p.x+','+p.y)).size,50,place);
    }
  }
});

function village(scene,portrait=false){
  const viewport=portrait?{w:900,h:1600,portrait}:{w:1200,h:675,portrait};
  return design(scenes.farm,{...scene,crew:[],viewport});
}

test('workers between town and the mill use alleys around planted beds in either layout',()=>{
  for(const size of [1,20,50,80])for(const tall of [false,true]){
    const town=grow(size,'bakery')(tall);
    const mill=grow(size,'mill')(tall);
    const roads=farmRoads(town);
    const trip=farmRoute(roads,town.units[0],mill.units[0]);
    assert.ok(trip.duration>5&&trip.duration<16,'long trip should take several seconds');
    for(let i=1;i<trip.points.length;i++){
      const a=trip.points[i-1],b=trip.points[i];
      for(let j=0;j<50;j++){
        const x=a.x+(b.x-a.x)*j/50,y=a.y+(b.y-a.y)*j/50;
        const inside=town.encounter.cells.some(c=>Math.abs(c.x-x)<c.width*.4&&Math.abs(c.y-y)<c.height*.4);
        assert.ok(!inside,`${size} players, portrait=${tall}, travelled through crops at ${x} ${y}`);
      }
    }
    if(tall){
      for(const p of trip.points){
        if(p.y>360&&p.y<520)assert.ok(p.x>=411&&p.x<=456,'Use the path between the fenced pastures');
      }
    }
  }
});

test('workers keep their pace through repeat updates and redirect from their feet on a new order',()=>{
  for(const tall of [false,true]){
    const walks=createFarmWalks();
    const mill=grow(1,'mill')(tall),bakery=grow(1,'bakery')(tall);
    const pos=unit=>[unit.walk.x,unit.walk.y];
    const step=(unit,dt)=>{
      const [x,y]=pos(unit);
      walks.advance(dt);
      assert.ok(Math.hypot(x-unit.walk.x,y-unit.walk.y)<=dt*(tall?186:133)+.001);
    };
    walks.update(bakery);
    walks.update(mill);
    const worker=mill.units[0];
    for(let i=0;i<72;i++){
      if(i%6===0)walks.update(mill);
      step(worker,1/24);
    }
    const middle=pos(worker);
    assert.notDeepEqual(middle,[worker.x,worker.y]);
    assert.ok(Math.hypot(middle[0]-bakery.units[0].x,middle[1]-bakery.units[0].y)>160);
    walks.advance(0);
    assert.deepEqual(pos(worker),middle);
    walks.update(bakery);
    assert.deepEqual(pos(bakery.units[0]),middle);
    for(let i=0;i<400;i++)step(bakery.units[0],1/30);
    assert.deepEqual(pos(bakery.units[0]),[bakery.units[0].x,bakery.units[0].y]);
  }
});

test('a burst of workers joining with an errand walks from individual plots, then settles at separate gates',()=>{
  for(const tall of [false,true]){
    const walks=createFarmWalks();
    walks.update(village(farm.view(farm.create()).scene,tall));
    const crowd=grow(50,'bakery')(tall);
    walks.update(crowd);
    assert.equal(new Set(crowd.units.map(p=>[p.walk.x,p.walk.y].join(','))).size,50);
    for(const p of crowd.units)assert.ok(p.walk.y>150+(tall?400:34));
    for(let i=0;i<500;i++)walks.advance(1/30);
    for(const p of crowd.units)assert.deepEqual([p.walk.x,p.walk.y],[p.x,p.y]);
    const next=grow(50,'mill')(tall);
    walks.update(next,true);
    for(const p of next.units)assert.deepEqual([p.walk.x,p.walk.y],[p.x,p.y]);
  }
});

test('a fresh round never inherits another player’s route from the same seat',()=>{
  const walks=createFarmWalks();
  const plot=grow(1)(false),town=grow(1,'chapel')(false);
  walks.update(plot,false,11);
  walks.update(town,false,11);
  walks.advance(1);
  assert.notEqual(town.units[0].walk.x,plot.units[0].x);
  const next=grow(1)(false);
  walks.update(next,false,12);
  assert.equal(next.units[0].walk.x,next.units[0].x);
  assert.equal(next.units[0].walk.y,next.units[0].y);
});

test('a crowded farm keeps leaders local and draws them behind the names and shop signs',()=>{
  const crowd=grow(80,'bakery'),plots=grow(80);
  for(const portrait of [false,true]){
    const walks=createFarmWalks(),board=crowd(portrait);
    walks.update(plots(portrait));
    walks.update(board);
    const hud=names(board);
    for(const {walk:{plate},x,y} of board.units){
      assert.ok(Math.abs(plate.x-x)<board.w/2,'a leader crossed half the farm');
      assert.ok(Math.abs(plate.y-y)<board.h/2,'a leader crossed half the farm');
    }
    assert.equal((hud.match(/data-walk-link=/g)||[]).length,80);
    assert.ok(hud.lastIndexOf('data-walk-link=')<hud.indexOf('data-nameplate='));
    assert.ok(hud.lastIndexOf('data-at-rest=')<hud.indexOf('data-farm-place='));
    for(const dt of [0,.42,.7,.9,1.1,1.4,5]){
      walks.advance(dt);
      const boxes=board.units.map(unit=>unit.walk.plate);
      for(const [i,a] of boxes.entries()){
        for(const b of boxes.slice(i+1)){
          assert.ok(2*Math.abs(a.x-b.x)>=a.b+b.b||2*Math.abs(a.y-b.y)>=a.d+b.d,'travellers overlap');
        }
      }
    }
  }
});

test('a moving nameplate lifts clear when its worker passes another farmer',()=>{
  const walks=createFarmWalks();
  walks.update(grow(20)(false));
  const board=grow(20)(false);
  const traveler=board.units[3];
  // Re-aim this seat at the bakery before rebuilding labels as the stage does.
  Object.assign(traveler,grow(1,'bakery')(false).units[0],{n:4,p:traveler.p});
  walks.update(board);
  names(board);
  for(let i=0;i<120;i++){
    walks.advance(1/24);
    const a=traveler.walk.plate;
    assert.ok(a&&Number.isFinite(a.x)&&Number.isFinite(a.y),'nameplate must track a walking worker');
    for(const p of board.units){
      if(p===traveler)continue;
      const b=p.walk.plate;
      assert.ok(Math.abs(a.x-b.x)*2>=a.b+b.b||Math.abs(a.y-b.y)*2>=a.d+b.d,'overlap at frame '+i);
    }
  }
});

test('a winning delivery reaches the shop before the final frame freezes',()=>{
  const walks=createFarmWalks();
  const bakery=grow(1,'bakery')(false);
  walks.update(grow(1,'mill')(false));
  let stops=0;
  walks.update(bakery,false,undefined,()=>stops++);
  walks.advance(.8);
  assert.equal(stops,0);
  for(let i=0;i<600;i++)walks.advance(1/30);
  assert.equal(stops,1);
  assert.equal(bakery.units[0].walk.x,bakery.units[0].x);
});

test('the empty farm has no automatic planting, watering, harvests or rewards',()=>{
  const s=farm.create();
  const examples=[false,true].map(tall=>village(farm.view(s).scene,tall).encounter.cells);
  for(let second=0;second<=240;second++){
    if(second)assert.ok(farm.tick(s,{now:1000*second}));
    const {scene}=farm.view(s);
    assert.equal(scene.output+scene.quests+scene.turn,0);
    assert.equal(scene.assets.length,0);
    assert.ok(scene.chores.every(c=>c.bonus===0));
    for(const [i,tall] of [false,true].entries()){
      const plan=village(scene,tall);
      assert.equal(plan.units.length,0);
      assert.ok(plan.encounter.cells.every(c=>!c.tending&&!c.watered&&!c.ripe&&!c.n));
      assert.deepEqual(plan.encounter.cells,examples[i]);
      if(!second){
        const hud=names(plan);
        assert.equal((hud.match(/data-farm-npc=/g)||[]).length,8);
        for(const npc of Object.values(npcs))assert.ok(hud.includes('!talk '+npc.name));
        assert.doesNotMatch(hud,/data-player|data-plot|data-username|undefined|NaN/);
        assert.doesNotMatch(flat(plan,true),/undefined|NaN/);
      }
    }
  }
  assert.equal(s.startedAt,null);
  assert.equal(s.people.size,0);
});

test('each villager strolls inside one small area, separate from all other villagers',()=>{
  const homes={Fern:'sty',Nell:'dairy',Tobin:'mill',Clover:'apiary',Finn:'pond',Kit:'coop',Rue:'pasture',Hazel:'orchard',
    Pip:'bakery',Mara:'market',Una:'inn',Bram:'smith',Sol:'chapel'};
  const s=farm.create(),visited=new Set();
  const state=[false,true].map(()=>({home:new Map(),last:new Map(),moves:new Map()}));
  for(let t=0;t<=240;t++){
    farm.tick(s,{now:t*1000});
    const {scene}=farm.view(s);
    const plans=[village(scene),village(scene,true)];
    const intent=plan=>plan.encounter.hands.map(h=>[h.name,h.motion.place,h.motion.action]);
    assert.deepEqual(intent(plans[0]),intent(plans[1]));
    for(const [i,plan] of plans.entries()){
      const {home,last,moves}=state[i],scale=i?1.48:1;
      const {hands,sites}=plan.encounter;
      assert.equal(hands.length,13);
      let walking=0;
      for(const p of hands){
        const {name,x,y,motion}=p;
        assert.equal(motion.place,homes[name],name);
        assert.equal(motion.action,'idle');
        const [sx,sy,,,w,h,u=sx,v=sy]=sites[motion.place];
        assert.ok(Math.abs(x-u)<=w/2&&Math.abs(y-v)<=h/2,name+' left their site');
        if(!home.has(name))home.set(name,p);
        const a=home.get(name),b=last.get(name);
        assert.ok(Math.hypot(x-a.x,y-a.y)<=20*scale,name+' went too far');
        assert.ok(hands.every(q=>q===p||Math.hypot(x-q.x,y-q.y)>42*scale),name+' crowded another NPC');
        if(b&&(x!==b.x||y!==b.y)){
          walking++;
          moves.set(name,(moves.get(name)||0)+1);
          visited.add(name);
        }
        last.set(name,p);
      }
      assert.ok(walking<=2,'Too many villagers walking at '+t);
    }
  }
  assert.equal(visited.size,13);
  for(const {moves} of state)for(const name of Object.keys(homes)){
    assert.ok(moves.get(name)>0&&moves.get(name)<=16,name+' needs short walks with idle time');
  }
});

test('NPC hands stay empty while viewers keep working tools',()=>{
  const parts=[];
  const draw=farmModels({local:(...p)=>parts.push(p),cylinder:(...p)=>parts.push(p),beam:(...p)=>parts.push(p)});
  function figure(trade,action){
    parts.length=0;
    draw('farm:farmer',0,0,1,'#fff',0,0,{n:1,place:'field',trade,action});
    return JSON.stringify(parts);
  }
  const bare=figure('grower','idle');
  assert.equal(figure('grower','water'),bare);
  assert.equal(figure('grower','reap'),bare);
  assert.notEqual(figure(null,'water'),figure(null,'reap'));
});

test('a paused NPC day freezes and the first farmer receives fresh goals and a full set of jobs',()=>{
  let now=9000;
  const room=createGameRoom({clock:()=>now,live:true});
  room.control({action:'start',id:'farm'});
  const snap=()=>room.snapshot(true);
  const before=snap();
  now+=17000;
  assert.ok(snap().revision>before.revision);
  room.control({action:'pause'});
  const stopped=snap().scene;
  now+=80000;
  assert.deepEqual(snap().scene,stopped);
  room.control({action:'resume'});
  const say=text=>room.receive({provider:'twitch',name:'Cedar',authorId:'one',text,at:now});
  say('!coop');
  const view=snap();
  assert.equal(view.players,1);
  assert.equal(view.turn,1);
  assert.equal(view.scene.target,36);
  assert.equal(view.scene.questTarget,2);
  assert.equal(view.scene.assets[0].earned,1);
  const map=village(view.scene);
  assert.ok(map.encounter.hands.every(h=>h.motion.place!=='coop'));
  assert.ok(map.encounter.cells.every(c=>!c.community));
  assert.equal(map.units.length,1);
  say('!leave');
  assert.equal(snap().players,0);
  assert.equal(village(snap().scene).encounter.hands.length,13);
});
