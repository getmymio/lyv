import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';

function run(seed=.33,extra={}){
 let now=100;
 const room=createGameRoom({clock:()=>now,random:()=>seed,live:true,...extra});
 const control=action=>room.control({action,id:'climber',bot:!!extra.post});
 control('start');
 const say=(id,text)=>room.receive({at:now,text,name:'Viewer'+id,provider:'twitch',authorId:String(id)});
 const pass=ms=>{now+=ms;room.tick()};
 const view=()=>room.snapshot(true);
 const scene=()=>view().scene;
 const unit=n=>scene().units.find(p=>p.n===n);
 const profile=n=>room.profile(room.current().round,String(n));
 return {room,say,pass,view,scene,unit,control,profile};
}

test('join and gear wait for a climber. A silent mountain still eliminates idle players after launch',()=>{
 const g=run();
 g.say(1,'!join');g.say(2,'!spikes');g.pass(60000);
 assert.equal(g.scene().storm?.riseIn,null);
 g.say(2,'!hop');g.pass(13999);assert.equal(g.scene().cut,0);
 g.pass(1);assert.equal(g.scene().cut,1);assert.equal(g.unit(1),undefined);
 assert.match(g.profile(1).personal.find(p=>p.label==='Last action').value,/red line/i);
 g.pass(240000);assert.equal(g.view().end,'lost');assert.equal(g.view().stats.at(-1),'Out 2');
 g.control('clear');g.control('start');assert.equal(g.view().players,0);assert.equal(g.scene().cut,0);
});

test('!climb takes one step now and two on the clock, a new move cancels the route without banking chat inputs',()=>{
 const g=run();
 g.say(1,'!spikes');g.pass(800);
 g.say(1,'!climb right');assert.equal(g.unit(1).steps,2);assert.equal(g.unit(1).side,1);
 g.say(1,'!turn');g.pass(3999);assert.equal(g.unit(1).steps,2);
 g.control('pause');g.pass(25000);g.control('resume');
 g.pass(1);assert.equal(g.unit(1).steps,1);
 const level=g.unit(1).level;
 g.say(1,'!brace');g.pass(4000);assert.equal(g.unit(1).level,level);assert.equal(g.unit(1).steps,0);
 g.say(1,'!climb');g.pass(8000);assert.equal(g.unit(1).steps,0);
 assert.equal(g.profile(1).score,g.view().score);assert.equal(g.view().turn,4);
});

test('early spam cannot raise the red line before a delayed viewer can move',()=>{
 const g=run();
 g.say(1,'!spikes');g.say(2,'!join');g.pass(800);
 for(let i=0;i<12;i++){g.say(1,'!hop');g.pass(800)}
 assert.equal(g.scene().high,7);assert.equal(g.scene().cut,0);
 assert.ok(g.unit(1)&&g.unit(2));
 const before=g.view().score;
 g.say(1,'!dash');assert.equal(g.view().score,before);
 g.pass(4400);assert.equal(g.scene().cut,1);assert.equal(g.unit(2),undefined);
 g.say(2,'!leave');g.say(2,'!join');assert.equal(g.unit(3),undefined);
 assert.equal(g.view().stats.at(-1),'Out 1');
});

test('a five-second delayed dodge or anchor saves a climber from the advertised avalanche',()=>{
 const g=run();
 for(let n=1;n<=4;n++)g.say(n,'!spikes');
 g.pass(800);
 for(let step=0;step<7;step++){
   for(let n=1;n<=4;n++)g.say(n,'!hop');
   g.pass(800);
 }
 const side=g.scene().storm?.side;assert.ok([0,1].includes(side));
 const direction=side?'right':'left';
 for(let n=1;n<=4;n++)g.say(n,'!hop '+direction);
 g.pass(1000);g.say(3,'!rope');
 g.pass(9400); // 16s, six seconds before the slide
 assert.equal(g.scene().storm.avalancheIn,6);
 g.pass(5000);g.say(1,'!brace');g.say(4,'!turn');
 const levels=g.scene().units.map(m=>m.level);g.pass(1000);
 assert.deepEqual(g.scene().units.map(m=>m.level),[levels[0],levels[1]-2,levels[2]-1,levels[3]]);
 assert.equal(g.unit(1).anchored,false);
 assert.equal(g.scene().storm.avalancheIn,18);
 assert.notEqual(g.scene().storm.side,side);
 assert.ok(g.scene().replay.events.some(e=>e.result==='avalanche'));
});

