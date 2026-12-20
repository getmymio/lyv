import assert from 'node:assert/strict';
import test from 'node:test';
import {scenes} from '../public/games/builders.js';
import {games} from '../src/games/builders.mjs';

const player={key:'p',label:'Pine'};
const routes={
  water:s=>s.units===4?'!store':s.mills<5?'!sluice mills':'!sluice baths',
  trade:s=>s.loaded?'!coast':'!load '+s.orders[s.delivered],
  temple:s=>['!market','!temple','!offer'][s.turn%3],
  village:s=>['!farmer','!hunter','!forester','!herbalist'][s.turn%4],
  metro:s=>['!solar','!zone homes','!zone jobs','!zone homes','!zone jobs','!park'][s.turn],
  food:s=>s.rounds[s.turn]?'!boba '+(s.turn===s.party?6:4):'!taco 4'
};
for(const [id,select] of Object.entries(routes)){
  test(id+' offers a legal solo win across all starting layouts',()=>{
    const game=games[id];
    for(const roll of [0,.35,.63,.95]){
      const ctx={legacy:{},random:()=>roll,player};
      const state=game.create(ctx);
      let result;
      for(let i=0;i<16&&!result?.end;i++){
        const cmd=select(state);
        const v=game.view(state,ctx);
        assert.ok(v.choices.some(c=>c.cmd===cmd),cmd);
        result=game.act(state,cmd,ctx);
        assert.equal(result.error,undefined);
      }
      assert.equal(result.end,'won',result.note);
      if(id==='food') assert.deepEqual(result.winners,[player.key]);
      assert.equal(result.legacy.seasons,1);
      assert.doesNotMatch(JSON.stringify(game.view(state,ctx).scene),/"key":/);
      game.leave(state,player.key);
      assert.equal(state.people.size,0);
    }
  });
}
test('equal stall offers split profit independently of order',()=>{
  const game=games.food,ctx={legacy:{},random:()=>0,player},s=game.create(ctx);
  const responses=[player,{key:'b',label:'Oak'}].map(player=>({player,cmd:'!taco 6'}));
  const result=game.act(s,'!taco 6',{...ctx,responses});
  assert.deepEqual(result.awards.map(a=>a.points),[28,28]);
  assert.equal(game.stats(s,player).personal.Profit,'$28');
});
test('flood damage is persistent until a spillway is earned',()=>{
  for(const seasons of [0,1]){
    const game=games.water,ctx={legacy:{seasons},random:()=>0,player},s=game.create(ctx);
    game.act(s,'!sluice mills',ctx);
    assert.equal(s.floods,1-seasons);
  }
});
test('a normal opening season cannot fill the tank before the overflow warning',()=>{
  const game=games.water,ctx={legacy:{},random:()=>.9,player},s=game.create(ctx);
  const canStore=()=>game.view(s).choices.some(c=>c.cmd==='!store');
  assert.deepEqual(s.rain,[3,4,2]);
  assert.equal(canStore(),false);
  assert.ok(game.act(s,'!store',ctx).error);
  assert.equal(s.units,3);
  for(let i=0;i<3;i++)game.act(s,'!sluice mills',ctx);
  assert.equal(game.view(s).scene.danger,true);
  assert.equal(canStore(),true);
  game.act(s,'!store',ctx);
  assert.equal(canStore(),false);
  assert.equal(s.floods,0);
  assert.equal(s.tank,1);
});
test('food returns the individual winner only on a decisive human victory',()=>{
  const game=games.food,ctx={legacy:{},random:()=>0,player};
  const rival={key:'other',label:'Oak'};
  for(const tied of [false,true]){
    const state=game.create(ctx);
    for(let i=0;i<3;i++){
      const cmd=state.rounds[i]?'!boba 4':'!taco 4';
      const responses=[{player:rival,cmd:tied?cmd:state.rounds[i]?'!taco 4':'!boba 4'},{player,cmd}];
      const result=game.act(state,cmd,{...ctx,responses});
      assert.deepEqual(result.winners,i===2&&!tied?[player.key]:undefined);
      if(i===2)assert.equal(result.end,tied?'draw':'won');
    }
  }
});

