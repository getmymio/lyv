import test from 'node:test';
import assert from 'node:assert/strict';
import {streamopoly as game} from '../src/games/streamopoly.mjs';
import {createGameRoom} from '../src/games/room.mjs';

const trader=n=>({key:String(n),label:'Guest '+n,score:0});
function market(count=2,map=0,random=()=>.37) {
  const s=game.create({random});
  const view=()=>game.view(s).scene;
  const people=Array.from({length:count},(_,i)=>trader(i+1));
  const host=game.view(s).hostChoices[map].cmd;
  assert.ok(game.host(s,host).note);
  for(const p of people)game.join(s,p);
  const run=(...orders)=>game.act(s,null,{responses:orders.map((cmd,i)=>({cmd,player:people[i]}))});
  return {s,people,view,run,host};
}
function rehearsal(){
  let now=500;
  const room=createGameRoom({registry:{estate:game},clock:()=>now,random:()=>.53});
  room.control({action:'start',id:'estate'});
  const say=(name,text)=>room.receive({name,text,platform:'local',at:now});
  const wait=ms=>{now+=ms;room.tick();};
  const read=()=>room.snapshot(true);
  const panel=key=>room.profile(room.current().round,key);
  return {room,say,wait,read,panel};
}

test('one real order per market, private revisions, timed simultaneous close',()=>{
  const {say,wait,read,panel}=rehearsal();
  assert.ok(say('Ash','!portfolio'));
  assert.equal(read().players,0);
  say('Ash','!build 4');
  assert.equal(read().players,0);
  say('Ash','!bid 2 3');
  say('Birch','!work 3');
  const initial=read().scene;
  say('Ash','!buy 1');
  say('Ash','!bid 5 99');
  say('Ash','!portfolio');
  assert.equal(read().votes,2);
  assert.equal(read().remaining,14000);
  assert.equal(read().leading,null);
  assert.deepEqual(read().counts,[]);
  assert.deepEqual(read().scene,initial);
  assert.equal(panel('1').personal.find(x=>x.label==='Locked in').value,'!buy 1');
  assert.ok(panel('2').personal.every(x=>x.value!=='!buy 1'));
  wait(14000);
  const [ash,birch]=read().scene.seats;
  assert.equal(ash.levels[0],1);
  assert.equal(ash.last,'buy');
  assert.equal(birch.last,'work');
  assert.equal(panel('1').score,ash.worth);
  assert.equal(panel('2').score,birch.worth);
  assert.match(read().help,/^$/);
  assert.equal(read().turn,1);
  assert.ok(panel('1').personal.some(x=>x.label==='Net worth'));
  assert.ok(!panel('1').choices.some(c=>c.cmd==='!buy 1'));
  say('Ash','!portfolio');
  assert.match(read().help,/1 Harbor L1/);
  say('Ash','!work 6');
  say('Birch','!bid 3 7');
  assert.equal(read().remaining,4000);
  wait(4000);
  assert.equal(read().turn,2);
  for(const u of read().scene.seats)assert.equal(panel(String(u.number)).score,u.worth);
});

test('host map changes are explicit and lock as soon as the first player places an order',()=>{
  const {room,say,read}=rehearsal();
  const opts=room.snapshot().hostChoices;
  assert.deepEqual(opts.map(o=>o.label),['Ferry Lines','Festival Bay','Gold Coast']);
  for(const [i,o] of opts.entries()){
    room.control({action:'host',cmd:o.cmd,turn:0});
    const b=read().scene,d=b.districts[b.hot];
    assert.equal(d.premium,[10,10,12][i]);
    assert.equal(d.rent,[4,6,4][i]);
    assert.equal(b.routeBonus,[2,1,1][i]);
    for(const [j,item] of b.districts.entries()){
      assert.equal(b.districts[item.pair].pair,j);
      assert.notEqual(item.pair,j);
    }
  }
  assert.ok(!read().hostChoices);
  say('Ash','!bid 2 5');
  assert.throws(()=>room.control({action:'host',cmd:opts[0].cmd,turn:0}));
  room.control({action:'resolve'});
  assert.deepEqual(room.snapshot().hostChoices,[]);
});

test('a late entrant receives less than a working player and all active owners earn even when silent',()=>{
  const {say,read,room,panel}=rehearsal();
  say('Ash','!buy 2');
  say('Birch','!work 1');
  room.control({action:'resolve'});
  say('Cedar','!join');
  const [ash,birch,cedar]=read().scene.seats;
  assert.equal(cedar.cash,17);
  assert.ok(cedar.cash<birch.cash);
  const rent=read().scene.districts[1].rent;
  say('Birch','!work 5');
  room.control({action:'resolve'});
  const [idle]=read().scene.seats;
  assert.equal(idle.last,'');
  assert.equal(idle.worth,ash.worth+rent);
  assert.equal(panel('1').score,idle.worth);
  assert.equal(panel('3').score,cedar.cash);
});

