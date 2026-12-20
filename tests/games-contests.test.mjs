import {test} from 'node:test';
import assert from 'node:assert/strict';
import {games} from '../src/games/contests.mjs';

const pine={key:'1',label:'Pine'},reed={key:'2',label:'Reed'};
function fixture(id){
  const game=games[id],ctx={random:()=>.42,player:pine};
  const state=game.create(ctx);
  const view=()=>game.view(state,ctx);
  const move=(cmd,...others)=>{
    const inputs=[cmd,...others].map((cmd,i)=>({cmd,player:[pine,reed][i]}));
    for(const input of inputs) game.join(state,input.player);
    const result=game.act(state,cmd,{...ctx,responses:inputs});
    assert.ok(result.note);
    return result;
  };
  return {state,game,view,ctx,move};
}

const policies={
  party:(s,v)=>v.scene.dodge?'!dodge '+s.safe:'!star',
  estate:()=>'!buy',
  horde:s=>'!'+(s.enemy+1),
  raid:s=>s.round%3===2?'!ult':'!guard '+(s.target+1),
  arena:s=>s.round===2?'!r':'!q',
  regiment:s=>s.round?'!shieldwall':'!flank left'
};
for(const [id,choose] of Object.entries(policies)){
  test(id+' can be won by one chatter using visible moves',()=>{
    const {state,view,move,game}=fixture(id);
    let result;
    for(let i=0;i<13&&!result?.end;i++){
      const v=view();
      const cmd=choose(state,v);
      assert.ok(v.choices.some(c=>c.cmd===cmd),cmd);
      result=move(cmd);
      assert.ok(game.member(state,pine).role);
      assert.doesNotMatch(JSON.stringify(view().scene),/"key":|NaN|undefined/);
      assert.ok(game.stats(state,pine).personal);
    }
    assert.equal(result.end,'won');
    if(['party','estate','regiment','arena'].includes(id)) assert.deepEqual(result.winners,[pine.key]);
  });
}
test('property rights are exclusive and rent transfers without overdraft',()=>{
  const {state,game,move,view}=fixture('estate');
  assert.equal(game.host(state,'!map harbour',{turn:0}).error,undefined);
  assert.equal(view().scene.map,'harbour');
  state.roll=1;
  move('!buy','!buy');
  assert.equal(state.deeds[1],pine.key);
  assert.deepEqual(state.people.map(p=>p.coins),[8,8]);
  assert.ok(game.host(state,'!map grove',{turn:1}).error);
  game.leave(state,pine.key);
  assert.equal(state.deeds[1],'');
});
test('party offers different movement and charges a star only at the gate',()=>{
  const {state,move,view}=fixture('party');
  state.roll=4;
  move('!path high','!roll');
  assert.deepEqual(state.people.map(p=>p.pos),[6,4]);
  state.roll=2;
  move('!star','!star');
  assert.deepEqual(state.people.map(p=>p.stars),[0,1]);
  assert.ok(view().scene.dodge);
  const before=state.people.map(p=>p.coins);
  move('!dodge '+state.safe,'!dodge '+(state.safe%3+1));
  assert.deepEqual(state.people.map(p=>p.coins),[before[0]+4,before[1]]);
});
test('guard focus belongs to the player, and pillars can fall',()=>{
  const {state,move,game}=fixture('raid');
  game.host(state,'!slam 3');
  move('!guard 3','!heal');
  assert.equal(state.people[0].focus,1);
  assert.equal(state.people[1].focus,0);
  assert.deepEqual(state.pillars,[4,4,4]);
  let result;
  for(let i=0;i<6;i++) result=move('!ult');
  assert.equal(result.end,'lost');
});
test('arena resolves simultaneous damage and kills grant 10 points',()=>{
  const {move,state,game}=fixture('arena');
  game.join(state,pine);
  game.join(state,reed);
  assert.equal(state.bots.length,0);
  game.personal(state,'!class iron',{player:pine});
  assert.equal(state.people[0].hp,17);
  state.people[1].hp=1;
  const result=move('!q','!q');
  assert.equal(state.winner,'Pine');
  assert.deepEqual(result.winners,[pine.key]);
  assert.equal(game.canMove(state,reed),false);
  assert.deepEqual(result.awards,[{key:'1',points:10}]);
});
test('arrows stop the opposing charge and break morale',()=>{
  const {move,state}=fixture('regiment');
  move('!charge','!firearrows');
  assert.deepEqual(state.morale,[5,8]);
  assert.deepEqual(state.hills,[0,0,0]);
});
test('horde combines distinct builds and failure is possible',()=>{
  const {move,state}=fixture('horde');
  const miss=()=>'!'+(1+(state.enemy+1)%3);
  move(miss(),'!'+(1+(state.enemy+2)%3));
  assert.equal(state.build.reduce((a,b)=>a+b),2);
  move(miss());
  assert.equal(move(miss()).end,'lost');
});

