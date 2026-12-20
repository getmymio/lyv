// Exercise the original rules that still ship in src/games, using the same
// clock, moderation, turn, score and persistence code as the current campaigns.
// Keep these out of the production catalogue and its saved campaign state.
import {createGameRoom as openRoom} from '../src/games/room.mjs';
import {games as adventures} from '../src/games/adventures.mjs';
import {games as arcade} from '../src/games/arcade.mjs';
import {games as builders} from '../src/games/builders.mjs';
import {games as contests} from '../src/games/contests.mjs';
import {games as cosy} from '../src/games/cosy.mjs';
import {games as frontiers} from '../src/games/frontiers.mjs';
import {games as neighbours} from '../src/games/neighbours.mjs';
import {games as outposts} from '../src/games/outposts.mjs';
import {checkpoint} from '../src/games/checkpoint.mjs';
import {fieldwork} from '../src/games/fieldwork.mjs';
import {relay} from '../src/games/relay.mjs';

export const games={...adventures,...arcade,...builders,...contests,...cosy,...frontiers,...neighbours,...outposts,checkpoint};
for(const id of ['dungeon','train','trails','climber','checkpoint','nonogram']){
  games[id]=fieldwork(id,games[id]);
}
games.lift=relay(games.lift,4,'Lift');

export const createGameRoom=options=>openRoom({...options,registry:games});
