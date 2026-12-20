import test from 'node:test';
import assert from 'node:assert/strict';
import {games} from '../src/games/mysteries.mjs';
import {scenes} from '../public/games/mysteries.js';
import {design,names} from '../public/games/atlas.js';

for(const [id,game] of Object.entries(games)){
  test(id+' shows only the resolved puzzle and the participating players’ verdicts during the pause',()=>{
    const s=game.create({random:()=>.32});
    const crew=[1,2,3].map(number=>({key:'account-'+number,number,label:'Guest '+number}));
    crew.forEach(player=>game.join(s,player));
    const before=game.view(s,{animating:true});
    assert.equal(before.scene.revealed,false);
    assert.equal(before.scene.desks.some(d=>'correct' in d),false);
    const picture=id==='nonogram'?[...s.answer]:null;
    const orders=crew.slice(0,2).map((player,i)=>{
      const d=before.scene.desks[i];
      const good=picture?1-picture[d.cell]:Number(d.seal!==s.seal||d.expires<s.day||Math.abs(d.claim-d.weight)>s.tolerance);
      return {player,cmd:before.choices[i?1-good:good].cmd};
    });
    const result=game.act(s,orders[0].cmd,{responses:orders});
    assert.ok(result.delay>0);
    const reveal=game.view(s,{animating:true});
    assert.equal(reveal.scene.turn,before.scene.turn);
    assert.deepEqual(reveal.scene.desks.map(d=>d.correct),[true,false,undefined]);
    assert.doesNotMatch(JSON.stringify(reveal),/account-|seed|answer/);
    assert.equal(reveal.choices.length,0);
    if(picture){
      assert.ok(before.scene.marks.includes(-1));
      assert.deepEqual(reveal.scene.marks,picture);
      assert.deepEqual(reveal.scene.rows,before.scene.rows);
    }else{
      assert.equal(reveal.scene.day,before.scene.day);
      assert.equal(reveal.scene.desks[0].weight,before.scene.desks[0].weight);
      assert.equal(reveal.stats[0],'Shift 1/14');
    }
    for(const viewport of [{w:1200,h:675,portrait:false},{w:900,h:1600,portrait:true}]){
      const plan=design(scenes[id],{...reveal.scene,crew,viewport,focus:2});
      assert.match(names(plan),/✓/);
      assert.match(names(plan),/×/);
    }
    game.leave(s,crew[0].key);
    game.join(s,{key:'new-account'});
    const arrived=game.view(s,{animating:true}).scene.desks.at(-1);
    assert.ok(arrived.waiting);
    assert.equal(arrived.correct,undefined);
    const next=game.view(s,{animating:false});
    assert.equal(next.scene.turn,1);
    assert.equal(next.choices.length,2);
    assert.ok(next.scene.desks.every(d=>!('correct' in d)&&!('verdict' in d)&&!d.waiting));
    if(picture)assert.ok(next.scene.marks.includes(-1));
    else assert.equal(next.scene.day,before.scene.day+1);
  });
}