test('!route provides ridge advice without enrolling, spending a move or posting on disabled bots',()=>{
 const g=run();
 assert.ok(g.room.claims({text:'!route'}));
 g.say(1,'!route');assert.equal(g.view().players,0);
 g.say(1,'!hop');g.say(1,'!route');
 assert.match(g.view().help,/left|right/i);assert.match(g.view().help,/!/);
 g.pass(800);g.say(1,'!climb');assert.equal(g.view().turn,2);
});

test('private Next step is directly playable and disappears while holding an anchor or after elimination',()=>{
 const g=run();
 const advice=()=>Object.fromEntries(g.profile(1).personal.map(p=>[p.label,p.value]));
 g.say(1,'!join');
 const jump=advice()['Next step'];
 assert.equal(jump,'!vault left');
 assert.equal(g.profile(1).choices.filter(c=>c.cmd===jump).length,1);
 g.say(1,jump);
 assert.equal(g.unit(1).side,0);
 for(let i=0;i<6;i++){g.pass(1000);g.say(1,'!hop right')}
 g.pass(10000);g.say(1,'!brace');
 assert.match(advice()['Next move'],/Stay anchored/);
 assert.equal(advice()['Next step'],undefined);
 g.pass(60000);
 assert.equal(g.view().end,'lost');
 assert.equal(advice()['Next step'],undefined);
});

test('jumping the clock and polling every 100 ms yield the same storm, route and scores',()=>{
 const play=quantum=>{
   const g=run();g.say(1,'!climb right');g.say(2,'!climb left');
   for(let i=0;i<24000;i+=quantum)g.pass(quantum);
   const {cut,storm,units}=g.scene();return {cut,storm,units,score:g.view().score,end:g.view().end};
 };
 const once=play(24000);assert.ok(once.cut>0);assert.deepEqual(once,play(100));
});

function together(){
 const g=run();
 for(const n of [1,2])g.say(n,'!spikes');
 for(let k=0;k<200&&!g.scene().finish;k++){
   g.pass(800);
   const side=g.scene().storm?.side?'left':'right';
   for(const n of [1,2])if(g.unit(n)?.level<27||n===1)g.say(n,'!hop '+side);
 }
 assert.equal(g.scene().high,28);return g;
}
test('the first escape keeps the climb open, blocks fresh entrants and awards both survivors',()=>{
 const g=together();
 assert.equal(g.view().phase,'open');assert.equal(g.scene().storm.escapeIn,15);
 assert.equal(g.scene().storm.safe,1);assert.deepEqual(g.profile(1).choices,[]);
 g.say(4,'!route');assert.match(g.view().help,/next climb/);
 g.say(3,'!join');g.say(4,'!dash');g.say(5,'!rope');assert.equal(g.view().players,2);
 g.pass(800);g.say(2,'!vault');
 assert.equal(g.view().end,'won');assert.equal(g.scene().storm.safe,2);
 assert.equal(g.profile(2).note,'Victory');assert.equal(g.profile(1).note,'Victory');
});
test('the extraction deadline resolves on its own and never awards a straggler',()=>{
 const g=together();g.pass(15000);
 assert.equal(g.view().end,'won');assert.equal(g.scene().storm?.safe,1);
 assert.equal(g.profile(1).note,'Victory');assert.notEqual(g.profile(2).note,'Victory');
 assert.equal(g.scene().units.length,1);
});

test('route and panel pick a one-jump escape even when five seconds of chat delay leave only one move',()=>{
 const g=run(.01);
 for(const n of [1,2,3,4])g.say(n,'!spikes');
 // Stop on successive ledges on the left, safe from the last slide.
 for(let i=0;i<200&&!g.scene().finish;i++){
   g.pass(800);
   const side=g.scene().high>=23||g.scene().storm.side?'left':'right';
   for(const n of [1,2,3,4])if(g.unit(n).level<29-n)g.say(n,'!hop '+side);
 }
 g.pass(9000);
 assert.equal(g.scene().storm.escapeIn,6);
 assert.deepEqual(g.scene().units.map(u=>u.level),[28,27,26,25]);
 assert.equal(g.unit(2).frost,1);
 const commands=[2,3,4].map(n=>{
   g.say(n,'!route');
   const advice=Object.fromEntries(g.profile(n).personal.map(p=>[p.label,p.value]));
   assert.ok(g.view().help.endsWith(advice['Next move']));
   assert.equal(g.profile(n).choices.filter(c=>c.cmd===advice['Next step']).length,1);
   return advice['Next step'];
 });
 assert.deepEqual(commands,['!hop','!vault','!dash']);
 g.pass(5000);
 commands.forEach((cmd,i)=>g.say(i+2,cmd));
 assert.equal(g.view().end,'won');
 assert.equal(g.scene().storm.safe,4);
 assert.ok(!g.profile(1).personal.some(p=>p.label==='Next step'));
});