test('direct practice input uses the same command normalization as chat',()=>{
  const {s,people}=market();
  assert.equal(game.parse(s,'  !BID    3   7  ',{player:people[0]}),'!bid 3 7');
  assert.equal(game.parse(s,'!Bid 3 7 please',{player:people[0]}),null);
});

test('final market freezes the displayed rates even when a district is staffed on the last order',()=>{
  const {run,view}=market();
  for(let i=0;i<15;i++)run('!work 1','!work 1');
  const final=view();
  const result=run('!work 2','!work 2');
  assert.deepEqual(view().districts,final.districts);
  assert.equal(result.end,'draw');
  assert.deepEqual(result.winners,['1','2']);
});

test('solo rivalry survives reconnects and goes off the board once a real challenger enters',()=>{
  const {run,s,view,people}=market(1);
  run('!buy 1');
  const cpu=view().seats.find(u=>u.number===0);
  assert.ok(cpu.last);
  const returning=game.checkout(s,people[0]);
  game.leave(s,'1');
  game.join(s,trader(2),{returning});
  assert.deepEqual(view().seats.find(u=>u.number===0),cpu);
  game.join(s,trader(3));
  assert.deepEqual(view().seats.map(u=>u.number),[2,3]);
});

test('unanswered market reports and auction feedback point back to numbered districts',()=>{
  const {run,view,s,people}=market();
  run('!bid 2 3','!bid 2 7');
  const report=game.query(s,people[0],'!portfolio');
  assert.match(report,/Outbid.*Gardens/i);
  assert.match(report,/\+2c/);
  assert.match(view().seats[1].report,/Won.*Gardens/);
  assert.ok(game.view(s).help.length<=440);
});

test('auctions scale with population, pay only on success and rotate tied winners independently of arrival order',()=>{
  const auction=reverse=>{
    const {s,people,view}=market(50);
    const hot=view().hot, district=view().districts[hot];
    assert.equal(district.lots,5);
    const batches=[];
    for(let i=0;i<2;i++){
      const responses=people.map((player,j)=>({player,cmd:'!bid '+(hot+1)+' '+(j===49?7:5)}))
        .filter(({player})=>!view().seats.find(u=>u.number===Number(player.key)).levels[hot]);
      const result=game.act(s,null,{responses:reverse?responses.reverse():responses});
      assert.equal(result.error,undefined);
      const winners=view().seats.filter(u=>u.last==='bid'&&u.levels[hot]);
      assert.equal(winners.length,5);
      batches.push(winners.map(u=>u.number));
      if(!i){
        assert.equal(winners.find(u=>u.number===50).cash,13-7+district.rent);
        assert.equal(winners.find(u=>u.number!==50).cash,13-5+district.rent);
        const missed=view().seats.filter(u=>!u.levels[hot]);
        assert.ok(missed.every(u=>u.cash===15 && /outbid/i.test(u.report)));
      }
    }
    assert.equal(new Set(batches.flat()).size,10);
    return batches;
  };
  assert.deepEqual(auction(true),auction(false));
});

test('a missed auction earns priority on a later equal bid and retail is independent of lots',()=>{
  const {run,view}=market(3);
  run('!bid 1 3','!bid 1 3','!buy 1');
  const first=view().seats;
  assert.equal(first.filter(u=>u.levels[0]).length,2);
  assert.equal(first[2].levels[0],1);
  const loser=first.findIndex(u=>!u.levels[0]);
  run('!bid 2 5','!bid 2 5','!work 1');
  assert.equal(view().seats[loser].levels[1],1);
});

