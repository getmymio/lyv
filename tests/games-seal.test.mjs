import test from 'node:test';
import assert from 'node:assert/strict';
import {seal,sealBulletin} from '../src/games/seal.mjs';

const player=n=>({key:String(n),label:'PrivateName'+n});
const game=(size=1,campaign='europe')=>{
  const s=seal.create({now:0,campaign});
  for(let n=1;n<=size;n++)seal.join(s,player(n));
  return s;
};
const advance=(s,seconds)=>seal.tick(s,{now:seconds*1000});
const read=s=>seal.view(s).scene.seal;
const order=(s,n,text)=>seal.act(s,text,{player:player(n)});
const unit=(s,n)=>read(s).units.find(u=>u.n===n);
const captain=(s,n)=>s.people.get(String(n));

test('the court waits for its first banner, scores on two 25s pulses and accepts late standing orders',()=>{
  const s=game(0);
  advance(s,68);
  assert.equal(read(s).seconds,50);
  seal.join(s,player(1));
  order(s,1,'!escort');
  advance(s,92);
  assert.equal(read(s).impactIn,1);
  assert.deepEqual(read(s).points,[0,0]);
  const result=advance(s,93);
  assert.equal(result.awards[0].points,1);
  assert.equal(read(s).phase,'assault');
  assert.equal(read(s).priority,'guard');
  order(s,1,'!guard');
  advance(s,118);
  assert.deepEqual(read(s).seals,[1,0]);
  assert.equal(read(s).battle,2);
  assert.equal(read(s).seconds,50);
});

test('solo wins with delayed guidance, loses unattended and cannot score by repeating commands',()=>{
  for(const campaign of ['europe','ironforge','demacia']){
    const s=game(1,campaign);
    let end;
    for(let i=0;i<14 && !end;i++){
      const cmd=seal.next(s,player(1)).cmd;
      advance(s,i*25+10);
      for(let repeat=0;repeat<6;repeat++)assert.ok(!order(s,1,cmd).error);
      assert.equal(unit(s,1).score,i);
      end=advance(s,(i+1)*25)?.end;
    }
    assert.equal(end,'won');
    assert.equal(read(s).champion,1);
    assert.deepEqual(read(s).history,[0,0,0,0]);
    assert.equal(read(s).phase,'ended');
    assert.deepEqual(seal.playerChoices(s,player(1)),[]);
    const idle=game(1,campaign);
    assert.equal(advance(idle,351).end,'lost');
    assert.equal(read(idle).winner,1);
  }
});

test('public views are detached and anonymous, one !me locator per player lasts eight seconds',()=>{
  const s=game(100);
  assert.equal(read(s).units.length,99);
  for(let i=1;i<=99;i++)seal.query(s,player(i),'!me');
  const v=read(s);
  assert.ok(v.units.every(u=>u.marked));
  assert.equal(v.units.filter(u=>u.team===0).length,50);
  assert.doesNotMatch(JSON.stringify(v),/PrivateName/);
  v.units[0].job='junk';v.seals[0]=5;
  assert.notEqual(read(s).units[0].job,'junk');
  assert.equal(read(s).seals[0],0);
  advance(s,8);
  assert.ok(read(s).units.every(u=>!u.marked));
  assert.ok(seal.query(s,player(1),'!court').includes(v.city));
  assert.equal(seal.query(s,player(1),'!other'),null);
});

test('enemy ransom redirects the next useful point but leaves the captain’s own service intact',()=>{
  const s=game(2);
  order(s,1,'!flank');
  order(s,2,'!escort');
  advance(s,25);
  assert.equal(unit(s,1).status,'wounded');
  order(s,2,'!guard');
  advance(s,50);
  assert.equal(unit(s,1).status,'captive');
  assert.equal(unit(s,1).captiveIn,25);
  assert.equal(seal.parse(s,'!ransom #1',{player:player(2)}),'!ransom 1');
  order(s,2,'!ransom 1');
  advance(s,56);
  assert.deepEqual(read(s).rescues,[0,1]);
  assert.equal(unit(s,1).debt,2);
  assert.equal(unit(s,1).status,'wounded');
  assert.equal(unit(s,2).pardon,false);
  order(s,1,'!'+read(s).priority);
  const prior=unit(s,1).score;
  advance(s,75);
  assert.equal(unit(s,1).score,prior+1);
  assert.equal(unit(s,1).debt,0);
  assert.equal(read(s).points[0],0);
  assert.ok(read(s).points[1]>0);
  assert.match(read(s).event,/debt|repaid/i);
});

