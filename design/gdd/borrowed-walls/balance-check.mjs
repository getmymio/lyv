// Compare unattended and active solo rounds over the same 120 courts.
import {court} from '../../../tests/helpers/borrowed-walls.mjs';
import {walls} from '../../../src/games/borrowed-walls.mjs';

for(const active of [false,true]){
  const outcomes={won:0,lost:0,draw:0};
  for(let i=0;i<120;i++){
    const {s,player,at,read,move}=court(1,()=>i/120);
    for(let d=0;active&&d<5;d++)for(const t of [6000,15000,25000]){
      at(d*42000+t);
      const next=walls.next(s,player(1));
      if(next)move(1,next.cmd);
    }
    at(210000);
    outcomes[read().ending]++;
  }
  console.log(active?'Practice orders':'No orders',outcomes);
}