for(const [id,game] of Object.entries(games)){
  test(id+' gives 50 players shifts and visible positions on both canvases',()=>{
    const ctx={legacy:{},random:()=>.4},s=game.create(ctx);
    const crew=Array.from({length:50},(_,i)=>({key:'private-'+i,label:'<River>'+i}));
    crew.forEach(p=>game.join(s,p));
    const scene=game.view(s).scene;
    for(const viewport of [{w:1200,h:675,portrait:false},{w:900,h:1600,portrait:true}]){
      const svg=scenes[id]({...scene,viewport,focus:1,crew:crew.map((p,i)=>({number:i+1,name:p.label,...game.member(s,p)}))});
      assert.doesNotMatch(svg,/NaN|undefined|<River>|private-/);
      assert.equal(new Set([...svg.matchAll(/data-player="(\d+)"/g)].map(m=>m[1])).size,50);
      const coords=[...svg.matchAll(/data-player="\d+" transform="translate\(([^)]+)\)/g)].map(m=>m[1]);
      assert.equal(new Set(coords).size,50,'all workers have room');
    }
    let result;
    if(id==='food'){
      const responses=crew.map(player=>({player,cmd:'!taco 4'}));
      for(let i=0;i<3;i++){
        result=game.act(s,'!taco 4',{...ctx,player:crew[0],responses});
        assert.equal(result.awards.length,50);
      }
      assert.equal(result.end,'draw');
    }else{
      for(let i=0;i<120&&!result?.end;i++){
        result=game.act(s,routes[id](s),{...ctx,player:crew[i%crew.length]});
        assert.equal(result.error,undefined);
      }
      assert.equal(result.end,'won',result.note);
      assert.equal(s.cleared,9);
    }
    assert.ok([...s.people.values()].every(w=>w.shifts>0));
  });
}

const resources={
  water:s=>[s.mills,s.baths],trade:s=>[s.coins,s.watches],temple:s=>[s.goods,s.charges],
  metro:s=>[s.power,-s.traffic],village:s=>[s.stock[0],s.stock[2]]
};
for(const [id,read] of Object.entries(resources)){
  test(id+' keeps 50 independent two-step machines and credits both supply lines',()=>{
    const g=games[id],s=g.create({legacy:{},random:()=>.3});
    const people=Array.from({length:50},(_,i)=>({key:'account-'+i,label:'Farmer'+i}));
    people.forEach(p=>g.join(s,p));
    const start=read(s);
    const cmd=i=>g.interactions[i%2];
    for(const [i,player] of people.entries()){
      assert.ok(g.view(s).actions.some(x=>x.cmd===cmd(i)));
      assert.equal(g.personal(s,cmd(i),{player}).points,0);
    }
    assert.deepEqual(read(s),start);
    assert.ok(g.view(s).scene.worksites.every(q=>q.charge===1));
    for(const [i,player] of people.entries()){
      assert.equal(g.personal(s,cmd(i),{player}).points,2);
      assert.ok(g.personal(s,cmd(i),{player}).error);
      assert.equal(g.extraStats(s,player)[1].value,1);
    }
    assert.equal(s.turn,0);
    assert.deepEqual(read(s),start.map(n=>n+2));
    assert.deepEqual(s.supplies,[7,7]);
    assert.doesNotMatch(JSON.stringify(g.view(s)),/account-/);
    assert.equal(g.validPersonal(s,'!bogus'),false);
  });
}
test('the furnace burns one banked heat to protect a winter supply',()=>{
  const g=games.village,ctx={player,legacy:{},random:()=>0},s=g.create(ctx);
  for(let i=0;i<2;i++)g.personal(s,'!smoke wood',ctx);
  assert.equal(s.heat,1);
  for(const c of ['!farmer','!hunter','!forester','!hunter'])g.act(s,c,ctx);
  assert.equal(s.heat,0);
  assert.equal(s.stock[0],4);
});
test('personal menu prep benefits only its matching vendor in this rush',()=>{
  const g=games.food,ctx={player,legacy:{},random:()=>0},s=g.create(ctx);
  const other={key:'p2',label:'Birch'};
  for(let i=0;i<2;i++)g.personal(s,'!grill',ctx);
  assert.ok(g.personal(s,'!shake',ctx).error);
  g.personal(s,'!shake',{player:other});
  const responses=[player,other].map(player=>({player,cmd:'!taco 6'}));
  const result=g.act(s,'!taco 6',{...ctx,responses});
  assert.deepEqual(result.awards.map(x=>x.points),[30,28]);
  assert.equal(s.people.get('p').charge,0);
  assert.equal(g.personal(s,'!shake',ctx).points,0);
});
