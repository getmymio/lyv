import test from 'node:test';
import assert from 'node:assert/strict';
import {initialRoom} from '../src/room.mjs';
import {initialShow} from '../src/show.mjs';
import {dashboard,widgets} from '../public/views.js';
import {navigation} from '../public/ui.js';
import {findTools} from '../public/studio.js';
import {showArt} from '../public/show-art.js';

test('finder covers each destination once and accepts task names',()=>{
  assert.deepEqual(findTools('').map(item=>item.key).sort(),Object.keys(navigation).sort());
  assert.equal(findTools('  GIVEAWAY  ')[0].key,'chattools');
  assert.equal(findTools('show teleprompter')[0].key,'cues');
  assert.equal(findTools('phone pairing')[0].key,'launchpad');
  assert.deepEqual(findTools('no-such-tool'),[]);
});

test('plan artwork is deterministic and never embeds user text',()=>{
  const plan={name:'Test <script>',cues:[{title:'<img src=x>',seconds:15}]};
  const art=showArt(plan);
  assert.doesNotMatch(art,/<script|<img/);
  plan.cues[0].seconds++;
  assert.notEqual(showArt(plan),art);
  plan.cues[0].seconds--;
  assert.equal(showArt(plan),art);
});

const scene=()=>({room:initialRoom(1000),show:initialShow(1000),mode:'rehearsal',clock:1000});
test('dashboard leads with safe next actions in each workspace and displays cue names',()=>{
  const state=scene(),start=dashboard(state);
  assert.match(start,/data-editor="schedule"/);
  assert.doesNotMatch(start,/Open live desk/i);
  assert.match(start,/Chat check-in/);
  assert.match(start,/0 of 3/);
  state.room.schedule.push({id:'one',status:'planned',at:new Date(50000).toISOString(),title:'Game <night>'});
  assert.match(dashboard(state),/broadcast.start/);
  assert.match(dashboard(state),/Game &lt;night&gt;/);
  state.room.schedule[0].status='running';
  assert.match(dashboard(state),/broadcast.end/);
  state.mode='live';
  assert.doesNotMatch(dashboard(state),/broadcast\.(start|end)|Twitch fixture/);
  assert.match(dashboard(state),/#livedesk/);
});
test('counter drafts survive unrelated updates and escape names',()=>{
  const state=scene();
  state.room.counters=[{id:'first',name:'One',value:2},{id:'second',name:'Two',value:3}];
  const output=widgets(state,(form,key,old)=>form==='counter:first'?(key==='name'?'Draft <name>':'42'):old);
  assert.match(output,/Draft &lt;name&gt;/);
  assert.match(output,/value="42"/);
  assert.match(output,/value="Two"/);
});
