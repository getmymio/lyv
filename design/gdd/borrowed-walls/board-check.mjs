// Show the default court before each dusk and its settlement.
import {court} from '../../../tests/helpers/borrowed-walls.mjs';
const {move,read,at}=court();
move(1,'!ride ford',5000);
for(let day=1;day<=5;day++){
  at(42000*day-1);
  const {card,bid,sites}=read();
  console.log(day,card.detail,bid);
  console.table(sites.map(f=>({estate:f.id,leader:f.leader,...f.influence})));
  at(42000*day);
}
console.log(read().reason,read().crowns);