test('upgrades, paired ferry routes, wages, rent and cashing out have explicit values',()=>{
  const {view,run,s,people}=market();
  const a=view().hot,b=view().districts[a].pair;
  const start=view().districts[a];
  run('!buy '+(a+1),'!work '+(a+1));
  const [landlord,worker]=view().seats;
  assert.equal(worker.cash,13+start.work);
  assert.equal(landlord.worth,13+start.rent);
  assert.equal(view().districts[a].rent,2); // Yesterday's workers attracted visitors.
  const buyRent=view().districts[a].rent+view().districts[b].rent+view().routeBonus;
  run('!bid '+(b+1)+' 3');
  assert.equal(view().seats[0].delta,7+buyRent);
  for(const level of [2,3]){
    const {districts,routeBonus}=view();
    run('!build '+(a+1));
    assert.equal(view().seats[0].levels[a],level);
    assert.equal(view().seats[0].delta,level*districts[a].rent+districts[b].rent+routeBonus);
  }
  assert.equal(game.parse(s,'!build '+(a+1),{player:people[0]}),null);
  assert.equal(game.parse(s,'!buy '+(b+1),{player:people[0]}),null);
  const {districts,seats}=view();
  run('!sell '+(a+1));
  assert.equal(view().seats[0].cash,seats[0].cash+24+3*districts[a].premium+districts[b].rent);
  assert.equal(view().seats[0].levels[a],0);
});

test('bad orders cannot spend twice, overdraft, exceed four deeds or skip markets',()=>{
  const {view,run,s,people}=market();
  const player=people[0];
  const bad=cmd=>{
    assert.equal(game.parse(s,cmd,{player}),null,cmd);
    const before=view();
    assert.ok(run(cmd).error);
    assert.deepEqual(view(),before);
  };
  for(const cmd of ['!buy -1','!buy 7','!work 0','!bid 6','!bid 2 8','!build 1','!sell 1','!buy 1 3'])bad(cmd);
  assert.ok(game.act(s,null,{responses:[{player,cmd:'!buy 2'},{player,cmd:'!work 4'}]}).error);
  assert.equal(view().round,1);
  run('!buy 3');
  bad('!buy 4');
  for(const n of [1,2,4])run('!bid '+n+' 3');
  assert.equal(view().seats[0].levels.filter(Boolean).length,4);
  bad('!bid 5 3');
  bad('!buy 6');
  run('!sell 4');
  assert.equal(game.parse(s,'!buy 6',{player}),'!buy 6');
});

test('rejoining restores the original home, money and progress without minting new cash',()=>{
  const {say,read,wait}=rehearsal();
  say('Ash','!buy 1');
  say('Birch','!work 1');
  wait(14000);
  const ash=read().scene.seats.find(u=>u.number===1);
  const score=read().crew.find(p=>p.number===1).score;
  say('Ash','!leave');
  say('Cedar','!join');
  say('Ash','!sell 1');
  const returned=read().scene.seats.find(u=>u.number===4);
  for(const k of ['cash','home','worth','levels','pos'])assert.deepEqual(returned[k],ash[k]);
  assert.equal(read().crew.find(p=>p.number===4).score,score);
  assert.equal(read().votes,1);
});

test('at capacity a replacement gets the vacant home and a returning owner keeps all deeds',()=>{
  const {s,view,run,people}=market(120);
  run('!buy 1');
  const saved=game.checkout(s,people[0]),home=view().seats[0].home;
  game.leave(s,'1');
  game.join(s,trader(121));
  assert.equal(view().seats.find(u=>u.number===121).home,home);
  game.leave(s,'2');
  game.join(s,trader(122),{returning:saved});
  assert.equal(view().seats.find(u=>u.number===122).levels[0],1);
  for(let i=0;i<6;i++)assert.equal(view().seats.filter(u=>u.home===i).length,20);
});

test('three distinct map economies, six-market forecasts and a complete solo or crowd match',()=>{
  const variants=new Set();
  for(const count of [1,4,20,50,80,120])for(const map of [0,1,2]){
    const {s,view,run,people,host}=market(count,map);
    const initial=view();
    const hot=initial.districts[initial.hot];
    variants.add([hot.rent,hot.premium,initial.routeBonus].join('/'));
    const visited=[];
    for(let turn=1;turn<=16;turn++){
      const scene=view();
      assert.equal(scene.round,turn);
      assert.equal(scene.map,map);
      assert.equal(scene.seats.length,Math.max(2,count));
      assert.equal(scene.seats.some(u=>u.number===0),count===1);
      visited.push(scene.hot);
      const orders=people.map(player=>{
        const {cmd}=game.next(s,player);
        assert.equal(game.parse(s,cmd,{player}),cmd);
        assert.ok(game.playerChoices(s,player).some(c=>c.cmd===cmd));
        return cmd;
      });
      const result=run(...orders);
      assert.equal(result.awards.length,count);
      assert.ok(game.host(s,host).error);
      const {seats,winners}=view();
      for(const u of seats){
        assert.ok(u.cash>=0&&u.levels.every(l=>l>=0&&l<=3)&&u.tier>=1&&u.tier<=4);
        assert.equal(u.worth,u.cash+u.levels.reduce((total,l)=>total+(l?10+7*(l-1):0),0));
      }
      if(turn<16){
        assert.equal(view().hot,scene.nextHot);
        assert.equal(result.end,undefined);
      }else{
        assert.equal(scene.nextHot,-1);
        assert.ok(view().done);
        assert.ok(['draw','won','lost'].includes(result.end));
        const best=Math.max(...seats.map(u=>u.worth));
        assert.deepEqual(winners.toSorted(),seats.filter(u=>u.worth===best).map(u=>u.number).sort());
        assert.equal(game.next(s,people[0]),null);
        assert.ok(run('!work 1').error);
      }
    }
    for(const start of [0,6])assert.equal(new Set(visited.slice(start,start+6)).size,6);
  }
  assert.equal(variants.size,3);
});
test('district quote leaves the current order in place and reveals no other bids',()=>{
  const {say,read,panel}=rehearsal();
  say('Irma','!bid 6 7');
  say('Rowan','!bid 4 5');
  assert.equal(say('Rowan','!market 6'),true);
  assert.match(read().help,/6 Heights.*rent.*work.*lot.*Central|6 Heights.*rent.*work.*lot.*Studio/i);
  assert.equal(read().votes,2);
  assert.doesNotMatch(read().help,/Irma|!bid/);
  assert.ok(panel('2').choices.some(c=>c.cmd==='!market 6'));
  assert.equal(panel('2').personal.find(r=>r.label==='Locked in').value,'!bid 4 5');
});

