import assert from 'node:assert/strict';
import {millwater as game} from '../../src/games/millwater.mjs';

export function town(size=1,seed=0,stakes='crew'){
  const s=game.create({random:()=>seed/3,now:0,stakes});
  const player=i=>({key:String(i)});
  const join=n=>game.join(s,player(n),{now:s.now});
  for(let i=1;i<=size;i++)join(i);
  const at=t=>game.tick(s,{now:t});
  const view=()=>game.view(s).scene.millwater;
  const attempt=(n,text)=>game.act(s,text,{player:player(n),now:s.now});
  const order=(n,text)=>{
    const result=attempt(n,text);
    assert.ok(result.note&&!result.error,n+' '+text+' at '+s.t+' · '+result.error);
    return result;
  };
  return {s,join,player,at,view,attempt,order};
}
