import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceResults,createResults,honor} from '../src/games/league-results.mjs';
import {createGameRoom} from '../src/games/room.mjs';

function sample(){
  const heroes=[[1,0,4,1,2,1360],[2,1,3,0,0,840],[3,0,0,2,3,780],[4,1,0,4,2,560]]
    .map(([n,team,kills,deaths,assists,damage])=>({n,team,kills,deaths,assists,damage,level:4,role:0}));
  return createResults({heroes,kills:[4,3],teamDamage:[2190,1400],teamDeaths:[3,4],teamAssists:[5,2]},
    ['Kite','Fawn','Pear','Wave'].map((label,i)=>({number:i+1,label})));
}
test('Team KDA uses team totals including damage by players who left',()=>{
  const r=sample();
  assert.deepEqual(r.teams[0],{team:0,kills:4,deaths:3,assists:5,damage:2190,honors:0,kda:3});
  assert.equal(r.rows.find(h=>h.n===2).kda,3);
  assert.equal(r.mvp,1);
  const votes=new Map(),cast=(n,text)=>honor(r,votes,n,text).ok;
  assert.equal(cast(2,'!honor Fawn'),false);
  assert.equal(cast(1,'!honor @FAWN'),true);
  assert.equal(cast(1,'!honor #2'),false);
  assert.equal(cast(3,'!honor Fawn'),true);
  assert.equal(r.rows[0].score,7);
  assert.equal(r.mvp,2);
  assert.equal(cast(1,'!honor #3'),true);
  assert.equal(r.mvp,1);
  assert.deepEqual(r.teams.map(t=>t.honors),[1,1]);
  advanceResults(r,44999);
  assert.equal(r.left,1);
  advanceResults(r,45000);
  assert.equal(cast(3,'!honor Wave'),false);
  assert.equal(r.left,0);
});
test('Solo games exclude CPU from MVP and from honors, large rooms rotate all pages even after lock',()=>{
  const cpu={n:-1,team:1,bot:true,kills:80};
  const heroes=Array.from({length:80},(_,i)=>({n:i+1,team:i%2}));
  const r=createResults({heroes:[cpu,heroes[0]]},[]);
  assert.equal(r.mvp,1);
  assert.equal(r.left,0);
  assert.equal(honor(r,new Map(),1,'!honor #-1').ok,false);
  const crowd=createResults({heroes},[]);
  assert.equal(crowd.pages,4);
  const pages=new Set();
  for(let i=45;i<=80;i++){advanceResults(crowd,i*1000); pages.add(crowd.page);}
  assert.equal(pages.size,4);
  assert.equal(crowd.left,0);
});
function setup(anonymous=false){
  let now=4000;
  const posts=[];
  const room=createGameRoom({clock:()=>now,live:true,post:t=>posts.push(t)});
  room.control({id:'rift',action:'start',bot:true,anonymous});
  const say=(i,text,extras={})=>room.receive({name:['Ash','Rio','Sol','Guest'][i],authorId:'uid-'+i,
    provider:'twitch',channelId:'c',text,at:now,...extras});
  for(let i=0;i<3;i++)say(i,'!join');
  return {room,posts,say,wait:ms=>{now+=ms;room.tick();},board:()=>room.snapshot(true).scene.results};
}
test('Only participants can honor after the match. No replays, leaked votes, extra plays or new seats',async()=>{
  const {room,say,wait,board,posts}=setup();
  assert.equal(say(0,'!honor Rio'),false);
  wait(301000);
  const first=room.snapshot();
  assert.equal(first.phase,'ended');
  assert.equal(say(0,'!push'),false);
  assert.equal(say(0,'!join'),false);
  say(3,'!honor Rio');
  say(0,'!honor Rio',{replayed:true});
  say(0,'!honor Rio',{at:4010});
  say(0,'!honor Rio',{authorId:''});
  say(0,'!honor Rio',{channelId:'elsewhere'});
  say(0,'!honor Ash');
  assert.equal(board().teams.reduce((v,t)=>v+t.honors,0),0);
  assert.equal(say(0,'!honor @rIo',{id:'a'}),true);
  say(0,'!honor #3',{id:'a'});
  assert.equal(board().rows.find(h=>h.n===2).honors,1);
  assert.equal(first.scene.results.rows.find(h=>h.n===2).honors,0);
  assert.ok(room.profile(first.round,'2').personal.some(x=>x.label==='Honors'&&+x.value===1));
  assert.ok(room.profile(first.round,'1').personal.some(x=>x.label==='You honored'&&x.value==='Rio'));
  assert.equal(room.profile(first.round,'2').personal.some(x=>x.label==='You honored'),false);
  assert.doesNotMatch(JSON.stringify(room.snapshot(true)),/uid-|honorVotes|Guest|You honored/);
  await Promise.resolve();
  assert.match(posts.at(-1),/!honor/);
  wait(45000);
  assert.equal(say(0,'!honor #3'),false);
  assert.equal(board().left,0);
  await Promise.resolve();
  assert.match(posts.at(-1),/MVP/);
  const last=room.snapshot();
  for(const key of ['score','turn','plays','players','end','note'])assert.equal(last[key],first[key]);
  assert.deepEqual(last.scene.heroes,first.scene.heroes);
  room.control({action:'clear'});
  room.control({action:'start',id:'rift'});
  assert.equal(room.snapshot().scene.results,undefined);
});
test('Host close supports anonymous seats, with no way to guess hidden names',()=>{
  const {room,say,board}=setup(true);
  room.control({action:'finish'});
  say(0,'!honor Rio');
  assert.equal(board().rows.find(r=>r.n===2).honors,0);
  say(0,'!honor #2');
  assert.equal(board().rows.find(r=>r.n===2).honors,1);
  assert.doesNotMatch(JSON.stringify(board()),/Rio|Ash|Sol/);
});
