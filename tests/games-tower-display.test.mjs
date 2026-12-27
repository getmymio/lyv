import test from 'node:test';
import assert from 'node:assert/strict';
import {towerLayout} from '../public/games/tower-layout.js';
import {hud} from '../public/games/tower-hud.js';
import {tower} from '../src/games/tower.mjs';

test('all 1–99 flats fit the broadcast, with stable identities across orientations',()=>{
  for(const portrait of [false,true]){
    const [w,h]=portrait?[1080,1920]:[1920,1080];
    for(let n=1;n<=99;n++){
      const layout=towerLayout(w,h,n);
      const {cells}=layout;
      assert.ok(cells.length>=n);
      for(const [i,{x,y,width,height,id}] of cells.entries()){
        assert.equal(id,i+1);
        assert.ok(x>=0&&x+width<=w&&y>h*.085&&y+height<h*.94);
        assert.ok(width>=126&&height>=86,'readable flat at '+n);
        for(const other of cells.slice(0,i)){
          assert.ok(other.x+other.width<=x||x+width<=other.x||
            other.y+other.height<=y||y+height<=other.y);
        }
      }
    }
  }
});

test('both command bars show the queued hunt wave, real targets and the final lock',()=>{
  const s=tower.create({random:()=>0});
  const players=[1,2].map(n=>({key:String(n),label:'Chatter'+n}));
  players.forEach(p=>tower.join(s,p));
  const commands=tall=>{
    const [w,h]=tall?[1080,1920]:[1920,1080];
    const text=[];
    const ctx={clearRect(){},fillRect(){},save(){},restore(){},translate(){},
      createLinearGradient:()=>({addColorStop(){}}),measureText:()=>({width:120}),
      fillText(label,x,y){if(y>=h-(tall?104:57))text.push(label);}};
    hud(ctx,{phase:'open',...tower.view(s)},towerLayout(w,h,2));
    return text.join(' ');
  };
  for(let pulse=0;pulse<36;pulse++){
    const m=s.people.get('2');
    const order=m.hp<2&&m.supplies?'!heal':m.door<2&&m.supplies?'!board':m.supplies<4?'!search':'!power';
    tower.act(s,order,{player:players[1]});
    tower.tick(s,{now:(pulse+1)*6000});
    if(pulse===9)for(const tall of [false,true])assert.match(commands(tall),/WAVE 3.*!claw 2/);
    if(pulse===10)for(const tall of [false,true]){
      assert.match(commands(tall),/WAVE 4.*!jam 1/);
      assert.doesNotMatch(commands(tall),/!claw/);
    }
  }
  for(const tall of [false,true]){
    assert.match(commands(tall),/FINAL WAVE LOCKED/);
    assert.doesNotMatch(commands(tall),/!claw|!jam|!howl/);
  }
});