test('a shared 24-space track hosts 120 distinct traders, four adjacent spaces per district',()=>{
  const {s,people,view}=market(120);
  const b=view();
  assert.equal(b.track.length,24);
  for(const [i,tile] of b.track.entries()){
    assert.equal(tile.district,Math.floor(i/4));
    assert.equal(tile.kind,i===0?'start':['coin','deed','boost','festival'][i%4]);
    assert.equal(tile.jackpot,i===b.hot*4+3);
    assert.ok(tile.label.length<=8);
    assert.equal(b.seats.filter(p=>p.pos===i).length,5);
  }
  for(const player of people){
    const choices=game.playerChoices(s,player).filter(c=>c.cmd.startsWith('!roll'));
    assert.deepEqual(choices.map(c=>c.cmd),['!roll','!roll 1','!roll 2','!roll 3']);
    const {pos}=b.seats.find(u=>u.number===Number(player.key));
    for(const [n,c] of choices.entries()){
      assert.equal(c.destination,n?(pos+n)%24:-1);
      assert.ok(c.label&&c.detail);
      assert.equal(game.parse(s,c.cmd,{player}),c.cmd);
    }
  }
});

test('rolls resolve only at close and can replace a trade in the same market',()=>{
  const {say,wait,read,panel}=rehearsal();
  say('Ash','!buy 1');
  say('Birch','!work 1');
  const initial=read().scene;
  say('Ash','!roll');
  say('Ash','!roll 4');
  say('Ash','!portfolio');
  assert.equal(read().votes,2);
  assert.equal(panel('1').personal.find(x=>x.label==='Locked in').value,'!roll');
  assert.match(read().help,/1\/24/);
  assert.deepEqual(read().scene,initial);
  wait(14000);
  const [roller,trader]=read().scene.seats;
  assert.deepEqual([roller.from,roller.pos,roller.steps,roller.roll],[0,4,4,4]);
  assert.equal(roller.lucky,true);
  assert.equal(roller.last,'roll');
  assert.equal(roller.target,1);
  assert.equal(roller.levels[0],0);
  assert.equal(trader.pos,trader.from+1);
  assert.equal(trader.roll,0);
  assert.equal(trader.cash,13+initial.districts[0].work);
  assert.ok(panel('1').personal.some(x=>x.label==='Position'&&x.value.includes('5/24')));
  assert.ok(panel('1').shared.some(x=>x.label==='Board'));
});

test('full die rolls pay free deeds and upgrades, steering charges a disclosed discount',()=>{
  const {view,run,s,people}=market(2,0,()=>0);
  const [a,b]=view().districts;
  const planned=game.playerChoices(s,people[1]).find(c=>c.cmd==='!roll 1');
  assert.match(planned.detail,/Gardens.*6c/);
  run('!roll','!roll 1');
  const [free,paid]=view().seats;
  assert.equal(free.levels[0],1);
  assert.equal(free.cash,13+a.rent);
  assert.equal(paid.levels[1],1);
  assert.equal(paid.cash,13-6+b.rent);
  const before=view().districts;
  run('!roll','!roll 1');
  const [upgraded,discount]=view().seats;
  assert.equal(upgraded.levels[0],2);
  assert.equal(upgraded.cash,free.cash+2*before[0].rent);
  assert.equal(discount.levels[1],2);
  assert.equal(discount.cash,paid.cash-4+2*before[1].rent);
  assert.equal(discount.lucky,false);
  assert.equal(upgraded.roll,1);
  assert.equal(discount.roll,1);
});