test('a rope sets a foothold after slipping, so a single climb order can get past ice',()=>{
 const g=run(.94);
 g.say(1,'!climb left');
 assert.equal(g.scene().ledges[1][0],'ice');assert.equal(g.unit(1).level,0);
 g.pass(4000);assert.equal(g.unit(1).level,1);
 g.pass(4000);assert.ok(g.unit(1).level>=1);assert.equal(g.unit(1).steps,0);
});
test('three avalanche hits freeze a climber even above the line, rest clears a hit and a brace stops one',()=>{
 const g=run();
 for(let n=1;n<=3;n++)g.say(n,'!spikes');
 g.pass(800);
 for(let t=0;t<58000;t+=1000){
   for(let n=1;n<=3;n++){
     const cmd=n===2&&t===23000?'!rest':n===3&&t===37000?'!brace':
       n===3&&t>37000&&t<40000?null:'!hop '+(g.scene().storm?.side?'right':'left');
     if(cmd)g.say(n,cmd);
   }
   g.pass(1000);
   if(t===22000)assert.equal(g.unit(1).frost,1);
   if(t===23000)assert.equal(g.unit(2).frost,0);
 }
 assert.equal(g.unit(1),undefined);
 assert.equal(g.unit(2).frost,2);assert.equal(g.unit(3).frost,2);
 const last=g.profile(1).personal.find(p=>p.label==='Last action').value;
 assert.match(last,/froze/i);
});
test('automatic Twitch warnings use the room throttle, only while the live bot is enabled',async()=>{
 const sent=[];
 const g=run(.33,{post:t=>sent.push(t)});
 g.say(1,'!climb right');g.pass(7000);
 await Promise.resolve();
 assert.equal(sent.length,1);assert.match(sent[0],/Avalanche on the right.*!climb left/);
 g.say(1,'!route');g.pass(6000);await Promise.resolve();assert.equal(sent.length,1);
});

test('leaving just before a slide cannot avoid a frost hit, and rejoining cannot count it twice',()=>{
 const g=run(.33);
 g.say(1,'!spikes');g.say(2,'!spikes');
 g.pass(800);
 for(let i=0;i<7;i++){g.say(1,'!hop right');g.say(2,'!hop left');g.pass(1000)}
 g.pass(14000);g.say(1,'!leave');g.pass(1500);g.say(1,'!join');
 assert.equal(g.unit(3).frost,1);assert.equal(g.unit(3).level,5);
 g.say(1,'!leave');g.say(1,'!join');assert.equal(g.unit(4).frost,1);
});

test('all ten routes are survivable with five seconds of stream delay and one command every ten seconds',()=>{
 for(let seed=0;seed<10;seed++){
   const g=run((seed+.1)/10);
   g.say(1,'!join');
   for(let k=0;k<16&&!g.view().end;k++){
     const danger=g.scene().storm.side;
     g.pass(5000);g.say(1,danger?'!climb left':'!climb right');g.pass(5000);
   }
   assert.equal(g.view().end,'won','route '+seed);
   assert.ok(g.scene().finish.elapsedMs>=90000);
 }
});

test('a 99-seat host rehearsal can start the climb with the crowd control',()=>{
 const g=run(.3,{live:false});
 const crowd=()=>g.room.control({action:'crowd',turn:g.view().turn,size:99});
 crowd();assert.equal(g.view().players,99);assert.equal(g.scene().storm.riseIn,null);
 crowd();assert.equal(g.view().turn,99);
 assert.equal(g.scene().storm.riseIn,14);
 assert.ok(g.scene().units.some(u=>u.steps===2));assert.equal(new Set(g.scene().units.map(m=>m.side)).size,2);
});

test('a full live climb rejects extra chatters and opens a place after a departure',()=>{
 const g=run();
 for(let n=1;n<=99;n++)g.say(n,'!join');
 g.say(100,'!climb left');
 assert.equal(g.view().players,99);
 assert.equal(g.view().turn,0);
 g.say(1,'!leave');g.say(100,'!climb left');
 assert.equal(g.view().players,99);
 assert.equal(g.unit(100).steps,2);
});