test('a full roster can issue all suggestions and finishes with valid history',()=>{
  for(const size of [2,3,7,13,20,99]){
    const s=game(size);
    let result;
    for(let step=0;step<14&&!result?.end;step++){
      const orders=[];
      for(let n=1;n<=size;n++){
        const p=player(n),choice=seal.next(s,p);
        if(!choice)continue;
        assert.ok(seal.playerChoices(s,p).some(x=>x.cmd===choice.cmd));
        orders.push([n,choice.cmd]);
      }
      advance(s,25*step+5);
      for(const [n,cmd] of orders)assert.ok(!order(s,n,cmd).error,cmd);
      result=advance(s,25*(step+1));
    }
    assert.equal(result.end,'won');
    const v=read(s);
    assert.ok(v.history.length<=7 && v.history.length>=4);
    assert.equal(v.seals[v.winner],4);
    assert.ok(result.winners.includes(String(v.champion)));
    // Following every post recommendation must not strand an unprotected
    // guard or flanker even when the court size is 3k+1.
    assert.ok(v.units.every(m=>m.score===14));
  }
});

test('special campaign actions and advice respect state and cannot be forged in Europe',()=>{
  for(const cmd of ['!magic','!lift','!ransom 0','!ransom 2','!ransom 1','!guard 3']){
    assert.equal(seal.parse(game(2),cmd,{player:player(1)}),null);
  }
  const d=game(2,'demacia');
  order(d,1,'!flank');advance(d,25);
  assert.equal(unit(d,1).status,'wounded');
  assert.ok(!order(d,1,'!magic').error);
  assert.equal(unit(d,1).status,'ready');
  assert.equal(read(d).favor,1);
  const forge=game(1,'ironforge');
  assert.ok(!order(forge,1,'!lift').error);
  assert.equal(unit(forge,1).pardon,false);
  assert.ok(order(forge,1,'!lift').error);
  assert.equal(read(forge).campaign,'ironforge');
});

test('bulletins only fire once per event and private stats expose exact next orders',()=>{
  const s=game(4);
  const {scene}=seal.view(s);
  const start=sealBulletin(scene,null,new Set());
  assert.match(start.text,/!join/);
  assert.ok(!sealBulletin(scene,null,new Set([start.id])));
  assert.equal(seal.stats(s,player(1)).personal['Next step'],seal.next(s,player(1)).cmd);
  assert.equal(sealBulletin(seal.view(game(0)).scene,null,new Set()),undefined);
});

test('commands sent in the final five seconds advise the following clash',()=>{
  const s=game(1);
  order(s,1,'!escort');
  advance(s,19);
  assert.equal(seal.next(s,player(1)).cmd,'!escort');
  advance(s,20);
  assert.equal(seal.next(s,player(1)).cmd,'!guard');
  assert.deepEqual(read(s).points,[0,0]);
  assert.equal(read(s).tip.includes('!guard'),true);
  assert.equal(unit(s,1).job,'escort');
  advance(s,25);
  assert.deepEqual(read(s).points,[1,0]);
});

