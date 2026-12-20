import assert from 'node:assert/strict';
import test from 'node:test';
import {games} from '../src/games/neighbours.mjs';

function run(id,fraction=.5,legacy={}){
  const game=games[id],ctx={legacy,random:()=>fraction};
  const s=game.create(ctx);
  const view=()=>game.view(s,ctx);
  const say=(cmd,label='Rose')=>{
    assert.ok(game.parse(s,cmd),cmd);
    const result=game.act(s,cmd,{...ctx,player:{label,key:label}});
    assert.equal(result.error,undefined);
    return result;
  };
  return {s,say,view};
}
test('field guide discoveries persist, and undo cannot farm XP',()=>{
  let legacy={};
  for(let i=0;i<8;i++){
    const {say,view}=run('habitat',.45,legacy);
    say('!log');say('!undo');assert.equal(say('!log').points,0);say('!undo');
    for(let j=0;j<3;j++){
      say('!tracks');
      const {scene,choices}=view();
      say(choices.find(c=>c.label===scene.reveal).cmd);
    }
    const result=say('!dusk');
    assert.equal(result.end,'won');
    legacy=result.legacy;
    assert.equal(view().scene.album.length,i+1);
  }
});
test('a return exposes a letter and the correct delivery carries an invitation forward',()=>{
  const {s,say}=run('post');
  say('!deliver rug '+(s.homes.indexOf(2)+1));
  assert.equal(s.miss,1);
  let result;
  for(const [id,gift] of ['rug','lamp','bell'].entries()){
    result=say('!deliver '+gift+' '+(s.homes.indexOf(id)+1));
  }
  assert.equal(result.end,'won');
  assert.equal(run('post',.25,result.legacy).view().scene.invitation,'Tea party');
});
test('the barn secures three carts and barring early loses the town',()=>{
  for(const f of [0,.9]){
    const {say}=run('cart',f);
    for(let i=0;i<3;i++){
      say('!build barn');say('!open west');say('!open east');say('!open east');
      assert.equal(say('!bar').end,i===2?'won':undefined);
    }
  }
  const {say}=run('cart');
  say('!build tower');assert.equal(say('!bar').end,'lost');
});
test('rescuing scouts strategically beats the fog on either route',()=>{
  for(const f of [0,.9]){
    const {s,say}=run('lift',f);
    let result;
    for(let i=0;i<4;i++){
      result=say(s.beacon?'!light both':s.route[i]===1&&i<3?'!light ladder':'!light lift');
    }
    assert.equal(result.end,'won');
    assert.ok(s.safe>=7);
  }
  const {say}=run('lift');
  for(let i=0;i<3;i++)say('!light lift');
  assert.equal(say('!light lift').end,'lost');
});
test('trained partners work in sequence and retain their skills',()=>{
  const {say,s}=run('orchard');
  say('!teach pip sort');say('!teach moss pack','Ash');
  say('!pick');say('!pick');
  const result=say('!pick');
  assert.equal(result.end,'won');
  assert.equal(s.crew.get('Ash').role,'Mentor');
  assert.deepEqual(run('orchard',0,result.legacy).s.skills,['sort','pack']);
});
test('fair prices and correct gear bring back four relics, overcharging costs a trip',()=>{
  const {say,s,view}=run('merchant',0);
  let result;
  for(let i=0;i<4;i++){
    say('!craft '+({Venom:'health',Darkness:'torch',Arrows:'shield'})[view().scene.hazard]);
    result=say('!sell');
  }
  assert.equal(result.end,'won');
  assert.equal(s.relics,4);
  const greedy=run('merchant',0);
  greedy.say('!craft health');greedy.say('!tax 40');greedy.say('!sell');
  assert.equal(greedy.s.stock[0],1);
  assert.equal(greedy.s.relics,0);
});

test('workshop contributions change each shared board, and repeats are refused',()=>{
  const h=run('habitat',0);
  h.say('!nest');
  assert.ok(games.habitat.act(h.s,'!lure',{player:{key:'Rose'}}).error);
  h.say('!lure','Robin');
  assert.equal(h.view().scene.reveal,'Hollow log');
  h.say('!den');h.say('!fern');h.say('!stream');
  assert.equal(h.say('!dusk').end,'won');

  const letter=run('post');
  letter.say('!stamp');letter.say('!sort','Robin');
  assert.equal(letter.view().scene.address,letter.s.homes.indexOf(0)+1);
  letter.say('!deliver rug '+(letter.s.homes.indexOf(1)+1));
  assert.equal(letter.s.miss,0);

  const cart=run('cart');
  cart.say('!brace');cart.say('!thresh','Robin');
  cart.say('!build tower');
  for(const gate of ['east','east','west','west'])cart.say('!open '+gate);
  assert.equal(cart.s.grain,9);
  assert.equal(cart.view().scene.loss,0);

  const lift=run('lift');
  lift.say('!oil');lift.say('!crank','Robin');
  lift.say('!light both');
  assert.equal(lift.s.safe,lift.s.route[0]+2);

  const crop=run('orchard');
  crop.say('!water');crop.say('!graft','Robin');
  assert.deepEqual(crop.s.bins,[2,1,0,0]);
  assert.equal(crop.s.clock,0);
  for(const move of ['sort','pack','pick','sort','pack','pick','sort'])crop.say('!'+move);
  assert.equal(crop.say('!pack').end,'won');

  const shop=run('merchant',0);
  shop.say('!mine');shop.say('!polish','Robin');
  shop.say('!craft health');shop.say('!tax 40');shop.say('!sell');
  assert.equal(shop.s.gold,9);
  assert.equal(shop.s.relics,1);
  assert.equal(shop.view().scene.budget,5);
});

test('three unprotected returns lose the post route',()=>{
  const {say,s}=run('post');
  const address=n=>s.homes.indexOf(n)+1;
  say('!deliver rug '+address(1));say('!deliver rug '+address(2));
  say('!deliver rug '+address(0));
  assert.equal(say('!deliver lamp '+address(2)).end,'lost');
});

test('fifty distinct workshop objects and private jobs in both broadcast sizes',async()=>{
  const {scenes}=await import('../public/games/neighbours.js');
  for(const [id,game] of Object.entries(games)){
    const ctx={legacy:{},random:()=>.4,players:50};
    const s=game.create(ctx);
    const crew=Array.from({length:50},(_,i)=>({number:i+1,key:String(i+1),name:'Tester'+i}));
    for(const [i,player] of crew.entries()){
      const cmd=game.interactions[i%2];
      assert.equal(game.parse(s,cmd),cmd);
      assert.equal(game.act(s,cmd,{...ctx,player}).points,1);
      assert.equal(game.playerChoices(s,player,game.view(s,ctx)).some(a=>game.interactions.includes(a.cmd)),false);
      assert.match(game.extraStats(s,player)[0].value,/done/);
    }
    assert.deepEqual(s.work.counts,[25,25]);
    for(const viewport of [{w:1200,h:675,portrait:false},{w:900,h:1600,portrait:true}]){
      const svg=scenes[id]({...game.view(s,ctx).scene,viewport,crew});
      assert.equal(new Set([...svg.matchAll(/data-station="(\d+)"/g)].map(m=>m[1])).size,50,id);
      assert.equal((svg.match(/data-job="1"/g)||[]).length,25);
      assert.equal((svg.match(/data-job="2"/g)||[]).length,25);
      assert.doesNotMatch(svg,/undefined|NaN|Infinity/);
    }
  }
});