test('arena classes validate before joining and bots use the same health as players',()=>{
  const {game,state,move}=fixture('arena');
  assert.equal(game.validPersonal(state,'!class knight'),false);
  assert.equal(game.validPersonal(state,'!class iron'),true);
  assert.deepEqual(state.people,[]);
  game.join(state,pine);
  assert.deepEqual(state.bots.map(b=>b.hp),[14,17,17]);
  move('!q','!w');
  assert.equal(game.validPersonal(state,'!class storm'),false);
  assert.deepEqual(game.leave(state,reed.key).winners,[pine.key]);
});

test('regiment winners are the captains of the winning banner only',()=>{
  const {move,state}=fixture('regiment');
  state.hills=[3,1,0];
  assert.deepEqual(move('!shieldwall','!firearrows').winners,[pine.key]);
});

const seats=Array.from({length:50},(_,i)=>({key:String(i+1),label:'Guest '+(i+1)}));
function crowded(id){
  const {game,state,ctx}=fixture(id);
  for(const p of seats)game.join(state,p);
  const move=fn=>{
    const responses=seats.filter(p=>!game.canMove||game.canMove(state,p))
      .map((player,i)=>({player,cmd:fn(i)}));
    return game.act(state,responses[0].cmd,{...ctx,responses});
  };
  return {game,state,move,scene:()=>game.view(state,ctx).scene};
}
test('all six stages place fifty individual seats in both broadcast shapes',async()=>{
  const {scenes}=await import('../public/games/contests.js');
  const {battleLabels}=await import('../public/games/survival.js');
  const crew=seats.map(p=>({number:Number(p.key),name:p.label}));
  for(const id of Object.keys(games)){
    const {scene,game,state}=crowded(id);
    assert.equal(state.people.length,50);
    assert.ok((game.capacity??500)>=50);
    for(const viewport of [{w:1200,h:675,portrait:false},{w:900,h:1600,portrait:true}]){
      const s={...scene(),viewport,crew,focus:50};
      const markup=s.mode?battleLabels(s):scenes[id](s);
      const numbers=[...markup.matchAll(/data-player="(\d+)"/g)].map(a=>+a[1]);
      assert.equal(numbers.length,50,id);
      assert.equal(new Set(numbers).size,50,id);
      assert.doesNotMatch(markup,/NaN|undefined|Infinity/);
    }
  }
});

test('large raids require a quarter of submitted actions to block and use scaled armour',()=>{
  const {state,move}=crowded('raid');
  move(i=>i<12?'!guard':'!ult');
  assert.equal(state.last.needed,13);
  assert.equal(state.last.saved,false);
  move(i=>i<13?'!guard':'!ult');
  assert.equal(state.last.saved,true);
  assert.ok(state.hp>17);
});

test('large horde waves require a full third to counter',()=>{
  const {state,move}=crowded('horde');
  const act=n=>move(i=>'!'+(i<n?state.enemy+1:1+(state.enemy+1)%3));
  act(16);
  assert.equal(state.hit,4);
  act(17);
  assert.equal(state.hit,1);
});

test('fifty visitors cannot bankrupt a board or award unlimited rent',()=>{
  const {state,move}=crowded('estate');
  state.roll=1;
  move(()=>'!buy');
  assert.equal(state.people[0].coins,14);
  assert.equal(state.people.filter(p=>p.coins===8).length,4);
});

test('large heats show wards, avoid identical first clashes and settle under storm pressure',()=>{
  const {state,move,scene}=crowded('arena');
  assert.equal(scene().fighters.filter(p=>p.ward).length,10);
  move(()=>'!q');
  assert.equal(new Set(state.people.map(p=>p.hp)).size,2);
  let result;
  for(let i=0;i<15&&!result?.end;i++)result=move(()=> '!w');
  assert.ok(result.end);
});