test('a jackpot follows the spotlight, and only a roll earns a crossing bonus',()=>{
  const {view,run}=market(6,0,()=>0);
  assert.equal(view().track[3].jackpot,true);
  run('!roll 3','!roll 3','!work 2','!work 1','!work 1','!roll 3');
  const {seats}=view();
  assert.ok(seats[0].delta>seats[1].delta);
  assert.match(seats[0].report,/Jackpot/);
  assert.equal(seats[5].pos,23);
  run('!work 1','!work 1','!work 1','!work 1','!work 1','!roll 1');
  const lap=view().seats[5];
  assert.equal(lap.lap,true);
  assert.equal(lap.pos,0);
  assert.match(lap.report,/Start.*lap/i);
  assert.ok(lap.delta>seats[1].delta);
});

test('a full portfolio pays the listed cash fallback and a trade crossing Start earns no bonus',()=>{
  const {view,run,s,people}=market(6,0,()=>0);
  for(const n of [1,3,4,5])run('!bid '+n+' 3','!work 1','!work 1','!work 1','!work 1','!work 2');
  const board=view();
  assert.equal(board.seats[5].pos,0);
  assert.equal(board.seats[5].lap,false);
  assert.equal(board.seats[5].delta,5);
  assert.equal(board.seats[0].pos,4);
  assert.match(game.query(s,people[0],'!portfolio'),/1 step.*Gardens.*\+2c/);
  run('!roll 1');
  const u=view().seats[0];
  assert.deepEqual(u.levels,board.seats[0].levels);
  assert.match(u.report,/\+2c/);
});

test('a crowded opening offers both track rewards and market investments',()=>{
  let seed=4387;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const {s,people}=market(20,0,random);
  const actions=people.map(p=>game.next(s,p).cmd);
  assert.ok(actions.some(c=>c.startsWith('!roll')));
  assert.ok(actions.some(c=>c.startsWith('!bid')));
});

test('each die is drawn once at close in seat order, never from previews or responses order',()=>{
  const rolls=reverse=>{
    let calls=0;
    const {s,people,view}=market(3,0,()=>((calls++)%6)/6);
    const before=calls;
    game.next(s,people[0]);
    game.stats(s,people[0]);
    game.query(s,people[0],'!portfolio');
    for(const cmd of ['!roll 0','!roll 4','!roll -1','!roll 1 2','!roll 1.5']){
      assert.equal(game.parse(s,cmd,{player:people[0]}),null);
    }
    assert.equal(calls,before);
    const orders=people.map(player=>({player,cmd:'!roll'}));
    game.act(s,null,{responses:reverse?orders.reverse():orders});
    assert.equal(calls,before+3);
    return view().seats.map(u=>u.roll);
  };
  assert.equal(new Set(rolls(true)).size,3);
  assert.deepEqual(rolls(true),rolls(false));
});
test('host can fill the circuit with 120 simulated traders and settle everyone',()=>{
  const {room,read}=rehearsal();
  room.control({action:'crowd',turn:0,size:120});
  assert.equal(read().players,120);
  for(const action of ['interact','crowd','resolve'])room.control({action,turn:0});
  const v=read();
  assert.equal(v.turn,1);
  assert.equal(v.scene.seats.filter(u=>u.steps>0).length,120);
});
test('simulated bot replies respect the shared budget and never repeat a pending bid',async()=>{
  let now=45000;
  const posted=[];
  const room=createGameRoom({live:true,clock:()=>now,random:()=>.4,post:text=>posted.push(text)});
  room.control({action:'start',id:'estate',anonymous:true,bot:true,pace:'manual'});
  const say=text=>room.receive({name:'LocalActor',authorId:'private-id',provider:'twitch',text,at:now});
  say('!bid 6 5');say('!market 1');say('!portfolio');
  await Promise.resolve();
  assert.equal(posted.length,1);
  assert.match(posted[0],/Harbor.*Rent/);
  now+=20010;
  say('!portfolio');
  await Promise.resolve();
  assert.equal(posted.length,2);
  assert.match(posted[1],/13c cash.*1 step/);
  assert.doesNotMatch(posted.join(' '),/!bid|private-id|LocalActor/);
  assert.equal(room.snapshot(true).votes,1);
});
