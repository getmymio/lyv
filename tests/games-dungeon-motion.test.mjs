import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';

function run(count){
 let now=10000;
 const room=createGameRoom({clock:()=>now,random:()=>.37});
 room.control({action:'start',id:'dungeon',pace:'manual',anonymous:true});
 const send=(seat,text)=>room.receive({name:'Hero'+seat,authorId:'user-'+seat,provider:'local',text,at:now});
 const read=()=>room.snapshot(true).scene;
 const next=()=>{
   const before=read();
   room.control({action:'resolve'});
   const scene=read();
   assert.equal(scene.combat.turn,before.t+1);
   assert.equal(scene.combat.floor,before.floor);
   assert.equal(scene.combat.floorName,before.floorName);
   assert.equal(scene.combat.floorHint,before.floorHint);
   assert.equal(scene.combat.boss,before.boss);
   now+=2400;room.tick();
   assert.deepEqual(read().combat,scene.combat);
   return scene;
 };
 for(let i=1;i<=count;i++)send(i,'!join');
 return {room,read,send,next};
}

// Only read the same public output stream that the browser receives.
test('combat starts at resolution, retains search and guard effects and ignores later chat',()=>{
 const {send,read,next}=run(20);
 const opening=read();
 const index=opening.rooms.findIndex(r=>r.intent.hit>=4);
 const room=index+1;
 send(1,'!strike');
 send(1,'!search in '+room);
 send(2,'!class warden');
 send(2,'!guard in '+room);
 assert.equal(read().combat,null);
 const after=next(),frame=structuredClone(after.combat);
 const before=frame.rooms[index];
 assert.equal(frame.units.length,20);
 assert.equal(before.hp,after.rooms[index].max); // Two acted, even though twenty joined.
 assert.ok(before.hp<opening.rooms[index].max);
 assert.equal(before.attack,opening.rooms[index].intent.hit);
 assert.equal(before.searched,true);
 assert.equal(before.cache,after.rooms[index].cache+1);
 assert.equal(before.hit,0);
 assert.equal(frame.units[0].action,'search');
 assert.equal(frame.units[0].slot,index);
 assert.equal(frame.units[0].hurt,10-after.units[0].hp);
 assert.equal(frame.units[1].blocked,2*Math.min(before.attack,5));
 assert.ok(frame.rooms.every((r,i)=>i===index||!r.attack));
 send(1,'!room 1');
 send(1,'!forge blade in 2');
 send(2,'!bold');
 assert.deepEqual(read().combat,frame);
 const {floorHint,...outcomes}=frame;
 assert.equal(floorHint,opening.floorHint);
 assert.doesNotMatch(JSON.stringify(outcomes),/Hero\d|user-|!|blade|strike/);
 assert.equal(next().combat.units[0].action,'forge');
 assert.deepEqual(after.combat,frame);
});

test('a knockout caps the hit at HP left and recovery covers both active and passive heroes',()=>{
 for(const rescue of ['!revive 2','!skill','!rally','!revenge']){
   const {read,send,next}=run(2);
   send(1,'!class mender');
   send(2,'!bold');
   for(let t=0;t<4&&read().units[1].hp;t++){
     const old=read(),target=old.rooms.findIndex(r=>r.intent.hit>=4);
     send(2,'!search in '+(target+1));
     const after=next();
     assert.equal(after.combat.units[1].hurt,old.units[1].hp-after.units[1].hp);
   }
   const hero=read().units[1];
   assert.equal(hero.hp,0);
   const passive=rescue==='!revive 2'||rescue==='!skill';
   send(passive?1:2,rescue+' in '+(hero.slot+1));
   const [helper,patient]=next().combat.units;
   assert.equal(patient.revived,true);
   assert.equal(patient.action,passive?null:rescue.slice(1));
   assert.equal(helper.healed,rescue==='!revive 2'?6:rescue==='!skill'?4:0);
   assert.equal(helper.ally,rescue==='!revive 2'?2:null);
 }
});

test('resolved guardians, interrupts and the last dragon strike survive scene changes',()=>{
 const {room,read,send,next}=run(4);
 for(let n=1;n<=4;n++){
   send(n,'!class ranger');
   send(n,'!bold');
 }
 const floors=[];
 let interrupted=false;
 while(!read().boss&&read().t<read().turnLimit){
   const {floor,rooms,units}=read();
   const interrupt=floor===3&&!interrupted;
   const target=rooms.findIndex(r=>r.intent.hit>=4);
   for(const {n,hp,focus,path} of units){
     if(floor>1&&path==='base')send(n,'!path force');
     if(interrupt&&n<=2){
       send(n,'!break in '+(target+1));
       continue;
     }
     if(!rooms[n-1].hp)continue;
     const cmd=!hp?'!rally':focus>=2?'!skill':rooms[n-1].intent.hit>=4?'!dodge':'!strike';
     send(n,cmd+' in '+n);
   }
   const after=next(),c=after.combat;
   if(interrupt){
     interrupted=true;
     assert.equal(c.rooms[target].blocked,true);
     assert.equal(c.rooms[target].attack,0);
     assert.ok(c.units[0].blocked>0);
     assert.equal(c.units[1].action,'strike'); // Second interrupt was unnecessary.
     assert.equal(c.units[1].hurt,0);
   }
   if(after.floor!==floor||after.boss){
     floors.push(c.floor);
     assert.ok(after.units.every(u=>u.action===null));
     assert.ok(c.units.some(u=>u.action&&u.dealt));
     assert.deepEqual(c.rooms.map(r=>r.enemy),rooms.map(r=>r.enemy));
     assert.ok(c.rooms.some(r=>r.cleared));
     for(const r of c.rooms.filter(r=>r.cleared)){
       assert.ok(r.hp>0);
       assert.equal(r.hp,r.hit);
       assert.equal(r.attack,0);
     }
   }
 }
 assert.deepEqual(floors,[1,2,3,4,5,6]);
 assert.ok(interrupted);
 // Enter with four heroes, let one take the first attack, then finish
 // together. The dragon scales down before combat and takes no overkill.
 const initial=read().dragon;
 send(1,'!guard');
 const first=next();
 assert.ok(first.dragon<initial);
 assert.equal(first.combat.dragon,first.dragon);
 for(const u of first.units)send(u.n,'!skill');
 const last=next();
 assert.equal(room.snapshot().end,'won');
 assert.equal(last.dragon,0);
 assert.equal(last.combat.dragon,first.dragon);
 assert.equal(last.combat.rooms.reduce((n,r)=>n+r.hit,0),first.dragon);
 assert.equal(last.combat.units.reduce((n,u)=>n+u.dealt,0),first.dragon);
 assert.ok(last.combat.rooms.every(r=>!r.attack&&!r.cleared));
 assert.ok(last.combat.units.every(u=>!u.hurt));
});