test('friendly offers take precedence and leaving a captive slot cancels every pending offer',()=>{
  const s=game(4);
  order(s,1,'!flank');order(s,2,'!escort');order(s,3,'!escort');order(s,4,'!guard');
  advance(s,25);
  order(s,3,'!guard');order(s,2,'!guard');order(s,4,'!escort');
  advance(s,50);
  assert.equal(unit(s,1).status,'captive');
  order(s,2,'!ransom 1');order(s,3,'!ransom 1');
  advance(s,55);
  assert.equal(unit(s,1).debt,3);
  assert.equal(unit(s,2).pardon,true);
  assert.equal(unit(s,3).pardon,false);
  order(s,2,'!escort');order(s,4,'!guard');advance(s,75);
  order(s,4,'!flank');advance(s,100);
  assert.equal(unit(s,2).status,'captive');
  assert.ok(!order(s,4,'!ransom 2').error);
  const returning=seal.checkout(s,player(2));
  seal.leave(s,'2');
  assert.equal(unit(s,4).pardon,true);
  advance(s,106);
  seal.join(s,player(5),{returning});
  assert.equal(unit(s,5).status,'captive');
  assert.equal(unit(s,5).debt,0);
  assert.ok(order(s,4,'!ransom 2').error);
  advance(s,125);
  assert.equal(unit(s,5).status,'out');
  assert.equal(seal.canMove(s,player(5)),false);
});

test('a delayed ticker crosses all the same captures, awards and seals as frequent polling',()=>{
  const step=game(20),jump=game(20);
  for(let i=1;i<=20;i++){
    for(const s of [step,jump])order(s,i,i%3===1?'!escort':i%3===2?'!guard':'!flank');
  }
  for(let k=1;k<=350;k++)advance(step,k);
  advance(jump,350);
  assert.deepEqual(read(jump),read(step));
  assert.notEqual(read(jump).winner,null);
});

test('a rescued captive gets time to react before another rout',()=>{
  const s=game(2);
  order(s,1,'!flank');order(s,2,'!escort');advance(s,25);
  order(s,2,'!guard');advance(s,50);
  advance(s,74);
  assert.ok(!order(s,2,'!ransom 1').error);
  advance(s,75);
  assert.equal(unit(s,1).status,'wounded');
  assert.equal(unit(s,1).debt,2);
});

test('a court cannot replace casualties with free militia',()=>{
  const s=game(4);
  order(s,1,'!flank');order(s,2,'!escort');order(s,3,'!escort');order(s,4,'!guard');
  advance(s,25);
  order(s,3,'!guard');order(s,2,'!guard');order(s,4,'!escort');
  advance(s,50);
  order(s,3,'!guard');advance(s,75);
  assert.equal(unit(s,1).status,'out');
  assert.equal(read(s).points[0],1);
});

test('alternating favours give both houses a route to the throne when every clash is level',()=>{
  for(const bias of [0,1]){
    const s=seal.create({now:0,random:()=>bias ? .7 : .3});
    for(let n=1;n<=2;n++)seal.join(s,player(n));
    const starts=read(s).favor;
    assert.equal(starts,bias);
    for(let k=1;k<=14;k++){
      for(const n of [1,2])order(s,n,seal.next(s,player(n)).cmd);
      advance(s,k*25);
    }
    const v=read(s);
    assert.equal(v.winner,bias);
    assert.equal(v.champion,bias+1);
    assert.equal(v.history.length,7);
    assert.equal(v.lastSeal.reason,'favour');
  }
});

test('standing orders give a visible warning before inactivity and a new order restores control',()=>{
  const s=game(4);
  for(let i=1;i<=2;i++){
    for(const n of [1,2,3,4])order(s,n,seal.next(s,player(n)).cmd);
    advance(s,i*25);
  }
  advance(s,60);
  for(const n of [1,2])order(s,n,'!flank');
  for(const n of [3,4])order(s,n,'!guard');
  advance(s,100);
  for(const n of [3,4])order(s,n,'!escort');
  advance(s,150);
  assert.equal(unit(s,1).idleIn,25);
  assert.equal(unit(s,1).idle,false);
  advance(s,175);
  assert.equal(unit(s,1).idle,true);
  order(s,1,'!guard');
  assert.equal(unit(s,1).idle,false);
  assert.equal(unit(s,1).idleIn,null);
});
